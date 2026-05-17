import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  probeHttp,
  resolveComposeRunwayInputs,
  ensureComposeBackedPlaywrightRunway,
} from './compose-runway-proof.mjs'
import {
  resolveSprint27CustomerPhase,
  sprint27CustomerSupportedPhases,
} from './sprint27-customer-certification-plan.js'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const approvedEnvFilePath = resolve(workspaceRoot, 'envs/.env.test')
const composeSequencingProofFile = resolve(workspaceRoot, 'tmp-compose-e2e-sequencing-proof.json')
const readinessArtifactPath = resolve(workspaceRoot, 'tmp-sprint27-customer-lane-readiness.json')
const certificationArtifactPath = resolve(workspaceRoot, 'tmp-sprint27-customer-certification.json')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const sprint27CustomerPassword = 'Sprint27Customer123!'

const [requestedMode, requestedPhase, ...forwardedArgs] = process.argv.slice(2)
const executionMode = supportedExecutionModes.has(requestedMode) ? requestedMode : 'host-run'
const rawPhase = supportedExecutionModes.has(requestedMode) ? requestedPhase : requestedMode
const phaseArgument = typeof rawPhase === 'string' && rawPhase.trim().length > 0 ? rawPhase : 'full'
const extraArgs = supportedExecutionModes.has(requestedMode)
  ? forwardedArgs
  : process.argv.slice(2).filter((value, index) => index > 0)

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

const readEnvValue = (name) => {
  const envFile = readFileSync(approvedEnvFilePath, 'utf8')
  const line = envFile.split(/\r?\n/).find((candidate) => candidate.trim().startsWith(`${name}=`))

  return line?.slice(line.indexOf('=') + 1).trim()
}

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
const approvedHostEnv = parseDotEnv(approvedEnvFilePath)
const phase = resolveSprint27CustomerPhase(phaseArgument)
const canonicalStaffProofArtifacts = [
  {
    metadataPath: resolve(
      workspaceRoot,
      'frontend/e2e/.auth/sprint23-accepted-manager-metadata.json',
    ),
    role: 'manager',
    storagePath: resolve(
      workspaceRoot,
      'frontend/e2e/.auth/sprint23-accepted-manager-storage.json',
    ),
  },
  {
    metadataPath: resolve(
      workspaceRoot,
      'frontend/e2e/.auth/sprint24-accepted-waiter-metadata.json',
    ),
    role: 'waiter',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint24-accepted-waiter-storage.json'),
  },
  {
    metadataPath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint25-accepted-chef-metadata.json'),
    role: 'chef',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint25-accepted-chef-storage.json'),
  },
  {
    metadataPath: resolve(
      workspaceRoot,
      'frontend/e2e/.auth/sprint26-accepted-cashier-metadata.json',
    ),
    role: 'cashier',
    storagePath: resolve(
      workspaceRoot,
      'frontend/e2e/.auth/sprint26-accepted-cashier-storage.json',
    ),
  },
]

if (!phase) {
  throw new Error(
    `Unsupported Sprint 27 customer certification phase ${JSON.stringify(phaseArgument)}. Supported phases: ${sprint27CustomerSupportedPhases.join(', ')}.`,
  )
}

