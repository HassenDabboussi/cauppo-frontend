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
  resolveSprint29TableOrderingIndividualProof,
  resolveSprint29TableOrderingPhase,
  sprint29TableOrderingIndividualSpecOrder,
  sprint29TableOrderingSupportedPhases,
} from './sprint29-table-ordering-certification-plan.js'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const approvedEnvFilePath = resolve(workspaceRoot, 'envs/.env.test')
const composeSequencingProofFile = resolve(workspaceRoot, 'tmp-compose-e2e-sequencing-proof.json')
const readinessArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint29-table-ordering-lane-readiness.json',
)
const certificationArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint29-table-ordering-certification.json',
)
const sprint27ReadinessArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint27-customer-lane-readiness.json',
)
const sprint28ReadinessArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint28-customer-product-lane-readiness.json',
)
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const retiredOldModelSpecPatterns = [/sprint28.*grouping/i, /grouped-ticket/i, /linked-order/i]
const sprint27CustomerPassword = 'Sprint27Customer123!'
const sprint29CustomerPassword = 'Sprint29Customer123!'
const fixedSprint29CustomerIdentities = [
  {
    email: 'sprint29.customer.primary@test.local',
    name: 'Sprint 29 Primary Customer',
    password: sprint29CustomerPassword,
    seedWhenMissing: true,
    source: 'fixed Sprint 29 primary customer fixture',
  },
  {
    email: 'sprint29.customer.secondary@test.local',
    name: 'Sprint 29 Secondary Customer',
    password: sprint29CustomerPassword,
    seedWhenMissing: true,
    source: 'fixed Sprint 29 secondary customer fixture',
  },
  {
    email: 'sprint29.customer.browse@test.local',
    name: 'Sprint 29 Browse Customer',
    password: sprint29CustomerPassword,
    seedWhenMissing: true,
    source: 'fixed Sprint 29 browse-only customer fixture',
  },
]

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
const phase = resolveSprint29TableOrderingPhase(phaseArgument)
const individualProof = resolveSprint29TableOrderingIndividualProof(phaseArgument)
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
    `Unsupported Sprint 29 table-ordering certification phase ${JSON.stringify(phaseArgument)}. Supported phases: ${sprint29TableOrderingSupportedPhases.join(', ')}.`,
  )
}

const specs =
  phaseArgument === 'individual'
    ? sprint29TableOrderingIndividualSpecOrder
    : individualProof
      ? individualProof.specs
      : phase.specs
const missingSpecs = specs.filter(
  (specPath) => !existsSync(resolve(workspaceRoot, 'frontend', specPath)),
)
const retiredOldModelSpecs = specs.filter((specPath) =>
  retiredOldModelSpecPatterns.some((pattern) => pattern.test(specPath)),
)

if (missingSpecs.length > 0) {
  throw new Error(
    [
      'Sprint 29 table-ordering certification is fail-closed until all named specs exist.',
      ...missingSpecs.map((specPath) => `- Missing spec: ${specPath}`),
    ].join('\n'),
  )
}

if (retiredOldModelSpecs.length > 0) {
  throw new Error(
    [
      'Sprint 29 table-ordering certification refuses retired old-model specs in the active suite.',
      ...retiredOldModelSpecs.map((specPath) => `- Retired spec: ${specPath}`),
    ].join('\n'),
  )
}

