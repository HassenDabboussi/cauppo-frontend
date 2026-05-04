import { defineProject, mergeConfig } from 'vitest/config'
import type { ConfigEnv, UserConfigExport } from 'vite'

import viteConfig from './vite.config'

const composeBackedIntegrationFiles = [
  'tests/integration/compose-auth-isolation.red.test.ts',
  'tests/integration/compose-bootstrap.red.test.ts',
  'tests/integration/owner-auth-bootstrap.red.test.ts',
  'tests/integration/compose-e2e-sequencing.red.test.ts',
  'tests/integration/playwright-harness-env-isolation.test.ts',
  'tests/integration/sprint-12b-task-3-1.red.test.ts',
  'tests/integration/sprint-12b-task-3-3.red.test.ts',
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
      name: 'frontend-default',
      environment: 'jsdom',
      globals: true,
      include: ['tests/**/*.{test,spec,contract}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
      exclude: composeBackedIntegrationFiles,
      setupFiles: ['./tests/unit/setup.ts'],
    },
  }),
)
