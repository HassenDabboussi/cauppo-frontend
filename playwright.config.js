import { defineConfig } from '@playwright/test'

import { playwrightHarnessEnv } from './e2e/test-env.js'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  use: {
    baseURL: playwrightHarnessEnv.baseURL,
    trace: 'on-first-retry',
  },
})