const resolveReusableCustomerIdentities = () => {
  const identities = []

  if (existsSync(sprint28ReadinessArtifactPath)) {
    try {
      const readiness = readJsonFile(sprint28ReadinessArtifactPath)
      const primary = readiness?.customerIdentities?.primary
      const secondary = readiness?.customerIdentities?.secondary

      if (typeof primary?.email === 'string' && primary.email.length > 0) {
        identities.push({
          email: primary.email,
          password:
            approvedHostEnv.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
            process.env.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
            '',
          source: 'tmp-sprint28-customer-product-lane-readiness.json primary customer',
        })
      }

      if (typeof secondary?.email === 'string' && secondary.email.length > 0) {
        identities.push({
          email: secondary.email,
          password:
            approvedHostEnv.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
            process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
            sprint27CustomerPassword,
          source: 'tmp-sprint28-customer-product-lane-readiness.json secondary customer',
        })
      }
    } catch {
      // Ignore stale readiness artifacts; each candidate login is validated below.
    }
  }

  if (existsSync(sprint27ReadinessArtifactPath)) {
    try {
      const readiness = readJsonFile(sprint27ReadinessArtifactPath)
      const email = readiness?.customerIdentity?.email

      if (typeof email === 'string' && email.length > 0) {
        identities.push({
          email,
          password: sprint27CustomerPassword,
          source: 'tmp-sprint27-customer-lane-readiness.json customer',
        })
      }
    } catch {
      // Ignore stale readiness artifacts; each candidate login is validated below.
    }
  }

  return [
    {
      email:
        process.env.CAUPPO_SPRINT29_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT29_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT29_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT29_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT29_SECOND_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT29_THIRD_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT28_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT28_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT28_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT27_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT27_CUSTOMER_EMAIL',
    },
    ...identities,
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
    ...fixedSprint29CustomerIdentities,
  ].filter(
    (identity, index, all) =>
      identity.email &&
      identity.password &&
      all.findIndex((candidate) => candidate.email === identity.email) === index,
  )
}

