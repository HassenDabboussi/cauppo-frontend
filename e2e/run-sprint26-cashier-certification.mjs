import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const approvedEnvFilePath = resolve(workspaceRoot, 'envs/.env.test')
const readinessArtifactPath = resolve(workspaceRoot, 'tmp-sprint26-cashier-lane-readiness.json')
const certificationArtifactPath = resolve(workspaceRoot, 'tmp-sprint26-cashier-certification.json')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const sprint26CashierSpecs = [
  'e2e/cashier/cashier-invitation-flow.spec.ts',
  'e2e/cashier/cashier-dashboard.spec.ts',
  'e2e/cashier/cashier-ticket-modal.spec.ts',
  'e2e/cashier/cashier-mark-paid.spec.ts',
  'e2e/cashier/cashier-paid-tab.spec.ts',
  'e2e/cashier/cashier-realtime-notifications.spec.ts',
  'e2e/cashier/cashier-realtime-replay.spec.ts',
  'e2e/cashier/cashier-realtime-degraded.spec.ts',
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

const approvedHostEnv = parseDotEnv(approvedEnvFilePath)

const readEnvValue = (name) => {
  const envFile = readFileSync(resolve(workspaceRoot, 'envs/.env.test'), 'utf8')
  const line = envFile.split(/\r?\n/).find((candidate) => candidate.trim().startsWith(`${name}=`))

  return line?.slice(line.indexOf('=') + 1).trim()
}

const resetAuthRateLimitState = () => {
  if (
    executionMode !== 'compose-backed' ||
    process.env.CAUPPO_SPRINT26_CASHIER_SKIP_RATE_LIMIT_RESET === 'true'
  ) {
    return
  }

  const redisPassword = readEnvValue('REDIS_PASSWORD')

  if (!redisPassword) {
    console.warn('REDIS_PASSWORD not found in envs/.env.test — skipping auth rate-limit reset')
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
      'keys=$(redis-cli -n 1 --scan --pattern \'auth:ratelimit:*\'); if [ -n "$keys" ]; then printf \'%s\n\' "$keys" | xargs redis-cli -n 1 del >/dev/null; fi',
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

const fetchNotificationHealth = () => {
  if (executionMode !== 'compose-backed') {
    return {
      status: 'skipped',
      service: 'notification-service',
      checks: {
        rabbitmq: 'skipped',
        redis: 'skipped',
        replaySafe: 'skipped',
      },
      timestamp: new Date().toISOString(),
    }
  }

  const healthProbe = spawnSync(
    'docker',
    [
      'compose',
      '--env-file',
      'envs/.env.test',
      'exec',
      '-T',
      'notification-service',
      'sh',
      '-lc',
      'wget -qO- http://127.0.0.1:$PORT/health',
    ],
    {
      cwd: workspaceRoot,
      env: dockerEnv,
      encoding: 'utf8',
    },
  )

  if (healthProbe.status !== 0) {
    throw new Error(
      `Failed to read notification-service /health before Sprint 26 cashier certification: ${healthProbe.stderr || healthProbe.stdout || 'unknown error'}`,
    )
  }

  return JSON.parse(healthProbe.stdout)
}

const writeReadinessEvidence = (notificationHealth) => {
  const readiness = {
    generatedAt: new Date().toISOString(),
    command: `node ./e2e/run-sprint26-cashier-certification.mjs ${executionMode}`,
    executionMode,
    lane: 'sprint-26-cashier-certification',
    check: 'Sprint 26 cashier lane readiness',
    notificationHealth,
    replaySafe: notificationHealth?.checks?.replaySafe === 'ok',
    rabbitmqReady: notificationHealth?.checks?.rabbitmq === 'ok',
    redisReady: notificationHealth?.checks?.redis === 'ok',
    evidenceFilePath: readinessArtifactPath,
  }

  writeFileSync(readinessArtifactPath, `${JSON.stringify(readiness, null, 2)}\n`, 'utf8')
  return readiness
}

resetAuthRateLimitState()
const readiness = writeReadinessEvidence(fetchNotificationHealth())

const result = spawnSync(
  process.execPath,
  [delegatedRunnerPath, executionMode, ...sprint26CashierSpecs, ...extraArgs],
  {
    env: {
      ...dockerEnv,
      ...approvedHostEnv,
      CAUPPO_PLAYWRIGHT_SPRINT26_CASHIER_CERTIFICATION: 'true',
      CAUPPO_PLAYWRIGHT_SPRINT26_CASHIER_LANE: readiness.replaySafe
        ? 'replay-safe'
        : 'degraded-fallback',
      CAUPPO_PLAYWRIGHT_SPRINT26_CASHIER_READINESS_FILE: readinessArtifactPath,
    },
    stdio: 'inherit',
  },
)

writeFileSync(
  certificationArtifactPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      command: `node ./e2e/run-sprint26-cashier-certification.mjs ${executionMode}`,
      executionMode,
      lane: readiness.lane,
      certification: 'sprint26-cashier',
      specs: sprint26CashierSpecs,
      exitCode: result.status ?? 1,
      success: result.status === 0,
      signal: result.signal ?? null,
      artifactPath: 'tmp-sprint26-cashier-certification.json',
      evidence: [
        'tmp-sprint26-cashier-lane-readiness.json',
        'tmp-sprint26-cashier-certification.json',
        'frontend/test-results/',
      ],
      notificationHealth: readiness.notificationHealth,
      replaySafe: readiness.replaySafe,
    },
    null,
    2,
  )}\n`,
  'utf8',
)

process.exit(result.status ?? 1)