const missingSpecs = phase.specs.filter(
  (specPath) => !existsSync(resolve(workspaceRoot, 'frontend', specPath.replace(/^e2e\//, 'e2e/'))),
)

if (missingSpecs.length > 0) {
  throw new Error(
    [
      `Sprint 27 customer certification phase ${phase.id} is fail-closed until all named specs exist.`,
      ...missingSpecs.map((specPath) => `- Missing spec: ${specPath}`),
    ].join('\n'),
  )
}

const resetAuthRateLimitState = () => {
  if (process.env.CAUPPO_SPRINT27_CUSTOMER_SKIP_RATE_LIMIT_RESET === 'true') {
    return
  }

  const redisPassword = readEnvValue('REDIS_PASSWORD')

  if (!redisPassword) {
    throw new Error(
      'REDIS_PASSWORD is required in envs/.env.test for Sprint 27 customer rate-limit reset',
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

const readJsonFile = (filePath) => JSON.parse(readFileSync(filePath, 'utf8'))

const canonicalStaffProofStateNeedsSeed = () => {
  for (const artifact of canonicalStaffProofArtifacts) {
    if (!existsSync(artifact.metadataPath) || !existsSync(artifact.storagePath)) {
      return true
    }
  }

  try {
    const managerMetadata = readJsonFile(canonicalStaffProofArtifacts[0].metadataPath)
    const canonicalRestaurantId = managerMetadata.restaurantId

    if (typeof canonicalRestaurantId !== 'string' || canonicalRestaurantId.length === 0) {
      return true
    }

    for (const artifact of canonicalStaffProofArtifacts.slice(1)) {
      const metadata = readJsonFile(artifact.metadataPath)

      if (metadata.restaurantId !== canonicalRestaurantId) {
        return true
      }
    }

    return false
  } catch {
    return true
  }
}

const ensureCanonicalStaffProofState = () => {
  if (!canonicalStaffProofStateNeedsSeed()) {
    return
  }

  resetAuthRateLimitState()

  const result = spawnSync(
    process.execPath,
    [delegatedRunnerPath, executionMode, 'e2e/customer/sprint27-staff-proof-seed.spec.ts'],
    {
      env: {
        ...dockerEnv,
        ...approvedHostEnv,
        CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_STAFF_SEED: 'true',
        CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_READINESS_FILE: readinessArtifactPath,
      },
      stdio: 'inherit',
    },
  )

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }

  if (canonicalStaffProofStateNeedsSeed()) {
    throw new Error(
      'Sprint 27 staff proof-state seed finished without producing canonical persisted auth artifacts.',
    )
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
      `Failed to read notification-service /health before Sprint 27 customer certification: ${healthProbe.stderr || healthProbe.stdout || 'unknown error'}`,
    )
  }

  return JSON.parse(healthProbe.stdout)
}

const buildSprint27CustomerIdentity = () => {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  return {
    email: `sprint27.customer.${uniqueSuffix}@test.local`,
    password: sprint27CustomerPassword,
    name: 'Sprint 27 Customer',
  }
}

const ensureSprint27CustomerIdentity = async () => {
  const customerIdentity = buildSprint27CustomerIdentity()
  const registerProbe = await probeHttp({
    url: 'http://api.cauppo.localhost/v1/auth/register',
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: customerIdentity.name,
      email: customerIdentity.email,
      password: customerIdentity.password,
    }),
    acceptableStatuses: [201],
  })

  const registrationReady =
    registerProbe.ok &&
    registerProbe.bodyJson?.email === customerIdentity.email &&
    registerProbe.bodyJson?.role === 'CUSTOMER'

  return {
    customerIdentity,
    registerProbe,
    registrationReady,
  }
}

const collectSprint27Readiness = async () => {
  const blockers = []

  if (executionMode === 'compose-backed') {
    await ensureComposeBackedPlaywrightRunway(
      resolveComposeRunwayInputs(workspaceRoot, composeSequencingProofFile),
    )
  }

  resetAuthRateLimitState()

  const healthChecks = await Promise.all([
    probeHttp({
      url: 'http://auth.cauppo.localhost/ui/v2/login/healthy',
      requireHealthyBodyStatus: true,
    }),
    probeHttp({ url: 'http://app.cauppo.localhost/health', requireHealthyBodyStatus: true }),
    probeHttp({ url: 'http://127.0.0.1:3001/health', requireHealthyBodyStatus: true }),
    probeHttp({ url: 'http://127.0.0.1:3002/health', requireHealthyBodyStatus: true }),
    probeHttp({ url: 'http://127.0.0.1:8081/health', requireHealthyBodyStatus: true }),
    probeHttp({ url: 'http://127.0.0.1:8082/health', requireHealthyBodyStatus: true }),
    probeHttp({ url: 'http://127.0.0.1:8083/health', requireHealthyBodyStatus: true }),
    probeHttp({ url: 'http://127.0.0.1:8084/health', requireHealthyBodyStatus: true }),
  ])

  for (const check of healthChecks) {
    if (!check.ok) {
      blockers.push(
        `Health probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  const routeChecks = await Promise.all([
    probeHttp({ url: 'http://app.cauppo.localhost/login' }),
    probeHttp({ url: 'http://app.cauppo.localhost/scanner' }),
    probeHttp({ url: 'http://auth.cauppo.localhost/ui/v2/login/healthy' }),
  ])

  for (const check of routeChecks) {
    if (!check.ok) {
      blockers.push(
        `Browser-entry probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  const customerIdentityBootstrap = await ensureSprint27CustomerIdentity()

  if (!customerIdentityBootstrap.registrationReady) {
    blockers.push(
      `Customer identity bootstrap ${customerIdentityBootstrap.registerProbe.method} ${customerIdentityBootstrap.registerProbe.url} returned ${customerIdentityBootstrap.registerProbe.status}${customerIdentityBootstrap.registerProbe.bodySummary ? ` with ${customerIdentityBootstrap.registerProbe.bodySummary}` : ''}.`,
    )
  }

  const loginProbe = customerIdentityBootstrap.registrationReady
    ? await probeHttp({
        url: 'http://api.cauppo.localhost/v1/auth/login',
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: customerIdentityBootstrap.customerIdentity.email,
          password: customerIdentityBootstrap.customerIdentity.password,
        }),
      })
    : null

  const loginSession = loginProbe?.bodyJson?.session
  const accessToken = loginSession?.tokenSet?.accessToken
  const binding = loginSession?.binding
  const loginReturnsBrowserSession =
    loginProbe?.ok === true &&
    loginProbe.bodyJson?.authenticationState === 'AUTHENTICATED' &&
    loginProbe.bodyJson?.continuation?.nextStep === 'AUTHORITATIVE_ROUTE_RESOLUTION' &&
    typeof accessToken === 'string' &&
    accessToken.length > 0 &&
    typeof binding?.sid === 'string' &&
    binding.sid.length > 0

  if (loginProbe && !loginReturnsBrowserSession) {
    blockers.push(
      `Customer login probe ${loginProbe.method} ${loginProbe.url} returned ${loginProbe.status}${loginProbe.bodySummary ? ` with ${loginProbe.bodySummary}` : ''}.`,
    )
  }

  const myRolesProbe = loginReturnsBrowserSession
    ? await probeHttp({
        url: 'http://api.cauppo.localhost/v1/auth/my-roles',
        headers: { authorization: `Bearer ${accessToken}` },
      })
    : null

  const customerRoles = Array.isArray(myRolesProbe?.bodyJson?.roles)
    ? myRolesProbe.bodyJson.roles
    : []
  const hasSingleCustomerRole =
    myRolesProbe?.ok === true && customerRoles.length === 1 && customerRoles[0]?.role === 'CUSTOMER'

  if (myRolesProbe && !hasSingleCustomerRole) {
    blockers.push(
      `Customer roles probe ${myRolesProbe.method} ${myRolesProbe.url} returned ${myRolesProbe.status}${myRolesProbe.bodySummary ? ` with ${myRolesProbe.bodySummary}` : ''}.`,
    )
  }

  const notificationHealth = fetchNotificationHealth()
  const stageResults = {
    envGuard: true,
    stackHealth: healthChecks.every((check) => check.ok),
    browserEntry: routeChecks.every((check) => check.ok),
    customerIdentityBootstrap: customerIdentityBootstrap.registrationReady,
    realAuthLogin: Boolean(loginReturnsBrowserSession),
    singleRoleCustomerReady: hasSingleCustomerRole,
    realtimeReady:
      notificationHealth?.checks?.replaySafe === 'ok' || executionMode !== 'compose-backed',
  }

  return {
    blockers,
    stageResults,
    healthChecks,
    routeChecks,
    customerIdentityBootstrap,
    notificationHealth,
    loginProbe,
    myRolesProbe,
  }
}

const readinessChecks = await collectSprint27Readiness()
const readiness = {
  generatedAt: new Date().toISOString(),
  command: `node ./e2e/run-sprint27-customer-certification.mjs ${executionMode} ${phase.id}`,
  executionMode,
  lane: 'sprint-27-customer-certification',
  phase: phase.id,
  phaseTitle: phase.title,
  specs: phase.specs,
  authEntryExpectation: {
    loginMethod: 'real customer email/password',
    rolePickerAllowed: false,
    singleRoleCustomerLanding: '/scanner',
  },
  customerIdentity: {
    email: readinessChecks.customerIdentityBootstrap.customerIdentity.email,
    name: readinessChecks.customerIdentityBootstrap.customerIdentity.name,
    source: 'phase-a preflight bootstrap',
  },
  checks: {
    healthChecks: readinessChecks.healthChecks,
    routeChecks: readinessChecks.routeChecks,
    customerRegistrationProbe: readinessChecks.customerIdentityBootstrap.registerProbe,
    ...(readinessChecks.loginProbe ? { loginProbe: readinessChecks.loginProbe } : {}),
    ...(readinessChecks.myRolesProbe ? { myRolesProbe: readinessChecks.myRolesProbe } : {}),
  },
  notificationHealth: readinessChecks.notificationHealth,
  stageResults: readinessChecks.stageResults,
  blockers: readinessChecks.blockers,
}

writeFileSync(readinessArtifactPath, `${JSON.stringify(readiness, null, 2)}\n`, 'utf8')

if (readinessChecks.blockers.length > 0) {
  throw new Error(readinessChecks.blockers.join('\n'))
}

ensureCanonicalStaffProofState()

if (phase.id === 'phase-a') {
  writeFileSync(
    certificationArtifactPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        command: `node ./e2e/run-sprint27-customer-certification.mjs ${executionMode} ${phase.id}`,
        executionMode,
        certification: 'sprint27-customer',
        lane: readiness.lane,
        phase: phase.id,
        phaseTitle: phase.title,
        specs: [],
        exitCode: 0,
        success: true,
        signal: null,
        artifactPath: 'tmp-sprint27-customer-certification.json',
        evidence: [
          'tmp-sprint27-customer-lane-readiness.json',
          'tmp-sprint27-customer-certification.json',
        ],
        authEntryExpectation: readiness.authEntryExpectation,
        customerIdentity: readiness.customerIdentity,
        notificationHealth: readiness.notificationHealth,
        stageResults: readiness.stageResults,
      },
      null,
      2,
    )}\n`,
    'utf8',
  )

  process.exit(0)
}

const result = spawnSync(
  process.execPath,
  [delegatedRunnerPath, executionMode, ...phase.specs, ...extraArgs],
  {
    env: {
      ...dockerEnv,
      ...approvedHostEnv,
      CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_CERTIFICATION: 'true',
      CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_PHASE: phase.id,
      CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_READINESS_FILE: readinessArtifactPath,
      CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_EXPECTED_LANDING: '/scanner',
      CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_FORBID_ROLE_PICKER: 'true',
      CAUPPO_SPRINT27_CUSTOMER_EMAIL:
        readinessChecks.customerIdentityBootstrap.customerIdentity.email,
      CAUPPO_SPRINT27_CUSTOMER_PASSWORD:
        readinessChecks.customerIdentityBootstrap.customerIdentity.password,
    },
    stdio: 'inherit',
  },
)

writeFileSync(
  certificationArtifactPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      command: `node ./e2e/run-sprint27-customer-certification.mjs ${executionMode} ${phase.id}`,
      executionMode,
      certification: 'sprint27-customer',
      lane: readiness.lane,
      phase: phase.id,
      phaseTitle: phase.title,
      specs: phase.specs,
      exitCode: result.status ?? 1,
      success: result.status === 0,
      signal: result.signal ?? null,
      artifactPath: 'tmp-sprint27-customer-certification.json',
      evidence: [
        'tmp-sprint27-customer-lane-readiness.json',
        'tmp-sprint27-customer-certification.json',
        'frontend/test-results/',
      ],
      authEntryExpectation: readiness.authEntryExpectation,
      customerIdentity: readiness.customerIdentity,
      notificationHealth: readiness.notificationHealth,
      stageResults: readiness.stageResults,
    },
    null,
    2,
  )}\n`,
  'utf8',
)

process.exit(result.status ?? 1)
