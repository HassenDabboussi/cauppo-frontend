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
  resolveSprint30WaiterIndividualProof,
  resolveSprint30WaiterPhase,
  sprint30WaiterIndividualSpecOrder,
  sprint30WaiterSupportedPhases,
} from './sprint30-waiter-certification-plan.js'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const approvedEnvFilePath = resolve(workspaceRoot, 'envs/.env.test')
const composeSequencingProofFile = resolve(workspaceRoot, 'tmp-compose-e2e-sequencing-proof.json')
const readinessArtifactPath = resolve(workspaceRoot, 'tmp-sprint30-waiter-lane-readiness.json')
const certificationArtifactPath = resolve(workspaceRoot, 'tmp-sprint30-waiter-certification.json')
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])
const staleCodePreflightScript = resolve(
  workspaceRoot,
  'scripts',
  'sprint30-stale-code-preflight.sh',
)
const fixedStaffArtifacts = [
  {
    emailKey: 'managerEmail',
    metadataPath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint23-accepted-manager-metadata.json'),
    required: true,
    role: 'manager',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint23-accepted-manager-storage.json'),
  },
  {
    emailKey: 'waiterEmail',
    metadataPath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint24-accepted-waiter-metadata.json'),
    required: false,
    role: 'waiter',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint24-accepted-waiter-storage.json'),
  },
  {
    emailKey: 'chefEmail',
    metadataPath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint25-accepted-chef-metadata.json'),
    required: true,
    role: 'chef',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint25-accepted-chef-storage.json'),
  },
  {
    emailKey: 'cashierEmail',
    metadataPath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint26-accepted-cashier-metadata.json'),
    required: true,
    role: 'cashier',
    storagePath: resolve(workspaceRoot, 'frontend/e2e/.auth/sprint26-accepted-cashier-storage.json'),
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

const main = async () => {
  const approvedHostEnv = parseDotEnv(approvedEnvFilePath)
  const dockerEnv = resolveDockerEnv()
  const phase = resolveSprint30WaiterPhase(phaseArgument)
  const individualProof = resolveSprint30WaiterIndividualProof(phaseArgument)

  if (!phase && phaseArgument !== 'individual' && !individualProof) {
    throw new Error(
      `Unsupported Sprint 30 waiter certification phase ${JSON.stringify(phaseArgument)}. Supported phases: ${sprint30WaiterSupportedPhases.join(', ')}.`,
    )
  }

  const specs =
    phaseArgument === 'individual'
      ? sprint30WaiterIndividualSpecOrder
      : individualProof
        ? individualProof.specs
        : phase.specs
  const missingSpecs = specs.filter(
    (specPath) => !existsSync(resolve(workspaceRoot, 'frontend', specPath)),
  )

  if (missingSpecs.length > 0) {
    throw new Error(
      [
        'Sprint 30 waiter certification is fail-closed until all named specs exist.',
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
      if (artifact.required) {
        blockers.push(`Missing fixed ${artifact.role} auth artifact. Ensure the fixture exists before Sprint 30 certification.`)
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

const runStaleCodePreflight = () => {
  if (!existsSync(staleCodePreflightScript)) {
    return {
      ok: false,
      error: `Stale-code preflight script not found at ${staleCodePreflightScript}.`,
    }
  }

  const result = spawnSync('bash', [staleCodePreflightScript], {
    cwd: workspaceRoot,
    env: dockerEnv,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  })

  if (result.status !== 0) {
    return {
      ok: false,
      error:
        result.stderr?.trim() ||
        result.stdout?.trim() ||
        'Stale-code preflight failed with unknown error.',
    }
  }

  return {
    ok: true,
    output: result.stdout?.trim() || '',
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
  ])

  for (const check of healthChecks) {
    if (!check.ok) {
      blockers.push(
        `Health probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  const routeChecks = await Promise.all([
    probeHttp({ url: 'http://app.cauppo.localhost/waiter/scan' }),
    probeHttp({ url: 'http://app.cauppo.localhost/waiter/profile' }),
    probeHttp({ url: 'http://app.cauppo.localhost/login' }),
  ])

  for (const check of routeChecks) {
    if (!check.ok) {
      blockers.push(
        `Browser-entry probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  const staff = validateFixedStaffArtifacts()
  const staleCode = runStaleCodePreflight()

  blockers.push(...staff.blockers)

  if (!staleCode.ok) {
    blockers.push(`Stale-code preflight: ${staleCode.error}`)
  }

  return {
    blockers,
    healthChecks,
    routeChecks,
    staff,
    staleCode,
    stageResults: {
      browserEntry: routeChecks.every((check) => check.ok),
      fixedStaffArtifacts: staff.blockers.length === 0,
      stackHealth: healthChecks.every((check) => check.ok),
      staleCodePreflight: staleCode.ok,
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
  command: `node ./e2e/run-sprint30-waiter-certification.mjs ${executionMode} ${lanePhase.id}`,
  executionMode,
  lane: 'sprint-30-waiter-certification',
  phase: lanePhase.id,
  phaseTitle: lanePhase.title,
  specs,
  authEntryExpectation: {
    loginMethod: 'real staff email/password',
    rolePickerAllowed: true,
    requiredRoles: ['waiter', 'manager', 'chef', 'cashier'],
  },
  fixedIdentityPolicy: {
    staffRegistrationAllowedDuringCertification: false,
    staffRoles: ['manager', 'waiter', 'chef', 'cashier'],
  },
  staffIdentities: readinessChecks.staff.identities,
  checks: {
    healthChecks: readinessChecks.healthChecks,
    routeChecks: readinessChecks.routeChecks,
  },
  stageResults: readinessChecks.stageResults,
  blockers: readinessChecks.blockers,
  }

  writeFileSync(readinessArtifactPath, `${JSON.stringify(readiness, null, 2)}\n`, 'utf8')

  if (readinessChecks.blockers.length > 0) {
    throw new Error(readinessChecks.blockers.join('\n'))
  }

  if (lanePhase.id === 'phase-a' || lanePhase.id === 'phase-b') {
    writeFileSync(
    certificationArtifactPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        command: readiness.command,
        executionMode,
        certification: 'sprint30-waiter',
        lane: readiness.lane,
        phase: lanePhase.id,
        phaseTitle: lanePhase.title,
        specs: [],
        exitCode: 0,
        success: true,
        signal: null,
        artifactPath: 'tmp-sprint30-waiter-certification.json',
        evidence: [
          'tmp-sprint30-waiter-lane-readiness.json',
          'tmp-sprint30-waiter-certification.json',
        ],
        authEntryExpectation: readiness.authEntryExpectation,
        fixedIdentityPolicy: readiness.fixedIdentityPolicy,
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
        CAUPPO_PLAYWRIGHT_SPRINT30_WAITER_CERTIFICATION: 'true',
        CAUPPO_PLAYWRIGHT_SPRINT30_WAITER_PHASE: lanePhase.id,
        CAUPPO_PLAYWRIGHT_SPRINT30_WAITER_READINESS_FILE: readinessArtifactPath,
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
        cwd: resolve(workspaceRoot, 'frontend'),
        env: {
          ...dockerEnv,
          ...approvedHostEnv,
          CAUPPO_PLAYWRIGHT_SPRINT30_WAITER_CERTIFICATION: 'true',
          CAUPPO_PLAYWRIGHT_SPRINT30_WAITER_PHASE: lanePhase.id,
          CAUPPO_PLAYWRIGHT_SPRINT30_WAITER_READINESS_FILE: readinessArtifactPath,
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
      certification: 'sprint30-waiter',
      lane: readiness.lane,
      phase: lanePhase.id,
      phaseTitle: lanePhase.title,
      specs,
      specResults,
      exitCode: result?.status ?? 1,
      success: result?.status === 0,
      signal: result?.signal ?? null,
      artifactPath: 'tmp-sprint30-waiter-certification.json',
      evidence: [
        'tmp-sprint30-waiter-lane-readiness.json',
        'tmp-sprint30-waiter-certification.json',
        'frontend/test-results/',
      ],
      authEntryExpectation: readiness.authEntryExpectation,
      fixedIdentityPolicy: readiness.fixedIdentityPolicy,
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
