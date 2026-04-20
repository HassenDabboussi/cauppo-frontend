import { defineConfig } from '@playwright/test'

import { playwrightHarnessEnv } from './e2e/test-env.js'

const phase3ProofLaneEnabled = process.env.CAUPPO_PLAYWRIGHT_PHASE3_PROOF === 'true'
const phase3ProofSpecs = [
  'phase-3-auth-bootstrap.spec.ts',
  'phase-3-auth-fail-closed.spec.ts',
]

export default defineConfig({
  testDir: './e2e',
  fullyParallel: !phase3ProofLaneEnabled,
  testIgnore: phase3ProofLaneEnabled ? [] : phase3ProofSpecs,
  timeout: phase3ProofLaneEnabled ? 180_000 : undefined,
  use: {
    baseURL: playwrightHarnessEnv.baseURL,
    trace: 'on-first-retry',
  },
  workers: phase3ProofLaneEnabled ? 1 : undefined,
})
