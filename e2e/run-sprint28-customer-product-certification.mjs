import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ensureComposeBackedPlaywrightRunway,
  probeHttp,
  resolveComposeRunwayInputs,
} from './compose-runway-proof.mjs'
import {
  resolveSprint28CustomerProductIndividualProof,
  resolveSprint28CustomerProductPhase,
  sprint28CustomerProductIndividualSpecOrder,
  sprint28CustomerProductSupportedPhases,
} from './sprint28-customer-product-certification-plan.js'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const approvedEnvFilePath = resolve(workspaceRoot, 'envs/.env.test')
const composeSequencingProofFile = resolve(workspaceRoot, 'tmp-compose-e2e-sequencing-proof.json')
const readinessArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint28-customer-product-lane-readiness.json',
)
const certificationArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint28-customer-product-certification.json',
)
const sprint27ReadinessArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint27-customer-lane-readiness.json',
)
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const sprint27CustomerPassword = 'Sprint27Customer123!'

const [requestedMode, requestedPhase, ...forwardedArgs] = process.argv.slice(2)
const executionMode = supportedExecutionModes.has(requestedMode) ? requestedMode : 'host-run'
const rawPhase = supportedExecutionModes.has(requestedMode) ? requestedPhase : requestedMode
const phaseArgument =
  typeof rawPhase === 'string' && rawPhase.trim().length > 0 ? rawPhase : 'phase-a'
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

const readJsonFile = (filePath) => JSON.parse(readFileSync(filePath, 'utf8'))

const resolveReusableSprint27CustomerIdentity = () => {
  if (!existsSync(sprint27ReadinessArtifactPath)) {
    return null
  }

  try {
    const readiness = readJsonFile(sprint27ReadinessArtifactPath)
    const email = readiness?.customerIdentity?.email

    if (typeof email !== 'string' || email.length === 0) {
      return null
    }

    return {
      email,
      password: sprint27CustomerPassword,
      source: 'tmp-sprint27-customer-lane-readiness.json',
    }
  } catch {
    return null
  }
}

const reusableSprint27AdditionalCustomers = [
  {
    email: 'sprint27.customer.shared@test.local',
    password: sprint27CustomerPassword,
    source: 'reusable Sprint 27 shared customer fixture',
  },
  {
    email: 'sprint27.customer.browse@test.local',
    password: sprint27CustomerPassword,
    source: 'reusable Sprint 27 browse customer fixture',
  },
  {
    email: 'sprint27.customer.extra@test.local',
    password: sprint27CustomerPassword,
    source: 'reusable Sprint 27 extra customer fixture',
  },
]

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

