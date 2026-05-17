import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ensureComposeBackedPlaywrightRunway,
  resolveComposeRunwayInputs,
} from './compose-runway-proof.mjs'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const repoRoot = resolve(currentDir, '..', '..')
const approvedIsolatedTestEnvFile = resolve(repoRoot, 'envs', '.env.test')
const composeSequencingProofFile = resolve(
  currentDir,
  '../../tmp-compose-e2e-sequencing-proof.json',
)
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])

const parseDotEnv = (filePath) => {
  const values = {}

  for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()

    if (line.length === 0 || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')

    if (separatorIndex <= 0) {
      continue
    }

    const key = line.slice(0, separatorIndex).trim()
    let value = line.slice(separatorIndex + 1).trim()

    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }

    values[key] = value
  }

  return values
}

const assertValue = (condition, message) => {
  if (!condition) {
    throw new Error(message)
  }
}

const normalizeComparableEnvValue = (key, value) => {
  if (typeof value !== 'string') {
    return value
  }

  return value
}

const loadApprovedHostEnv = () => {
  const approvedHostEnv = parseDotEnv(approvedIsolatedTestEnvFile)

  assertValue(
    approvedHostEnv.CAUPPO_ENV === 'test',
    'Frontend host Playwright requires repo-root envs/.env.test with CAUPPO_ENV=test.',
  )
  assertValue(
    approvedHostEnv.CAUPPO_ENV_PROVENANCE === 'isolated-test',
    'Frontend Playwright requires repo-root envs/.env.test with CAUPPO_ENV_PROVENANCE=isolated-test.',
  )
  assertValue(
    approvedHostEnv.CAUPPO_TEST_ENV_APPROVED === 'true',
    'Frontend Playwright requires repo-root envs/.env.test with CAUPPO_TEST_ENV_APPROVED=true.',
  )
  assertValue(
    approvedHostEnv.FRONTEND_VITE_APP_ENV === 'test',
    'Frontend Playwright requires repo-root envs/.env.test with FRONTEND_VITE_APP_ENV=test.',
  )

  const mixedProvenanceKeys = Object.keys(approvedHostEnv).filter((key) => {
    const liveValue = normalizeComparableEnvValue(key, process.env[key])
    const approvedValue = normalizeComparableEnvValue(key, approvedHostEnv[key])

    return typeof liveValue === 'string' && liveValue.length > 0 && liveValue !== approvedValue
  })

  assertValue(
    mixedProvenanceKeys.length === 0,
    [
      'Frontend host Playwright refuses mixed provenance.',
      'Clear conflicting shell env values and rerun through the approved repo-root envs/.env.test boundary.',
      ...mixedProvenanceKeys.map(
        (key) => `- ${key}=${JSON.stringify(process.env[key])} conflicts with envs/.env.test.`,
      ),
    ].join('\n'),
  )

  return approvedHostEnv
}

const main = async () => {
  const [requestedMode, ...forwardedArgs] = process.argv.slice(2)
  const rawExtraArgs = supportedExecutionModes.has(requestedMode)
    ? forwardedArgs
    : process.argv.slice(2)
  const composeBackedProjectAliasUsed = rawExtraArgs.includes('--project=compose-backed')
  const normalizedExtraArgs = rawExtraArgs.filter((arg, index, args) => {
    if (arg === '--project=compose-backed') {
      return false
    }

    if (arg === '--project' && args[index + 1] === 'compose-backed') {
      return false
    }

    if (index > 0 && args[index - 1] === '--project' && arg === 'compose-backed') {
      return false
    }

    return true
  })
  const executionMode = composeBackedProjectAliasUsed
    ? 'compose-backed'
    : supportedExecutionModes.has(requestedMode)
      ? requestedMode
      : 'host-run'
  const extraArgs = normalizedExtraArgs
  const executable = process.platform === 'win32' ? 'bunx.exe' : 'bunx'

  const approvedEnv = loadApprovedHostEnv()

  if (executionMode === 'compose-backed') {
    await ensureComposeBackedPlaywrightRunway(
      resolveComposeRunwayInputs(repoRoot, composeSequencingProofFile),
    )
  }

  const childEnv = {
    ...process.env,
    ...approvedEnv,
    CAUPPO_PLAYWRIGHT_ENV_SOURCE: 'isolated-test',
    CAUPPO_TEST_EXECUTION_MODE: executionMode,
    CAUPPO_PLAYWRIGHT_COMPOSE_PROOF_FILE: composeSequencingProofFile,
    CAUPPO_PLAYWRIGHT_RELEASE_STATUS:
      executionMode === 'compose-backed' ? 'isolated-test-compose-backed' : 'isolated-test-host-run',
  }

  const result = spawnSync(
    executable,
    ['playwright', 'test', '--config', 'playwright.config.ts', '--pass-with-no-tests', ...extraArgs],
    {
      env: childEnv,
      stdio: 'inherit',
    },
  )

  return result.status ?? 1
}

const keepAlive = setInterval(() => {}, 1_000)

main()
  .then((exitCode) => {
    clearInterval(keepAlive)
    process.exit(exitCode)
  })
  .catch((error) => {
    clearInterval(keepAlive)
    console.error(error instanceof Error ? error.stack ?? error.message : String(error))
    process.exit(1)
  })
