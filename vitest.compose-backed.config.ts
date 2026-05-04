import { defineProject, mergeConfig } from 'vitest/config'
import type { ConfigEnv, UserConfigExport } from 'vite'
import viteConfig from './vite.config'

const composeBackedIntegrationFiles = [
  'tests/integration/compose-e2e-sequencing.red.test.ts',
  'tests/integration/phase-3-auth-entrypoint.test.ts',
  'tests/integration/playwright-harness-env-isolation.test.ts',
  'tests/integration/sprint-18-phase-4-proof-entrypoint.test.ts',
  'tests/integration/sprint-18-phase-4-proof-matrix.test.ts',
]

const viteConfigEnv: ConfigEnv = {
  command: 'serve',
  mode: 'test',
  isSsrBuild: false,
  isPreview: false,
}

const viteConfigExport = viteConfig as UserConfigExport
const resolvedViteConfig =
  typeof viteConfigExport === 'function'
    ? await viteConfigExport(viteConfigEnv)
    : await viteConfigExport

export default mergeConfig(
  resolvedViteConfig,
  defineProject({
    test: {
      name: 'frontend-isolated-test-compose-backed',
      environment: 'jsdom',
      globals: true,
      include: composeBackedIntegrationFiles,
      setupFiles: ['./tests/unit/setup.ts'],
      hookTimeout: 300_000,
    },
  }),
)