const validateFixedStaffArtifacts = () => {
  const blockers = []
  const identities = []
  let canonicalRestaurantId = null

  for (const artifact of fixedStaffArtifacts) {
    if (!existsSync(artifact.metadataPath) || !existsSync(artifact.storagePath)) {
      blockers.push(
        `Missing fixed ${artifact.role} auth artifact. Refusing to register or seed a replacement during Sprint 29 certification.`,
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
  const blockers = []
  const candidates = resolveReusableCustomerIdentities()
  const selectedCustomers = []
  const probes = {}
  const seedResults = []

  const validateLogin = async (identity, label) => {
    const loginProbe = await probeHttp({
      url: 'http://api.cauppo.localhost/v1/auth/login',
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: identity.email, password: identity.password }),
    })
    const loginSession = loginProbe.bodyJson?.session
    const accessToken = loginSession?.tokenSet?.accessToken

    if (
      !loginProbe.ok ||
      loginProbe.bodyJson?.authenticationState !== 'AUTHENTICATED' ||
      typeof accessToken !== 'string' ||
      accessToken.length === 0
    ) {
      return {
        blocker: `${label} customer candidate ${identity.email} login failed with ${loginProbe.status}${loginProbe.bodySummary ? `: ${loginProbe.bodySummary}` : ''}.`,
        probe: { loginProbe },
      }
    }

    const myRolesProbe = await probeHttp({
      url: 'http://api.cauppo.localhost/v1/auth/my-roles',
      headers: { authorization: `Bearer ${accessToken}` },
    })
    const roles = Array.isArray(myRolesProbe.bodyJson?.roles) ? myRolesProbe.bodyJson.roles : []
    const isSingleCustomer = myRolesProbe.ok && roles.length === 1 && roles[0]?.role === 'CUSTOMER'

    if (!isSingleCustomer) {
      return {
        blocker: `${label} customer candidate ${identity.email} must have exactly one CUSTOMER role; my-roles returned ${myRolesProbe.status}${myRolesProbe.bodySummary ? `: ${myRolesProbe.bodySummary}` : ''}.`,
        probe: { loginProbe, myRolesProbe },
      }
    }

    return {
      blocker: null,
      probe: { loginProbe, myRolesProbe },
    }
  }

  const registerFixedCustomer = async (identity, label) => {
    const registerProbe = await probeHttp({
      url: 'http://api.cauppo.localhost/v1/auth/register',
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      acceptableStatuses: [201, 409, 429],
      body: JSON.stringify({
        name: identity.name,
        email: identity.email,
        password: identity.password,
      }),
    })

    seedResults.push({
      email: identity.email,
      label,
      ok: registerProbe.ok,
      source: identity.source,
      status: registerProbe.status,
    })

    if (registerProbe.status === 429) {
      return {
        blocker: `${label} fixed customer seed for ${identity.email} was rate limited. Stop creating users and rerun after the fixed identity exists or the limiter clears.`,
        probe: registerProbe,
      }
    }

    if (registerProbe.status === 409) {
      return {
        blocker: `${label} fixed customer ${identity.email} already exists but did not accept the Sprint 29 fixed password. Reuse requires the recorded password to match ${identity.source}.`,
        probe: registerProbe,
      }
    }

    if (registerProbe.status !== 201) {
      return {
        blocker: `${label} fixed customer seed for ${identity.email} returned ${registerProbe.status}${registerProbe.bodySummary ? `: ${registerProbe.bodySummary}` : ''}.`,
        probe: registerProbe,
      }
    }

    return {
      blocker: null,
      probe: registerProbe,
    }
  }

  for (const candidate of candidates) {
    if (selectedCustomers.some((customer) => customer.email === candidate.email)) {
      continue
    }

    const label =
      ['Primary', 'Secondary', 'Third'][selectedCustomers.length] ??
      `Customer ${selectedCustomers.length + 1}`
    const candidateProbe = await validateLogin(candidate, label)

    if (!candidateProbe.blocker) {
      selectedCustomers.push(candidate)
      probes[label.toLowerCase()] = candidateProbe.probe
    } else if (
      candidate.seedWhenMissing === true &&
      candidateProbe.probe?.loginProbe?.status !== 429
    ) {
      const registerProbe = await registerFixedCustomer(candidate, label)

      if (registerProbe.blocker) {
        blockers.push(registerProbe.blocker)

        if (registerProbe.probe?.status === 429) {
          break
        }
      } else {
        const seededProbe = await validateLogin(candidate, label)

        if (seededProbe.blocker) {
          blockers.push(seededProbe.blocker)
        } else {
          selectedCustomers.push(candidate)
          probes[label.toLowerCase()] = {
            ...seededProbe.probe,
            registerProbe: registerProbe.probe,
          }
        }
      }
    }

    if (selectedCustomers.length === 3) {
      break
    }
  }

  if (selectedCustomers.length < 3) {
    blockers.push(
      `Sprint 29 certification requires three reusable single-role CUSTOMER identities; found ${selectedCustomers.length}. Set CAUPPO_SPRINT29_CUSTOMER_EMAIL, CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL, and CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL with passwords or repair the fixed Sprint 29 customer fixtures.`,
    )
  }

  const [primary, secondary, third] = selectedCustomers

  return {
    blockers,
    customers: {
      ...(primary ? { primary: { email: primary.email, source: primary.source } } : {}),
      ...(secondary ? { secondary: { email: secondary.email, source: secondary.source } } : {}),
      ...(third ? { third: { email: third.email, source: third.source } } : {}),
    },
    probes,
    seedResults,
    env: {
      ...(primary
        ? {
            CAUPPO_SPRINT29_CUSTOMER_EMAIL: primary.email,
            CAUPPO_SPRINT29_CUSTOMER_PASSWORD: primary.password,
            CAUPPO_SPRINT28_CUSTOMER_EMAIL: primary.email,
            CAUPPO_SPRINT28_CUSTOMER_PASSWORD: primary.password,
            CAUPPO_SPRINT27_CUSTOMER_EMAIL: primary.email,
            CAUPPO_SPRINT27_CUSTOMER_PASSWORD: primary.password,
          }
        : {}),
      ...(secondary
        ? {
            CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL: secondary.email,
            CAUPPO_SPRINT29_SECOND_CUSTOMER_PASSWORD: secondary.password,
            CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL: secondary.email,
            CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD: secondary.password,
          }
        : {}),
      ...(third
        ? {
            CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL: third.email,
            CAUPPO_SPRINT29_THIRD_CUSTOMER_PASSWORD: third.password,
          }
        : {}),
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
      `Failed to read notification-service /health before Sprint 29 certification: ${healthProbe.stderr || healthProbe.stdout || 'unknown error'}`,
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
      fixedCustomerSeedAttempts: customers.seedResults.length,
    },
  }
}

const readinessChecks = await collectReadiness()
const lanePhase =
  phaseArgument === 'individual'
    ? { id: 'individual', title: 'Individual E2E proofs in required order' }
    : individualProof
      ? individualProof
      : phase
const readiness = {
  generatedAt: new Date().toISOString(),
  command: `node ./e2e/run-sprint29-table-ordering-certification.mjs ${executionMode} ${lanePhase.id}`,
  executionMode,
  lane: 'sprint-29-table-ordering-certification',
  phase: lanePhase.id,
  phaseTitle: lanePhase.title,
  specs,
  authEntryExpectation: {
    loginMethod: 'real customer email/password',
    rolePickerAllowed: false,
    singleRoleCustomerLanding: '/scanner',
  },
  fixedIdentityPolicy: {
    customerRegistrationAllowedDuringCertification: false,
    customerRegistrationPolicy:
      'login-first fixed deterministic customer fixture seeding only when missing',
    requiredCustomerCount: 3,
    staffRegistrationAllowedDuringCertification: false,
    staffRoles: ['manager', 'waiter', 'cashier', 'chef'],
  },
  customerIdentities: readinessChecks.customers.customers,
  staffIdentities: readinessChecks.staff.identities,
  checks: {
    healthChecks: readinessChecks.healthChecks,
    routeChecks: readinessChecks.routeChecks,
    customerProbes: readinessChecks.customers.probes,
    customerSeedResults: readinessChecks.customers.seedResults,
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
        certification: 'sprint29-table-ordering',
        lane: readiness.lane,
        phase: lanePhase.id,
        phaseTitle: lanePhase.title,
        specs: [],
        exitCode: 0,
        success: true,
        signal: null,
        artifactPath: 'tmp-sprint29-table-ordering-certification.json',
        evidence: [
          'tmp-sprint29-table-ordering-lane-readiness.json',
          'tmp-sprint29-table-ordering-certification.json',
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
      CAUPPO_PLAYWRIGHT_SPRINT29_TABLE_ORDERING_CERTIFICATION: 'true',
      CAUPPO_PLAYWRIGHT_SPRINT29_TABLE_ORDERING_PHASE: lanePhase.id,
      CAUPPO_PLAYWRIGHT_SPRINT29_TABLE_ORDERING_READINESS_FILE: readinessArtifactPath,
      CAUPPO_PLAYWRIGHT_SPRINT29_FIXED_REGISTRATION_ALLOWED: 'false',
      CAUPPO_PLAYWRIGHT_SPRINT29_EXPECTED_LANDING: '/scanner',
      CAUPPO_PLAYWRIGHT_SPRINT29_FORBID_ROLE_PICKER: 'true',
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
        CAUPPO_PLAYWRIGHT_SPRINT29_TABLE_ORDERING_CERTIFICATION: 'true',
        CAUPPO_PLAYWRIGHT_SPRINT29_TABLE_ORDERING_PHASE: lanePhase.id,
        CAUPPO_PLAYWRIGHT_SPRINT29_TABLE_ORDERING_READINESS_FILE: readinessArtifactPath,
        CAUPPO_PLAYWRIGHT_SPRINT29_FIXED_REGISTRATION_ALLOWED: 'false',
        CAUPPO_PLAYWRIGHT_SPRINT29_EXPECTED_LANDING: '/scanner',
        CAUPPO_PLAYWRIGHT_SPRINT29_FORBID_ROLE_PICKER: 'true',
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
      certification: 'sprint29-table-ordering',
      lane: readiness.lane,
      phase: lanePhase.id,
      phaseTitle: lanePhase.title,
      specs,
      specResults,
      exitCode: result?.status ?? 1,
      success: result?.status === 0,
      signal: result?.signal ?? null,
      artifactPath: 'tmp-sprint29-table-ordering-certification.json',
      evidence: [
        'tmp-sprint29-table-ordering-lane-readiness.json',
        'tmp-sprint29-table-ordering-certification.json',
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
