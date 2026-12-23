import { defineConfig } from 'vite-plus'

export default defineConfig({
  lint: {
    categories: { correctness: 'error', suspicious: 'error', perf: 'error' },
    options: { typeAware: true, typeCheck: true, denyWarnings: true },
  },
  // .claude/ is local agent state, ignored by git but not by the formatter.
  fmt: { singleQuote: true, semi: false, ignorePatterns: ['.claude/**'] },
  staged: {
    '*': 'vp check --fix',
  },
})
