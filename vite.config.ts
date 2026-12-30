import { defineConfig } from 'vite-plus'

export default defineConfig({
  lint: {
    categories: { correctness: 'error', suspicious: 'error', perf: 'error' },
    options: { typeAware: true, typeCheck: true, denyWarnings: true },
  },
  fmt: { singleQuote: true, semi: false },
  test: { include: ['tests/**/*.test.ts'] },
  staged: {
    '*': 'vp check --fix',
  },
})
