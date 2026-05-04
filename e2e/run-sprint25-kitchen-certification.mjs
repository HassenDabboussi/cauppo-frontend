import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const sprint25KitchenSpecs = [
  'e2e/kitchen/kitchen-invitation-flow.spec.ts',
  'e2e/kitchen/kitchen-queue-view.spec.ts',
  'e2e/kitchen/kitchen-start-preparing.spec.ts',
  'e2e/kitchen/kitchen-mark-ready.spec.ts',
  'e2e/kitchen/kitchen-ready-completion.spec.ts',
  'e2e/kitchen/kitchen-realtime-notifications.spec.ts',
  'e2e/kitchen/kitchen-stats-modal.spec.ts',
]

const [requestedMode, ...forwardedArgs] = process.argv.slice(2)
const executionMode = supportedExecutionModes.has(requestedMode) ? requestedMode : 'host-run'
const extraArgs = supportedExecutionModes.has(requestedMode) ? forwardedArgs : process.argv.slice(2)

const resolveDockerEnv = () => {
  if (executionMode !== 'compose-backed' || process.env.DOCKER_CONTEXT) {
    return process.env
  }

  const activeContextProbe = spawnSync('docker', ['version'], {
    env: process.env,
    stdio: 'ignore',
  })

  if (activeContextProbe.status === 0) {
    return process.env
  }

  const defaultContextProbe = spawnSync('docker', ['--context', 'default', 'version'], {
    env: process.env,
    stdio: 'ignore',
  })

  if (defaultContextProbe.status === 0) {
    return {
      ...process.env,
      DOCKER_CONTEXT: 'default',
    }
  }

  return process.env
}

const dockerEnv = resolveDockerEnv()

const readEnvValue = (name) => {
  const envFile = readFileSync(resolve(workspaceRoot, 'envs/.env.test'), 'utf8')
  const line = envFile
    .split(/\r?\n/)
    .find((candidate) => candidate.trim().startsWith(`${name}=`))

  return line?.slice(line.indexOf('=') + 1).trim()
}

const resetAuthRateLimitState = () => {
  if (
    executionMode !== 'compose-backed' ||
    process.env.CAUPPO_SPRINT25_KITCHEN_SKIP_RATE_LIMIT_RESET === 'true'
  ) {
    return
  }

  const redisPassword = readEnvValue('REDIS_PASSWORD')

  if (!redisPassword) {
    console.warn(
      'REDIS_PASSWORD not found in envs/.env.test — skipping auth rate-limit reset',
    )
    return
  }

  const result = spawnSync(
    'docker',
    [
      'compose',
      '--env-file',
      'envs/.env.test',
      'exec',
      '-e',
      `REDISCLI_AUTH=${redisPassword}`,
      '-T',
      'redis',
      'sh',
      '-lc',
      "keys=$(redis-cli -n 1 --scan --pattern 'auth:ratelimit:*'); if [ -n \"$keys\" ]; then printf '%s\n' \"$keys\" | xargs redis-cli -n 1 del >/dev/null; fi",
    ],
    {
      cwd: workspaceRoot,
      env: {
        ...dockerEnv,
        REDISCLI_AUTH: redisPassword,
      },
      stdio: 'inherit',
    },
  )

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

resetAuthRateLimitState()

const result = spawnSync(
  process.execPath,
  [delegatedRunnerPath, executionMode, ...sprint25KitchenSpecs, ...extraArgs],
  {
    env: {
      ...dockerEnv,
      CAUPPO_PLAYWRIGHT_SPRINT25_KITCHEN_CERTIFICATION: 'true',
      CAUPPO_PLAYWRIGHT_SPRINT25_KITCHEN_LANE: 'task-11-red',
    },
    stdio: 'inherit',
  },
)

process.exit(result.status ?? 1)
