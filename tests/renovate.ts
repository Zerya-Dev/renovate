import { mkdtempSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

type Any = any

process.env.LOG_LEVEL = 'fatal'
const dist = path.join(
  path.dirname(createRequire(import.meta.url).resolve('renovate/package.json')),
  'dist',
)
const load = async (file: string): Promise<Any> => import(pathToFileURL(path.join(dist, file)).href)

const { init: initLogger } = await load('logger/index.js')
await initLogger()
const memCache = await load('util/cache/memory/index.js')
memCache.init()
const { GlobalConfig } = await load('config/global.js')
// Renovate may empty this directory.
GlobalConfig.set({ localDir: mkdtempSync(path.join(tmpdir(), 'renovate-')) })

const { getConfig } = await load('config/defaults.js')
const { resolveConfigPresets } = await load('config/presets/index.js')
const { mergeChildConfig } = await load('config/utils.js')
const { flattenUpdates } = await load('workers/repository/updates/flatten.js')
const { get: getManager } = await load('modules/manager/index.js')
const { extractPnpmWorkspaceFile } = await load('modules/manager/npm/extract/pnpm.js')
export const npmVersioning = (await load('modules/versioning/npm/index.js')).default

const isOurs = (preset: string) => preset.startsWith('github>Zerya-Dev/renovate')

async function resolvePreset(name: string): Promise<Any> {
  const file = new URL(`../${name}.json`, import.meta.url)
  const { extends: parents = [], ...own } = JSON.parse(readFileSync(file, 'utf8'))
  const names = parents.filter(isOurs).map((parent: string) => parent.split(':')[1] ?? 'default')
  const builtIn = parents.filter((parent: string) => !isOurs(parent))
  const { config } = await resolveConfigPresets({ extends: builtIn, ...own })
  return [...(await Promise.all(names.map(resolvePreset))), config].reduce(mergeChildConfig, {})
}

export async function repo(...presets: string[]): Promise<Any> {
  return (await Promise.all(presets.map(resolvePreset))).reduce(mergeChildConfig, getConfig())
}

export interface Update {
  branch: string
  commit: string
  labels: string[]
  rangeStrategy: string
}

export async function updates(
  config: Any,
  manager: string,
  packageFile: string,
  content: string | object,
  updateType: string,
  sourceUrl?: string,
): Promise<Record<string, Update>> {
  const extracted =
    typeof content === 'string'
      ? await getManager(manager, 'extractPackageFile')(content, packageFile, {})
      : await extractPnpmWorkspaceFile(content, packageFile)
  const deps = extracted.deps.map((dep: Any) => ({
    ...dep,
    packageName: dep.packageName ?? dep.depName,
    sourceUrl,
    updates: [{ updateType, newVersion: '99.0.0', newValue: '99.0.0', newMajor: 99 }],
  }))
  const flat = await flattenUpdates(config, { [manager]: [{ ...extracted, packageFile, deps }] })
  return Object.fromEntries(
    flat
      .filter((u: Any) => u.updateType === updateType && u.enabled !== false)
      .map((u: Any) => [
        u.depName,
        {
          branch: u.branchName.replace('renovate/', ''),
          commit: u.semanticCommitType,
          labels: [...(u.labels ?? []), ...(u.addLabels ?? [])],
          rangeStrategy: u.rangeStrategy,
        },
      ]),
  )
}
