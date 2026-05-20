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
  resolveSprint32PreferredAcceptedManagerFixture,
  resolveSprint32OwnerFixture,
  resolveSprint32ReusableCustomerCandidates,
  sprint32AlignedAcceptedManagerMetadataPath,
  sprint32FixedStaffArtifacts,
} from './sprint32-all-issues-fixtures.js'
import {
  resolveSprint32AllIssuesIndividualProof,
  resolveSprint32AllIssuesPhase,
  sprint32AllIssuesIndividualSpecOrder,
  sprint32AllIssuesSupportedPhases,
} from './sprint32-all-issues-certification-plan.js'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const approvedEnvFilePath = resolve(workspaceRoot, 'envs/.env.test')
const composeSequencingProofFile = resolve(workspaceRoot, 'tmp-compose-e2e-sequencing-proof.json')
const readinessArtifactPath = resolve(workspaceRoot, 'tmp-sprint32-all-issues-lane-readiness.json')
const certificationArtifactPath = resolve(workspaceRoot, 'tmp-sprint32-all-issues-certification.json')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])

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
const phase = resolveSprint32AllIssuesPhase(phaseArgument)
const individualProof = resolveSprint32AllIssuesIndividualProof(phaseArgument)

if (!phase && phaseArgument !== 'individual' && !individualProof) {
  throw new Error(
    `Unsupported Sprint 32 all-issues certification phase ${JSON.stringify(phaseArgument)}. Supported phases: ${sprint32AllIssuesSupportedPhases.join(', ')}.`,
  )
}

const specs =
  phaseArgument === 'individual'
    ? sprint32AllIssuesIndividualSpecOrder
    : individualProof
      ? individualProof.specs
      : phase.specs
const missingSpecs = specs.filter(
  (specPath) => !existsSync(resolve(workspaceRoot, 'frontend', specPath)),
)

if (missingSpecs.length > 0) {
  throw new Error(
    [
      'Sprint 32 all-issues certification is fail-closed until all named specs exist.',
      ...missingSpecs.map((specPath) => `- Missing spec: ${specPath}`),
    ].join('\n'),
  )
}

const validateOwnerFixture = () => {
  const owner = resolveSprint32OwnerFixture()
  const blockers = []

  if (!owner.email || !owner.password) {
    blockers.push('Owner suite identity is incomplete in envs/.env.test or test-owner-bootstrap.json.')
  }

  if (!owner.organizationId || !owner.restaurantId) {
    blockers.push('Owner suite identity must include organizationId and restaurantId for Sprint 32 proof scoping.')
  }

  return {
    blockers,
    owner: {
      email: owner.email,
      organizationId: owner.organizationId,
      organizationName: owner.organizationName,
      restaurantId: owner.restaurantId,
      restaurantName: owner.restaurantName,
      source: owner.recordPath,
    },
  }
}

