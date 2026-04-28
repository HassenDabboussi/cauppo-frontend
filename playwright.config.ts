import { defineConfig } from '@playwright/test'

import { playwrightHarnessEnv } from './e2e/test-env.js'

const phase3ProofLaneEnabled = process.env.CAUPPO_PLAYWRIGHT_PHASE3_PROOF === 'true'
const sprint18Phase4ProofLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_PROOF === 'true'
const finalAuthCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_FINAL_AUTH_CERTIFICATION === 'true'
const phase3ProofSpecs = ['phase-3-auth-bootstrap.spec.ts', 'phase-3-auth-fail-closed.spec.ts']
const sprint18Phase4ProofSpecs = [
  'sprint-18-phase-4-lane-a.spec.ts',
  'sprint-18-phase-4-lane-b.spec.ts',
]
const finalAuthCertificationSpecs = [
  'final-auth-registration.spec.ts',
  'final-auth-login.spec.ts',
  'final-auth-recovery.spec.ts',
  'final-auth-owner.spec.ts',
]
const dedicatedProofLaneEnabled =
  phase3ProofLaneEnabled || sprint18Phase4ProofLaneEnabled || finalAuthCertificationLaneEnabled
const dedicatedProofSpecs = phase3ProofLaneEnabled
  ? phase3ProofSpecs
  : sprint18Phase4ProofLaneEnabled
    ? sprint18Phase4ProofSpecs
    : finalAuthCertificationLaneEnabled
      ? finalAuthCertificationSpecs
      : []

export default defineConfig({
  testDir: './e2e',
  fullyParallel: !dedicatedProofLaneEnabled,
  testIgnore: dedicatedProofLaneEnabled
    ? []
    : [...phase3ProofSpecs, ...sprint18Phase4ProofSpecs, ...finalAuthCertificationSpecs],
  testMatch: dedicatedProofLaneEnabled ? dedicatedProofSpecs : undefined,
  timeout: dedicatedProofLaneEnabled ? 180_000 : undefined,
  use: {
    baseURL: playwrightHarnessEnv.baseURL,
    trace: 'on-first-retry',
  },
  workers: dedicatedProofLaneEnabled ? 1 : undefined,
})
