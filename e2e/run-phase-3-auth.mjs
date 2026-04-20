import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const dedicatedProofSpecs = [
  'e2e/phase-3-auth-bootstrap.spec.ts',
  'e2e/phase-3-auth-fail-closed.spec.ts',
]

const [requestedMode, ...forwardedArgs] = process.argv.slice(2)
const executionMode = supportedExecutionModes.has(requestedMode) ? requestedMode : 'host-run'
const extraArgs = supportedExecutionModes.has(requestedMode)
  ? forwardedArgs
  : process.argv.slice(2)

const result = spawnSync(
  process.execPath,
  [delegatedRunnerPath, executionMode, ...dedicatedProofSpecs, ...extraArgs],
  {
    env: {
      ...process.env,
      CAUPPO_PLAYWRIGHT_PHASE3_PROOF: 'true',
      CAUPPO_PLAYWRIGHT_PHASE3_PROOF_LANE: 'phase-3-auth',
    },
    stdio: 'inherit',
  },
)

process.exit(result.status ?? 1)