const validateFixedStaffArtifacts = () => {
  const blockers = []
  const identities = []
  const restaurantIds = new Set()

  for (const artifact of sprint32FixedStaffArtifacts) {
    if (!existsSync(artifact.metadataPath) || !existsSync(artifact.storagePath)) {
      if (artifact.required) {
        blockers.push(
          `Missing fixed ${artifact.role} auth artifact. Expected ${artifact.metadataPath} and ${artifact.storagePath}.`,
        )
      }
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

      if (typeof restaurantId === 'string' && restaurantId.length > 0) {
        restaurantIds.add(restaurantId)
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

  if (!resolveSprint32PreferredAcceptedManagerFixture()?.metadata?.managerEmail) {
    blockers.push(
      `Accepted manager metadata is missing at ${sprint32AlignedAcceptedManagerMetadataPath}. Run the owner-to-manager invite proof first if this is a fresh lane.`,
    )
  }

  return {
    blockers,
    identities,
    restaurantIds: [...restaurantIds],
  }
}

const validateFixedCustomerCredentials = async () => {
  const blockers = []
  const candidates = resolveSprint32ReusableCustomerCandidates(approvedHostEnv)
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
        email: identity.email,
        name: identity.name,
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
        blocker: `${label} fixed customer ${identity.email} already exists but did not accept the recorded Sprint 32 password. Repair the fixed fixture instead of creating a divergent identity.`,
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
    } else if (candidate.name) {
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
      `Sprint 32 certification requires three reusable single-role CUSTOMER identities; found ${selectedCustomers.length}. Repair the fixed Sprint 29 customer fixtures or restore the env-backed customer identities.`,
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
    probes,
    seedResults,
  }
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
    probeHttp({ url: 'http://app.cauppo.localhost/manager/overview' }),
    probeHttp({ url: 'http://app.cauppo.localhost/owner/analytics' }),
    probeHttp({ url: 'http://app.cauppo.localhost/scanner' }),
  ])

  for (const check of routeChecks) {
    if (!check.ok) {
      blockers.push(
        `Browser-entry probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  const ownerFixture = validateOwnerFixture()
  const staff = validateFixedStaffArtifacts()
  const customers = await validateFixedCustomerCredentials()

  blockers.push(...ownerFixture.blockers, ...staff.blockers, ...customers.blockers)

  return {
    blockers,
    checks: {
      customerProbes: customers.probes,
      customerSeedResults: customers.seedResults,
      healthChecks,
      routeChecks,
    },
    customers,
    ownerFixture,
    staff,
    stageResults: {
      browserEntry: routeChecks.every((check) => check.ok),
      fixedCustomerLogin: customers.blockers.length === 0,
      fixedCustomerSeedAttempts: customers.seedResults.length,
      fixedStaffArtifacts: staff.blockers.length === 0,
      ownerFixtureReady: ownerFixture.blockers.length === 0,
      stackHealth: healthChecks.every((check) => check.ok),
    },
  }
}

const main = async () => {
  const readinessChecks = await collectReadiness()
  const lanePhase =
    phaseArgument === 'individual'
      ? { id: 'individual', title: 'Individual E2E proofs in required order' }
      : individualProof
        ? individualProof
        : phase
  const readiness = {
    generatedAt: new Date().toISOString(),
    command: `node ./e2e/run-sprint32-all-issues-certification.mjs ${executionMode} ${lanePhase.id}`,
    executionMode,
    lane: 'sprint-32-all-issues-certification',
    phase: lanePhase.id,
    phaseTitle: lanePhase.title,
    specs,
    authEntryExpectation: {
      customerLoginMethod: 'real customer email/password',
      managerLoginMethod: 'accepted manager role-picker handoff',
      ownerLoginMethod: 'real owner email/password',
      ownerRealtimeAllowed: false,
    },
    fixedIdentityPolicy: {
      customerRegistrationAllowedDuringCertification: false,
      managerRegistrationAllowedDuringCertification: false,
      ownerFixtureSource: resolveSprint32OwnerFixture().recordPath,
      requiredCustomerCount: 3,
      requiredManagerArtifact: sprint32AlignedAcceptedManagerMetadataPath,
    },
    checks: readinessChecks.checks,
    customerIdentities: readinessChecks.customers.customers,
    ownerIdentity: readinessChecks.ownerFixture.owner,
    staffIdentities: readinessChecks.staff.identities,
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
          certification: 'sprint32-all-issues',
          lane: readiness.lane,
          phase: lanePhase.id,
          phaseTitle: lanePhase.title,
          specs: [],
          exitCode: 0,
          success: true,
          signal: null,
          artifactPath: 'tmp-sprint32-all-issues-certification.json',
          evidence: [
            'tmp-sprint32-all-issues-lane-readiness.json',
            'tmp-sprint32-all-issues-certification.json',
          ],
          authEntryExpectation: readiness.authEntryExpectation,
          fixedIdentityPolicy: readiness.fixedIdentityPolicy,
          customerIdentities: readiness.customerIdentities,
          ownerIdentity: readiness.ownerIdentity,
          staffIdentities: readiness.staffIdentities,
          stageResults: readiness.stageResults,
        },
        null,
        2,
      )}\n`,
      'utf8',
    )

    return 0
  }

  const runSpec = (specPath) =>
    spawnSync(process.execPath, [delegatedRunnerPath, executionMode, specPath, ...extraArgs], {
      cwd: resolve(workspaceRoot, 'frontend'),
      env: {
        ...dockerEnv,
        ...approvedHostEnv,
        ...readinessChecks.customers.env,
        CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_CERTIFICATION: 'true',
        CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_PHASE: lanePhase.id,
        CAUPPO_PLAYWRIGHT_SPRINT32_MANAGER_ARTIFACT: 'aligned',
        CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_READINESS_FILE: readinessArtifactPath,
        CAUPPO_PLAYWRIGHT_SPRINT32_OWNER_REALTIME_FORBIDDEN: 'true',
      },
      stdio: 'inherit',
    })

  let result
  const specResults = []
  const shouldRunSequentially = lanePhase.id === 'individual' || lanePhase.id === 'phase-g'

  if (shouldRunSequentially) {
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
        cwd: resolve(workspaceRoot, 'frontend'),
        env: {
          ...dockerEnv,
          ...approvedHostEnv,
          ...readinessChecks.customers.env,
          CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_CERTIFICATION: 'true',
          CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_PHASE: lanePhase.id,
          CAUPPO_PLAYWRIGHT_SPRINT32_MANAGER_ARTIFACT: 'aligned',
          CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_READINESS_FILE: readinessArtifactPath,
          CAUPPO_PLAYWRIGHT_SPRINT32_OWNER_REALTIME_FORBIDDEN: 'true',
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
        certification: 'sprint32-all-issues',
        lane: readiness.lane,
        phase: lanePhase.id,
        phaseTitle: lanePhase.title,
        specs,
        specResults,
        exitCode: result?.status ?? 1,
        success: result?.status === 0,
        signal: result?.signal ?? null,
        artifactPath: 'tmp-sprint32-all-issues-certification.json',
        evidence: [
          'tmp-sprint32-all-issues-lane-readiness.json',
          'tmp-sprint32-all-issues-certification.json',
          'frontend/test-results/',
        ],
        authEntryExpectation: readiness.authEntryExpectation,
        fixedIdentityPolicy: readiness.fixedIdentityPolicy,
        customerIdentities: readiness.customerIdentities,
        ownerIdentity: readiness.ownerIdentity,
        staffIdentities: readiness.staffIdentities,
        stageResults: readiness.stageResults,
      },
      null,
      2,
    )}\n`,
    'utf8',
  )

  return result?.status ?? 1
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
