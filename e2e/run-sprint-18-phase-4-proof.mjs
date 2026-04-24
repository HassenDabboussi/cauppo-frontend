import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createSprint18Phase4ProofEnv } from './sprint-18-phase-4-proof.mjs'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const dedicatedProofSpecs = [
  'e2e/sprint-18-phase-4-lane-a.spec.ts',
  'e2e/sprint-18-phase-4-lane-b.spec.ts',
]

const [requestedMode, ...forwardedArgs] = process.argv.slice(2)
const executionMode = supportedExecutionModes.has(requestedMode) ? requestedMode : 'host-run'
const extraArgs = supportedExecutionModes.has(requestedMode) ? forwardedArgs : process.argv.slice(2)

const result = spawnSync(
  process.execPath,
  [delegatedRunnerPath, executionMode, ...dedicatedProofSpecs, ...extraArgs],
  {
    env: {
      ...process.env,
      ...createSprint18Phase4ProofEnv(),
    },
    stdio: 'inherit',
  },
)

process.exit(result.status ?? 1)
