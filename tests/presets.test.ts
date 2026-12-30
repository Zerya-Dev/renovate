import { describe, expect, test } from 'vite-plus/test'
import { npmVersioning, repo, updates } from './renovate.ts'

const app = await repo('zerya', 'nustack', 'python', 'ruby', 'rust', 'dotnet')
const library = await repo('default', 'js', 'library')

const branches = async (...args: Parameters<typeof updates>) =>
  Object.fromEntries(Object.entries(await updates(...args)).map(([name, u]) => [name, u.branch]))

const catalogs = {
  catalogs: {
    runtime: { zod: '^4.0.0' },
    inlined: { citty: '^0.1.0' },
    assets: { '@iconify-json/lucide': '^1.0.0' },
    test: { '@playwright/test': '^1.0.0' },
    toolchain: { 'vue-tsc': '^3.0.0' },
    codegen: { 'openapi-typescript': '^7.0.0' },
  },
}
const vitePlus = { catalogs: { toolchain: { 'vite-plus': '1.0.0' }, test: { vitest: '5.0.0' } } }

describe('where a dependency is declared decides its PR', () => {
  test('pnpm catalogs', async () => {
    expect(await branches(app, 'npm', 'pnpm-workspace.yaml', catalogs, 'minor')).toEqual({
      zod: 'dependencies',
      citty: 'dependencies',
      '@iconify-json/lucide': 'tooling',
      '@playwright/test': 'tooling',
      'vue-tsc': 'tooling',
      'openapi-typescript': 'codegen',
    })
  })

  test.each([
    ['dockerfile', 'Dockerfile', 'FROM node:26.0.0\n', { node: 'tooling' }],
    ['nodenv', '.node-version', '26.0.0\n', { node: 'tooling' }],
    ['pyenv', '.python-version', '3.14.0\n', { python: 'python' }],
    ['ruby-version', '.ruby-version', '4.0.0\n', { ruby: 'tooling' }],
    [
      'pep621',
      'pyproject.toml',
      '[project]\nname = "x"\ndependencies = ["fastapi==1.0.0"]\n[dependency-groups]\ndev = ["ruff==1.0.0"]\n',
      { fastapi: 'dependencies', ruff: 'tooling' },
    ],
    [
      'cargo',
      'Cargo.toml',
      '[dependencies]\nserde = "1.0.0"\n[dev-dependencies]\ninsta = "1.0.0"\n',
      { serde: 'dependencies', insta: 'tooling' },
    ],
    [
      'bundler',
      'Gemfile',
      'source "https://rubygems.org"\ngem "rails", "8.0.0"\ngroup :development, :test do\n  gem "debug", "1.0.0"\nend\n',
      { rails: 'dependencies', debug: 'tooling' },
    ],
    [
      'nuget',
      'Packages.Test.props',
      '<Project><ItemGroup><PackageVersion Include="xunit.v3" Version="3.0.0" /><PackageVersion Include="Microsoft.AspNetCore.Mvc.Testing" Version="10.0.0" /></ItemGroup></Project>',
      { 'xunit.v3': 'tooling', 'Microsoft.AspNetCore.Mvc.Testing': 'dependencies' },
    ],
  ])('%s', async (manager, file, content, expected) => {
    expect(await branches(app, manager, file, content, 'minor')).toEqual(expected)
  })
})

describe('majors', () => {
  test('each dependency gets its own PR', async () => {
    const major = await branches(app, 'npm', 'pnpm-workspace.yaml', catalogs, 'major')
    expect(major).toMatchObject({ zod: 'zod-99.x', 'vue-tsc': 'vue-tsc-99.x' })
  })

  test('packages from one monorepo stay together', async () => {
    const nuxt = { catalogs: { runtime: { nuxt: '4.0.0', '@nuxt/kit': '4.0.0' } } }
    const source = 'https://github.com/nuxt/nuxt'
    const major = await branches(app, 'npm', 'pnpm-workspace.yaml', nuxt, 'major', source)
    expect(new Set(Object.values(major)).size).toBe(1)
  })

  test('Node.js moves in one PR', async () => {
    const image = await branches(app, 'dockerfile', 'Dockerfile', 'FROM node:24.0.0\n', 'major')
    const version = await branches(app, 'nodenv', '.node-version', '24.0.0\n', 'major')
    expect(image).toEqual(version)
  })

  test('Vite+ and GitHub Actions join the tooling PR', async () => {
    const workflow = 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@v7.0.0\n'
    const file = '.github/workflows/ci.yml'
    expect(await branches(app, 'npm', 'pnpm-workspace.yaml', vitePlus, 'major')).toEqual({
      'vite-plus': 'tooling',
      vitest: 'tooling',
    })
    expect(await branches(app, 'github-actions', file, workflow, 'major')).toEqual({
      'actions/checkout': 'tooling',
    })
  })
})

describe('libraries', () => {
  test('only what consumers get is a fix', async () => {
    const minor = await updates(library, 'npm', 'pnpm-workspace.yaml', catalogs, 'minor')
    expect(minor).toMatchObject({
      zod: { commit: 'fix', rangeStrategy: 'replace' },
      citty: { commit: 'fix', rangeStrategy: 'bump' },
      'vue-tsc': { commit: 'chore', rangeStrategy: 'bump' },
    })
  })

  test.each([
    ['cargo', 'Cargo.toml', '[dependencies]\nserde = "1.0.0"\n'],
    ['cargo', 'Cargo.toml', '[workspace.dependencies]\nserde = "1.0.0"\n'],
    ['pep621', 'pyproject.toml', '[project]\nname = "x"\ndependencies = ["serde>=1.0.0"]\n'],
  ])('%s follows the same rule', async (manager, file, content) => {
    expect(await updates(library, manager, file, content, 'minor')).toMatchObject({
      serde: { commit: 'fix', rangeStrategy: 'replace' },
    })
  })

  test.each([
    ['4.5.0', '^4.0.0'],
    ['5.0.0', '^5.0.0'],
  ])('`replace` turns ^4.0.0 into the right range for %s', (newVersion, expected) => {
    const change = { currentValue: '^4.0.0', currentVersion: '4.0.0', newVersion }
    expect(npmVersioning.getNewValue({ ...change, rangeStrategy: 'replace' })).toBe(expected)
  })
})
