import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const sprint23ManagerSpecs = [
  'e2e/manager/owner-to-manager-invite.spec.ts',
  'e2e/manager/manager-to-staff-invite.spec.ts',
  'e2e/manager/manager-overview-and-analytics.spec.ts',
  'e2e/manager/manager-menu-operations.spec.ts',
  'e2e/manager/manager-tables-qr-operations.spec.ts',
  'e2e/manager/manager-settings-service-mode.spec.ts',
  'e2e/manager/manager-promotions-operations.spec.ts',
  'e2e/manager/manager-feedback-operations.spec.ts',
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
    process.env.CAUPPO_SPRINT23_MANAGER_SKIP_RATE_LIMIT_RESET === 'true'
  ) {
    return
  }

  const redisPassword = readEnvValue('REDIS_PASSWORD')

  if (!redisPassword) {
    throw new Error(
      'REDIS_PASSWORD is required in envs/.env.test for Sprint 23 manager rate-limit reset',
    )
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
  [delegatedRunnerPath, executionMode, ...sprint23ManagerSpecs, ...extraArgs],
  {
    env: {
      ...dockerEnv,
      CAUPPO_PLAYWRIGHT_SPRINT23_MANAGER_CERTIFICATION: 'true',
      CAUPPO_PLAYWRIGHT_SPRINT23_MANAGER_LANE: 'task-15-red',
    },
    stdio: 'inherit',
  },
)

process.exit(result.status ?? 1)