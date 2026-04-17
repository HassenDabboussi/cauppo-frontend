import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: ['./vitest.default.config.ts', './vitest.compose-backed.config.ts'],
  },
})