const approvedHostEnv = parseDotEnv(approvedEnvFilePath)
const dockerEnv = resolveDockerEnv()
const phase = resolveSprint28CustomerProductPhase(phaseArgument)
const individualProof = resolveSprint28CustomerProductIndividualProof(phaseArgument)
const fixedStaffArtifacts = [
  {
    emailKey: 'managerEmail',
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
    emailKey: 'waiterEmail',
    metadataPath: resolve(
      workspaceRoot,
      'frontend/e2e/.auth/sprint24-accepted-waiter-metadata.json',
    ),
    role: 'waiter',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint24-accepted-waiter-storage.json'),
  },
  {
    emailKey: 'chefEmail',
    metadataPath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint25-accepted-chef-metadata.json'),
    role: 'chef',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint25-accepted-chef-storage.json'),
  },
  {
    emailKey: 'cashierEmail',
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

if (!phase && phaseArgument !== 'individual' && !individualProof) {
  throw new Error(
    `Unsupported Sprint 28 customer product certification phase ${JSON.stringify(phaseArgument)}. Supported phases: ${sprint28CustomerProductSupportedPhases.join(', ')}.`,
  )
}

const specs =
  phaseArgument === 'individual'
    ? sprint28CustomerProductIndividualSpecOrder
    : individualProof
      ? individualProof.specs
      : phase.specs
const missingSpecs = specs.filter(
  (specPath) => !existsSync(resolve(workspaceRoot, 'frontend', specPath)),
)

if (missingSpecs.length > 0) {
  throw new Error(
    [
      'Sprint 28 customer product certification is fail-closed until all named specs exist.',
      ...missingSpecs.map((specPath) => `- Missing spec: ${specPath}`),
    ].join('\n'),
  )
}

const validateFixedStaffArtifacts = () => {
  const blockers = []
  const identities = []
  let canonicalRestaurantId = null

  for (const artifact of fixedStaffArtifacts) {
    if (!existsSync(artifact.metadataPath) || !existsSync(artifact.storagePath)) {
      blockers.push(
        `Missing fixed ${artifact.role} auth artifact. Refusing to register a replacement during Sprint 28 certification.`,
      )
      continue
    }

    try {
      const metadata = readJsonFile(artifact.metadataPath)
      const restaurantId = metadata.restaurantId
      const email = metadata[artifact.emailKey]

      if (typeof restaurantId !== 'string' || restaurantId.length === 0) {
        blockers.push(`Fixed ${artifact.role} metadata is missing restaurantId.`)
      }

      if (typeof email !== 'string' || email.length === 0) {
        blockers.push(`Fixed ${artifact.role} metadata is missing ${artifact.emailKey}.`)
      }

      canonicalRestaurantId ??= restaurantId

      if (restaurantId !== canonicalRestaurantId) {
        blockers.push(
          `Fixed ${artifact.role} restaurantId ${restaurantId} does not match manager restaurantId ${canonicalRestaurantId}.`,
        )
      }

      identities.push({
        email,
        metadataPath: artifact.metadataPath,
        restaurantId,
        role: artifact.role,
        storagePath: artifact.storagePath,
      })
    } catch (error) {
      blockers.push(
        `Failed to parse fixed ${artifact.role} metadata: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }

  return {
    blockers,
    identities,
    restaurantId: canonicalRestaurantId,
  }
}

const validateFixedCustomerCredentials = async () => {
  const reusableSprint27Customer = resolveReusableSprint27CustomerIdentity()
  const primaryEmail =
    process.env.CAUPPO_SPRINT28_CUSTOMER_EMAIL ??
    process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ??
    reusableSprint27Customer?.email ??
    ''
  const primaryPassword =
    process.env.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
    process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
    reusableSprint27Customer?.password ??
    ''
  let secondEmail = process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ?? ''
  let secondPassword = process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ?? ''
  const blockers = []

  const validateLogin = async (email, password, label) => {
    if (!email || !password) {
      blockers.push(
        `${label} customer credentials are required for Sprint 28 real-auth certification.`,
      )
      return null
    }

    const loginProbe = await probeHttp({
      url: 'http://api.cauppo.localhost/v1/auth/login',
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const loginSession = loginProbe.bodyJson?.session
    const accessToken = loginSession?.tokenSet?.accessToken

    if (
      !loginProbe.ok ||
      loginProbe.bodyJson?.authenticationState !== 'AUTHENTICATED' ||
      typeof accessToken !== 'string' ||
      accessToken.length === 0
    ) {
      blockers.push(
        `${label} customer login failed with ${loginProbe.status}${loginProbe.bodySummary ? `: ${loginProbe.bodySummary}` : ''}.`,
      )
      return { loginProbe }
    }

    const myRolesProbe = await probeHttp({
      url: 'http://api.cauppo.localhost/v1/auth/my-roles',
      headers: { authorization: `Bearer ${accessToken}` },
    })
    const roles = Array.isArray(myRolesProbe.bodyJson?.roles) ? myRolesProbe.bodyJson.roles : []
    const isSingleCustomer = myRolesProbe.ok && roles.length === 1 && roles[0]?.role === 'CUSTOMER'

    if (!isSingleCustomer) {
      blockers.push(
        `${label} customer must have exactly one CUSTOMER role; my-roles returned ${myRolesProbe.status}${myRolesProbe.bodySummary ? `: ${myRolesProbe.bodySummary}` : ''}.`,
      )
    }

    return { loginProbe, myRolesProbe }
  }

  const primary = await validateLogin(primaryEmail, primaryPassword, 'Primary')
  let second =
    secondEmail || secondPassword
      ? await validateLogin(secondEmail, secondPassword, 'Secondary')
      : null
  let secondSource = 'fixed-real-auth-login'

  if (!second) {
    for (const candidate of reusableSprint27AdditionalCustomers) {
      const candidateBlockerCount = blockers.length
      const candidateProbe = await validateLogin(candidate.email, candidate.password, 'Secondary')

      if (blockers.length === candidateBlockerCount) {
        secondEmail = candidate.email
        secondPassword = candidate.password
        second = candidateProbe
        secondSource = candidate.source
        break
      }

      blockers.splice(candidateBlockerCount)
    }
  }

  return {
    blockers,
    customers: {
      primary: {
        email: primaryEmail,
        source:
          reusableSprint27Customer?.email === primaryEmail
            ? reusableSprint27Customer.source
            : 'fixed-real-auth-login',
      },
      ...(secondEmail ? { secondary: { email: secondEmail, source: secondSource } } : {}),
    },
    probes: {
      primary,
      ...(second ? { second } : {}),
    },
    env: {
      CAUPPO_SPRINT28_CUSTOMER_EMAIL: primaryEmail,
      CAUPPO_SPRINT28_CUSTOMER_PASSWORD: primaryPassword,
      CAUPPO_SPRINT27_CUSTOMER_EMAIL: primaryEmail,
      CAUPPO_SPRINT27_CUSTOMER_PASSWORD: primaryPassword,
      ...(secondEmail ? { CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL: secondEmail } : {}),
      ...(secondPassword ? { CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD: secondPassword } : {}),
    },
  }
}

const fetchNotificationHealth = () => {
  if (executionMode !== 'compose-backed') {
    return {
      status: 'skipped',
      service: 'notification-service',
      checks: { replaySafe: 'skipped' },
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
      `Failed to read notification-service /health before Sprint 28 certification: ${healthProbe.stderr || healthProbe.stdout || 'unknown error'}`,
    )
  }

  return JSON.parse(healthProbe.stdout)
}

const collectReadiness = async () => {
  const blockers = []

  if (executionMode === 'compose-backed') {
    await ensureComposeBackedPlaywrightRunway(
      resolveComposeRunwayInputs(workspaceRoot, composeSequencingProofFile),
    )
  }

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
    probeHttp({ url: 'http://app.cauppo.localhost/profile' }),
    probeHttp({ url: 'http://auth.cauppo.localhost/ui/v2/login/healthy' }),
  ])

  for (const check of routeChecks) {
    if (!check.ok) {
      blockers.push(
        `Browser-entry probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  const staff = validateFixedStaffArtifacts()
  const customers = await validateFixedCustomerCredentials()
  const notificationHealth = fetchNotificationHealth()

  blockers.push(...staff.blockers, ...customers.blockers)

  return {
    blockers,
    customers,
    healthChecks,
    notificationHealth,
    routeChecks,
    staff,
    stageResults: {
      browserEntry: routeChecks.every((check) => check.ok),
      fixedCustomerLogin: customers.blockers.length === 0,
      fixedStaffArtifacts: staff.blockers.length === 0,
      stackHealth: healthChecks.every((check) => check.ok),
      realtimeReady:
        notificationHealth?.checks?.replaySafe === 'ok' || executionMode !== 'compose-backed',
    },
  }
}

const readinessChecks = await collectReadiness()
const lanePhase =
  phaseArgument === 'individual'
    ? { id: 'individual', title: 'Individual E2E proofs in logical order' }
    : individualProof
      ? individualProof
      : phase
const readiness = {
  generatedAt: new Date().toISOString(),
  command: `node ./e2e/run-sprint28-customer-product-certification.mjs ${executionMode} ${lanePhase.id}`,
  executionMode,
  lane: 'sprint-28-customer-product-certification',
  phase: lanePhase.id,
  phaseTitle: lanePhase.title,
  specs,
  authEntryExpectation: {
    loginMethod: 'real customer email/password',
    rolePickerAllowed: false,
    singleRoleCustomerLanding: '/scanner',
  },
  fixedIdentityPolicy: {
    staffRegistrationAllowedDuringCertification: false,
    staffRoles: ['manager', 'waiter', 'cashier', 'chef'],
  },
  customerIdentities: readinessChecks.customers.customers,
  staffIdentities: readinessChecks.staff.identities,
  checks: {
    healthChecks: readinessChecks.healthChecks,
    routeChecks: readinessChecks.routeChecks,
    customerProbes: readinessChecks.customers.probes,
  },
  notificationHealth: readinessChecks.notificationHealth,
  stageResults: readinessChecks.stageResults,
  blockers: readinessChecks.blockers,
}

writeFileSync(readinessArtifactPath, `${JSON.stringify(readiness, null, 2)}\n`, 'utf8')

if (readinessChecks.blockers.length > 0) {
  throw new Error(readinessChecks.blockers.join('\n'))
}

if (lanePhase.id === 'phase-a') {
  writeFileSync(
    certificationArtifactPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        command: readiness.command,
        executionMode,
        certification: 'sprint28-customer-product',
        lane: readiness.lane,
        phase: lanePhase.id,
        phaseTitle: lanePhase.title,
        specs: [],
        exitCode: 0,
        success: true,
        signal: null,
        artifactPath: 'tmp-sprint28-customer-product-certification.json',
        evidence: [
          'tmp-sprint28-customer-product-lane-readiness.json',
          'tmp-sprint28-customer-product-certification.json',
        ],
        authEntryExpectation: readiness.authEntryExpectation,
        fixedIdentityPolicy: readiness.fixedIdentityPolicy,
        customerIdentities: readiness.customerIdentities,
        staffIdentities: readiness.staffIdentities,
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

const runSpec = (specPath) =>
  spawnSync(process.execPath, [delegatedRunnerPath, executionMode, specPath, ...extraArgs], {
    env: {
      ...dockerEnv,
      ...approvedHostEnv,
      ...readinessChecks.customers.env,
      CAUPPO_PLAYWRIGHT_SPRINT28_CUSTOMER_PRODUCT_CERTIFICATION: 'true',
      CAUPPO_PLAYWRIGHT_SPRINT28_CUSTOMER_PRODUCT_PHASE: lanePhase.id,
      CAUPPO_PLAYWRIGHT_SPRINT28_CUSTOMER_PRODUCT_READINESS_FILE: readinessArtifactPath,
      CAUPPO_PLAYWRIGHT_SPRINT28_FIXED_STAFF_REGISTRATION_ALLOWED: 'false',
      CAUPPO_PLAYWRIGHT_SPRINT28_EXPECTED_LANDING: '/scanner',
      CAUPPO_PLAYWRIGHT_SPRINT28_FORBID_ROLE_PICKER: 'true',
    },
    stdio: 'inherit',
  })

let result
const specResults = []

if (lanePhase.id === 'individual') {
  for (const specPath of specs) {
    result = runSpec(specPath)
    specResults.push({ specPath, exitCode: result.status ?? 1, signal: result.signal ?? null })

    if (result.status !== 0) {
      break
    }
  }
} else {
  result = spawnSync(
    process.execPath,
    [delegatedRunnerPath, executionMode, ...specs, ...extraArgs],
    {
      env: {
        ...dockerEnv,
        ...approvedHostEnv,
        ...readinessChecks.customers.env,
        CAUPPO_PLAYWRIGHT_SPRINT28_CUSTOMER_PRODUCT_CERTIFICATION: 'true',
        CAUPPO_PLAYWRIGHT_SPRINT28_CUSTOMER_PRODUCT_PHASE: lanePhase.id,
        CAUPPO_PLAYWRIGHT_SPRINT28_CUSTOMER_PRODUCT_READINESS_FILE: readinessArtifactPath,
        CAUPPO_PLAYWRIGHT_SPRINT28_FIXED_STAFF_REGISTRATION_ALLOWED: 'false',
        CAUPPO_PLAYWRIGHT_SPRINT28_EXPECTED_LANDING: '/scanner',
        CAUPPO_PLAYWRIGHT_SPRINT28_FORBID_ROLE_PICKER: 'true',
      },
      stdio: 'inherit',
    },
  )
}

writeFileSync(
  certificationArtifactPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      command: readiness.command,
      executionMode,
      certification: 'sprint28-customer-product',
      lane: readiness.lane,
      phase: lanePhase.id,
      phaseTitle: lanePhase.title,
      specs,
      specResults,
      exitCode: result?.status ?? 1,
      success: result?.status === 0,
      signal: result?.signal ?? null,
      artifactPath: 'tmp-sprint28-customer-product-certification.json',
      evidence: [
        'tmp-sprint28-customer-product-lane-readiness.json',
        'tmp-sprint28-customer-product-certification.json',
        'frontend/test-results/',
      ],
      authEntryExpectation: readiness.authEntryExpectation,
      fixedIdentityPolicy: readiness.fixedIdentityPolicy,
      customerIdentities: readiness.customerIdentities,
      staffIdentities: readiness.staffIdentities,
      notificationHealth: readiness.notificationHealth,
      stageResults: readiness.stageResults,
    },
    null,
    2,
  )}\n`,
  'utf8',
)

process.exit(result?.status ?? 1)
