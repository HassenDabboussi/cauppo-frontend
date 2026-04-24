import { defineProject, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

const composeBackedIntegrationFiles = [
  'tests/integration/compose-e2e-sequencing.red.test.ts',
  'tests/integration/phase-3-auth-entrypoint.test.ts',
  'tests/integration/playwright-harness-env-isolation.test.ts',
  'tests/integration/sprint-18-phase-4-proof-entrypoint.test.ts',
  'tests/integration/sprint-18-phase-4-proof-matrix.test.ts',
]

export default mergeConfig(
  viteConfig,
  defineProject({
    test: {
      name: 'frontend-isolated-test-compose-backed',
      environment: 'jsdom',
      globals: true,
      include: composeBackedIntegrationFiles,
      setupFiles: ['./tests/unit/setup.ts'],
      fileParallelism: false,
      hookTimeout: 300_000,
    },
  }),
)
