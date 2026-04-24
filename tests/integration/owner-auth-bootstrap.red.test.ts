// @vitest-environment node

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, request } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type {
  AuthLoginSuccessResponse,
  AuthSelectRoleSuccessResponse,
  AuthUserSummary,
  RolePayload,
} from '../../contracts/rest/auth.contract'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const dockerComposeFile = resolve(repoRoot, 'docker-compose.yml')
const apiContractsFile = resolve(repoRoot, 'docs', 'api-contracts.md')
const composeEnvFile = resolve(repoRoot, 'envs', '.env.ci')
const developmentEnvFile = resolve(repoRoot, 'envs', '.env.development')
const hostTestEnvFile = resolve(repoRoot, 'envs', '.env.test')
const envReadmeFile = resolve(repoRoot, 'envs', 'README.md')
const makefilePath = resolve(repoRoot, 'Makefile')
const dockerExecutable = process.platform === 'win32' ? 'docker.exe' : 'docker'
const commandTimeoutMs = 120_000
const composeHookTimeoutMs = 300_000
const startupPollTimeoutMs = 90_000
const browserTimeoutMs = 20_000
const authStorageKey = 'cauppo_auth_v1'
const authStorageVersion = 2
const allowDestructiveComposeReset = process.env.CAUPPO_ALLOW_DESTRUCTIVE_COMPOSE_RESET === 'true'
const ownerEmail = process.env.OWNER_E2E_EMAIL ?? 'test@cauppo.com'
const ownerPassword = process.env.OWNER_E2E_PASSWORD ?? 'TestPass123!'

function requireComposeEnvValue(values: Record<string, string>, key: string) {
  const value = values[key]

  if (!value) {
    throw new Error(`Missing required compose env value ${key} in ${composeEnvFile}.`)
  }

  return value
}

function parseDotEnv(envFilePath: string) {
  const entries: Record<string, string> = {}

  for (const rawLine of fs.readFileSync(envFilePath, 'utf8').split(/\r?\n/)) {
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

    entries[key] = value
  }

  return entries
}

function getMakefileTargetBody(makefileText: string, targetName: string) {
  const lines = makefileText.split(/\r?\n/)
  const targetLine = `${targetName}:`
  const targetIndex = lines.findIndex(
    (line) => line === targetLine || line.startsWith(`${targetLine} `),
  )

  if (targetIndex === -1) {
    throw new Error(`Expected ${makefilePath} to define target ${targetName}.`)
  }

  const bodyLines: string[] = []

  for (let index = targetIndex + 1; index < lines.length; index += 1) {
    const line = lines[index]

    if (line.startsWith('\t')) {
      bodyLines.push(line.trim())
      continue
    }

    if (line.trim().length === 0 || line.trim().startsWith('#')) {
      continue
    }

    break
  }

  return bodyLines.join('\n')
}

function getComposeServiceBlock(composeText: string, serviceName: string) {
  const lines = composeText.split(/\r?\n/)
  const serviceHeader = `  ${serviceName}:`
  const startIndex = lines.findIndex((line) => line === serviceHeader)

  if (startIndex === -1) {
    throw new Error(`Expected ${dockerComposeFile} to define service ${serviceName}.`)
  }

  let endIndex = lines.length

  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index]

    if (/^ {2}[A-Za-z0-9][A-Za-z0-9-]*:\s*$/.test(line) || /^[A-Za-z]/.test(line)) {
      endIndex = index
      break
    }
  }

  return lines.slice(startIndex, endIndex)
}

function getComposeServiceDependencies(composeText: string, serviceName: string) {
  const block = getComposeServiceBlock(composeText, serviceName)
  const dependsOnIndex = block.findIndex((line) => line.trim() === 'depends_on:')

  if (dependsOnIndex === -1) {
    return {} as Record<string, string | null>
  }

  const dependencies: Record<string, string | null> = {}
  let currentDependency: string | null = null

  for (let index = dependsOnIndex + 1; index < block.length; index += 1) {
    const line = block[index]

    if (/^ {4}[A-Za-z0-9][A-Za-z0-9-]*:\s*$/.test(line) || /^[A-Za-z]/.test(line)) {
      break
    }

    const dependencyMatch = line.match(/^ {6}([A-Za-z0-9][A-Za-z0-9-]*):\s*$/)

    if (dependencyMatch) {
      currentDependency = dependencyMatch[1]
      dependencies[currentDependency] = null
      continue
    }

    const conditionMatch = line.match(/^ {8}condition:\s*(.+)\s*$/)

    if (conditionMatch && currentDependency) {
      dependencies[currentDependency] = conditionMatch[1].trim()
    }
  }

  return dependencies
}

function findDependencyPath(
  composeText: string,
  startService: string,
  targetService: string,
  visited = new Set<string>(),
): string[] | null {
  if (startService === targetService) {
    return [startService]
  }

  if (visited.has(startService)) {
    return null
  }

  const nextVisited = new Set(visited)

  nextVisited.add(startService)

  for (const dependencyName of Object.keys(
    getComposeServiceDependencies(composeText, startService),
  )) {
    const nestedPath = findDependencyPath(composeText, dependencyName, targetService, nextVisited)

    if (nestedPath) {
      return [startService, ...nestedPath]
    }
  }

  return null
}

const composeEnv = parseDotEnv(composeEnvFile)
const composeCommandEnv = {
  ...process.env,
  ...composeEnv,
}
const composeProjectName = requireComposeEnvValue(composeEnv, 'COMPOSE_PROJECT_NAME')
const baseComposeArgs = [
  'compose',
  '--project-name',
  composeProjectName,
  '--env-file',
  composeEnvFile,
]
const composeAuthBaseUrl = requireComposeEnvValue(composeEnv, 'FRONTEND_VITE_AUTH_BASE_URL')
const composePublicAppUrl = requireComposeEnvValue(composeEnv, 'FRONTEND_VITE_PUBLIC_APP_URL')
const composeUserServiceHealthUrl = `http://127.0.0.1:${requireComposeEnvValue(composeEnv, 'CAUPPO_HOST_PORT_USER_SERVICE')}/health`
const composeTraefikPingUrl = `http://127.0.0.1:${requireComposeEnvValue(composeEnv, 'CAUPPO_HOST_PORT_TRAEFIK_DASHBOARD')}/ping`

type StoredAuthSession = {
  version: typeof authStorageVersion
  refreshToken: string
  roles: RolePayload[]
  user: AuthUserSummary | null
}

function formatFailure(command: string[], result: ReturnType<typeof spawnSync>) {
  const stdout = result.stdout?.toString().trim()
  const stderr = result.stderr?.toString().trim()
  const fragments = [
    `Command failed: ${[dockerExecutable, ...command].join(' ')}`,
    `Exit code: ${result.status ?? 'null'}`,
  ]

  if (stdout) {
    fragments.push(`stdout:\n${stdout}`)
  }

  if (stderr) {
    fragments.push(`stderr:\n${stderr}`)
  }

  if (result.error) {
    fragments.push(`error: ${result.error.message}`)
  }

  return fragments.join('\n\n')
}

function runDocker(command: string[], options?: { allowFailure?: boolean }) {
  const result = spawnSync(dockerExecutable, command, {
    cwd: repoRoot,
    encoding: 'utf8',
    env: composeCommandEnv,
    timeout: commandTimeoutMs,
  })

  if (!options?.allowFailure && result.status !== 0) {
    throw new Error(formatFailure(command, result))
  }

  return result
}

function runCompose(command: string[], options?: { allowFailure?: boolean }) {
  return runDocker([...baseComposeArgs, ...command], options)
}

async function waitForHttpOk(url: string) {
  const deadline = Date.now() + startupPollTimeoutMs

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(5_000),
      })

      if (response.ok) {
        return
      }
    } catch {
      // Keep polling until the approved compose-backed stack is ready.
    }

    await new Promise((resolvePoll) => setTimeout(resolvePoll, 2_000))
  }

  throw new Error(`Timed out waiting for ${url} to become ready in the compose-backed test stack.`)
}

async function isHttpOk(url: string) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5_000),
    })

    return response.ok
  } catch {
    return false
  }
}

async function waitForPostgresReady() {
  const deadline = Date.now() + startupPollTimeoutMs

  while (Date.now() < deadline) {
    const result = runCompose(
      ['exec', '-T', 'postgres', 'pg_isready', '-U', 'postgres', '-d', 'postgres'],
      { allowFailure: true },
    )

    if (result.status === 0) {
      return
    }

    await new Promise((resolvePoll) => setTimeout(resolvePoll, 2_000))
  }

  throw new Error(
    'Timed out waiting for postgres to become ready in the compose-backed test stack.',
  )
}

async function waitForZitadelReady() {
  const deadline = Date.now() + startupPollTimeoutMs

  while (Date.now() < deadline) {
    const result = runCompose(['exec', '-T', 'zitadel', '/app/zitadel', 'ready'], {
      allowFailure: true,
    })

    if (result.status === 0) {
      return
    }

    await new Promise((resolvePoll) => setTimeout(resolvePoll, 2_000))
  }

  throw new Error('Timed out waiting for Zitadel to become ready in the compose-backed test stack.')
}

function buildStoredAuthSession({
  refreshToken,
  roles,
  user,
}: {
  refreshToken: string
  roles: RolePayload[]
  user: AuthUserSummary
}): StoredAuthSession {
  return {
    version: authStorageVersion,
    refreshToken,
    roles,
    user,
  }
}

function prioritizeSelectedRole(
  selectedRole: RolePayload,
  roles: readonly RolePayload[],
): RolePayload[] {
  return [selectedRole, ...roles.filter((role) => role.roleId !== selectedRole.roleId)]
}

async function ensureComposeOwnerStackReady() {
  if (allowDestructiveComposeReset) {
    runCompose(['down', '-v'], { allowFailure: true })
  }

  runDocker([
    ...baseComposeArgs,
    '--profile',
    'test-guard',
    'run',
    '--rm',
    '--no-deps',
    'test-env-guard',
  ])

  const stackAlreadyReady = await Promise.all([
    isHttpOk(new URL('/ui/v2/login/healthy', composeAuthBaseUrl).toString()),
    isHttpOk(composeUserServiceHealthUrl),
    isHttpOk(new URL('/health', composePublicAppUrl).toString()),
  ])

  if (stackAlreadyReady.every(Boolean)) {
    return
  }

  runCompose(['up', '-d', 'postgres', 'redis', 'rabbitmq', 'minio', 'mailpit', 'traefik'])

  await waitForPostgresReady()
  await waitForHttpOk(composeTraefikPingUrl)

  runCompose(['up', '-d', 'zitadel'], { allowFailure: true })
  await waitForZitadelReady()

  runCompose(['up', '-d', 'zitadel-login', 'user-service', 'frontend'])

  await waitForHttpOk(new URL('/ui/v2/login/healthy', composeAuthBaseUrl).toString())
  await waitForHttpOk(composeUserServiceHealthUrl)
  await waitForHttpOk(new URL('/health', composePublicAppUrl).toString())
}

describe('repo-root startup dependency reset', () => {
  it(
    'keeps normal development and compose-test startup decoupled from bootstrap jobs while failing closed on complement-token readiness',
    () => {
      const composeText = fs.readFileSync(dockerComposeFile, 'utf8')
      const makefileText = fs.readFileSync(makefilePath, 'utf8')
      const userServiceDependencies = getComposeServiceDependencies(composeText, 'user-service')
      const startupTargets = [
        {
          envFile: developmentEnvFile,
          makeTarget: 'up',
          rootService: 'frontend',
        },
        {
          envFile: composeEnvFile,
          makeTarget: 'test-compose-up',
          rootService: 'frontend',
        },
      ]
      const disallowedServices = [
        'zitadel-management-client-bootstrap',
        'test-owner-zitadel-bootstrap',
        'user-service-owner-seed',
      ]
      const driftMessages: string[] = []

      for (const startupTarget of startupTargets) {
        const targetBody = getMakefileTargetBody(makefileText, startupTarget.makeTarget)

        if (!targetBody.includes('up -d')) {
          driftMessages.push(
            `${startupTarget.makeTarget} no longer resolves through the shared compose up graph, so this regression can no longer prove startup behavior for ${startupTarget.envFile}. Observed body: ${targetBody || '<empty>'}`,
          )
        }

        for (const disallowedService of disallowedServices) {
          const dependencyPath = findDependencyPath(
            composeText,
            startupTarget.rootService,
            disallowedService,
          )

          if (dependencyPath) {
            driftMessages.push(
              `${startupTarget.makeTarget} for ${startupTarget.envFile} still waits on ${disallowedService} via ${dependencyPath.join(' -> ')}. Normal startup must not be blocked on bootstrap-chain completion or user-service-owner-seed.`,
            )
          }
        }
      }

      if (userServiceDependencies['zitadel-complement-token-target'] !== 'service_healthy') {
        driftMessages.push(
          `user-service does not declare a direct fail-closed runtime dependency on zitadel-complement-token-target. Observed condition: ${userServiceDependencies['zitadel-complement-token-target'] ?? '<missing>'}. Missing complement-token readiness is still hidden behind bootstrap completion instead of surfacing as a runtime readiness failure.`,
        )
      }

      expect(
        driftMessages,
        [
          'Expected repo-root startup to be decoupled from bootstrap jobs for both development and compose-test, while preserving a direct runtime readiness gate on zitadel-complement-token-target.',
          'Current startup drift:',
          ...driftMessages,
        ].join('\n'),
      ).toEqual([])
    },
    commandTimeoutMs,
  )

  it(
    'keeps manual per-environment auth inputs as the normal-startup authority without blurring the public /v1/auth baseline',
    () => {
      const composeText = fs.readFileSync(dockerComposeFile, 'utf8')
      const apiContractsText = fs.readFileSync(apiContractsFile, 'utf8')
      const envReadmeText = fs.readFileSync(envReadmeFile, 'utf8')
      const developmentEnv = parseDotEnv(developmentEnvFile)
      const hostTestEnv = parseDotEnv(hostTestEnvFile)
      const composeRuntimeEnv = parseDotEnv(composeEnvFile)
      const driftMessages: string[] = []
      const manualRuntimeEnvTargets = [
        {
          envFile: developmentEnvFile,
          values: developmentEnv,
        },
        {
          envFile: composeEnvFile,
          values: composeRuntimeEnv,
        },
      ]
      const requiredManualAuthKeys = [
        'FRONTEND_VITE_AUTH_BASE_URL',
        'FRONTEND_VITE_ZITADEL_CLIENT_ID',
        'FRONTEND_VITE_ZITADEL_PROJECT_ID',
        'FRONTEND_VITE_ZITADEL_AUDIENCE',
        'FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE',
        'USER_SERVICE_ZITADEL_ISSUER',
        'USER_SERVICE_ZITADEL_ISSUER_URL',
        'USER_SERVICE_ZITADEL_JWKS_URL',
        'USER_SERVICE_ZITADEL_API_URL',
        'USER_SERVICE_ZITADEL_AUDIENCE',
        'USER_SERVICE_JWT_AUDIENCE',
        'USER_SERVICE_ZITADEL_OIDC_CLIENT_ID',
      ]

      if (!envReadmeText.includes('manifest files are not the normal-startup authority')) {
        driftMessages.push(
          `${envReadmeFile} no longer preserves the documented rule that auth manifests are reserved for explicit test, recovery, or tooling flows instead of normal startup authority.`,
        )
      }

      for (const contractSnippet of [
        '**Base URL:** `/v1/auth`',
        '#### POST /v1/auth/login',
        '#### POST /v1/auth/select-role',
        '#### POST /v1/auth/refresh',
        '#### POST /v1/auth/logout',
      ]) {
        if (!apiContractsText.includes(contractSnippet)) {
          driftMessages.push(
            `${apiContractsFile} no longer exposes the canonical public auth baseline snippet ${contractSnippet}.`,
          )
        }
      }

      for (const { envFile, values } of manualRuntimeEnvTargets) {
        for (const key of requiredManualAuthKeys) {
          if (!values[key]) {
            driftMessages.push(
              `${envFile} still omits ${key}, so normal startup cannot rely on committed environment-scoped auth inputs alone. This keeps bootstrap-script-produced manifest state in the authority path.`,
            )
          }
        }
      }

      if (hostTestEnv.CAUPPO_ENV_PROVENANCE !== 'test-host') {
        driftMessages.push(
          `${hostTestEnvFile} must remain pinned to CAUPPO_ENV_PROVENANCE=test-host so host-run fixtures stay explicitly separate from normal startup runtime wiring. Observed: ${hostTestEnv.CAUPPO_ENV_PROVENANCE ?? '<missing>'}.`,
        )
      }

      if (
        hostTestEnv.CAUPPO_AUTH_MANIFEST_FILE !== 'envs/auth-manifests/test-host.auth-manifest.env'
      ) {
        driftMessages.push(
          `${hostTestEnvFile} must keep the approved explicit host-test fixture manifest pointer. Observed: ${hostTestEnv.CAUPPO_AUTH_MANIFEST_FILE ?? '<missing>'}.`,
        )
      }

      const frontendBlock = getComposeServiceBlock(composeText, 'frontend').join('\n')

      if (!frontendBlock.includes('VITE_API_BASE_URL=${FRONTEND_VITE_API_BASE_URL}')) {
        driftMessages.push(
          'frontend no longer builds against the committed FRONTEND_VITE_API_BASE_URL input, which blurs the public /v1/auth API boundary behind untracked runtime indirection.',
        )
      }

      if (!frontendBlock.includes('VITE_AUTH_BASE_URL=${FRONTEND_VITE_AUTH_BASE_URL}')) {
        driftMessages.push(
          'frontend no longer builds against the committed FRONTEND_VITE_AUTH_BASE_URL input, which breaks the documented split between Zitadel browser auth and the public /v1/auth API surface.',
        )
      }

      if (frontendBlock.includes('CAUPPO_AUTH_MANIFEST_FILE')) {
        driftMessages.push(
          'frontend should consume explicit environment-scoped auth values only during normal startup, but its compose service still references CAUPPO_AUTH_MANIFEST_FILE.',
        )
      }

      const userServiceBlock = getComposeServiceBlock(composeText, 'user-service').join('\n')

      if (!userServiceBlock.includes('PathPrefix(`/v1/auth`)')) {
        driftMessages.push(
          'user-service no longer advertises the canonical /v1/auth router prefix, so runtime wiring has drifted from docs/api-contracts.md Section 1.',
        )
      }

      if (userServiceBlock.includes('CAUPPO_AUTH_MANIFEST_FILE')) {
        driftMessages.push(
          'user-service normal startup still injects CAUPPO_AUTH_MANIFEST_FILE, so runtime auth input authority has not been narrowed to manual per-environment values.',
        )
      }

      if (userServiceBlock.includes('./envs/auth-manifests:/app/envs/auth-manifests:ro')) {
        driftMessages.push(
          'user-service normal startup still mounts envs/auth-manifests, so bootstrap-script-produced auth artifacts remain on the default runtime path.',
        )
      }

      for (const manifestRuntimeService of ['feedback-service', 'analytics-service']) {
        const serviceBlock = getComposeServiceBlock(composeText, manifestRuntimeService).join('\n')

        if (serviceBlock.includes('CAUPPO_AUTH_MANIFEST_FILE')) {
          driftMessages.push(
            `${manifestRuntimeService} still receives CAUPPO_AUTH_MANIFEST_FILE during normal startup instead of relying on explicit environment-scoped auth inputs.`,
          )
        }

        if (serviceBlock.includes('if [ -f "$$CAUPPO_AUTH_MANIFEST_FILE" ]; then')) {
          driftMessages.push(
            `${manifestRuntimeService} still shell-sources CAUPPO_AUTH_MANIFEST_FILE during normal startup, so runtime auth verification can drift independently of the committed env files and the public /v1/auth baseline.`,
          )
        }
      }

      expect(
        driftMessages,
        [
          'Expected repo-root runtime auth wiring to keep manual per-environment values as the only normal-startup authority while preserving the public /v1/auth contract from docs/api-contracts.md Section 1.',
          'Current startup drift:',
          ...driftMessages,
        ].join('\n'),
      ).toEqual([])
    },
    commandTimeoutMs,
  )
})

describe('compose-backed TEST owner auth bootstrap', () => {
  beforeAll(async () => {
    await ensureComposeOwnerStackReady()
  }, composeHookTimeoutMs)

  afterAll(() => {
    if (allowDestructiveComposeReset) {
      runCompose(['down', '-v'], { allowFailure: true })
    }
  }, composeHookTimeoutMs)

  it(
    'proves the canonical owner auth flow stays red until TEST bootstrap provisions both the Zitadel identity and the user-service OWNER projection with organization-scoped role context',
    async () => {
      process.env.CAUPPO_PLAYWRIGHT_ENV_SOURCE = 'compose'
      const { playwrightHarnessEnv } = await import('../../e2e/test-env.js')

      const authContext = await request.newContext({
        baseURL: playwrightHarnessEnv.baseURL,
        extraHTTPHeaders: {
          Accept: 'application/json',
        },
        storageState: undefined,
      })

      const unauthorizedResponses: string[] = []
      const forbiddenResponses: string[] = []

      try {
        const loginResponse = await authContext.post('/api/v1/auth/login', {
          data: {
            email: ownerEmail,
            password: ownerPassword,
          },
        })
        const loginStatus = loginResponse.status()
        const loginBodyText = await loginResponse.text()

        expect(
          loginStatus,
          [
            'Compose-backed TEST bootstrap did not provision the canonical owner browser fixture required for real-stack owner auth bootstrap.',
            `Expected POST /api/v1/auth/login to return 200 for ${ownerEmail} so OWNER role selection can begin.`,
            `Observed status: ${loginStatus}`,
            `Observed body: ${loginBodyText}`,
            'This remains red until TEST bootstrap seeds both the Zitadel identity and the matching user-service OWNER projection with organization-scoped role context.',
          ].join('\n'),
        ).toBe(200)

        const loginBody = JSON.parse(loginBodyText) as AuthLoginSuccessResponse
        const ownerRole = loginBody.roles.find((role) => role.role === 'OWNER')

        expect(
          ownerRole,
          [
            `Expected ${ownerEmail} to expose an OWNER role during real-stack login.`,
            `Observed roles: ${JSON.stringify(loginBody.roles)}`,
            'This means the TEST bootstrap still has not created the matching user-service OWNER projection.',
          ].join('\n'),
        ).toBeTruthy()
        expect(
          ownerRole?.contextId,
          'Expected the seeded OWNER role to carry an organization-scoped contextId instead of a null context.',
        ).toBeTruthy()
        expect(
          ownerRole?.contextName,
          'Expected the seeded OWNER role to carry an organization-scoped contextName for owner session bootstrap.',
        ).toBeTruthy()

        let storedSession: StoredAuthSession

        if (loginBody.requiresRoleSelection) {
          if (!ownerRole) {
            throw new Error(
              'Expected the seeded OWNER role to exist before selecting the owner role.',
            )
          }

          const selectRoleResponse = await authContext.post('/api/v1/auth/select-role', {
            data: {
              roleId: ownerRole.roleId,
            },
            headers: {
              Authorization: `Bearer ${loginBody.tempToken}`,
            },
          })
          const selectRoleStatus = selectRoleResponse.status()
          const selectRoleBodyText = await selectRoleResponse.text()

          expect(
            selectRoleStatus,
            [
              `Expected POST /api/v1/auth/select-role to return 200 for OWNER role ${ownerRole.roleId}.`,
              `Observed status: ${selectRoleStatus}`,
              `Observed body: ${selectRoleBodyText}`,
              'This means the canonical owner identity exists without a usable OWNER selection path or scoped local projection.',
            ].join('\n'),
          ).toBe(200)

          const selectRoleBody = JSON.parse(selectRoleBodyText) as AuthSelectRoleSuccessResponse

          expect(selectRoleBody.selectedRole.role).toBe('OWNER')
          expect(
            selectRoleBody.selectedRole.contextId,
            'Expected OWNER role selection to return a non-null organization contextId.',
          ).toBeTruthy()
          expect(
            selectRoleBody.selectedRole.contextName,
            'Expected OWNER role selection to return a non-null organization contextName.',
          ).toBeTruthy()

          storedSession = buildStoredAuthSession({
            refreshToken: selectRoleBody.refreshToken,
            roles: prioritizeSelectedRole(selectRoleBody.selectedRole, loginBody.roles),
            user: loginBody.user,
          })
        } else {
          expect(
            loginBody.selectedRole.role,
            'Expected the authenticated owner bootstrap session to resolve directly to OWNER when role selection is skipped.',
          ).toBe('OWNER')
          expect(
            loginBody.selectedRole.contextId,
            'Expected the authenticated owner bootstrap session to carry a non-null organization contextId.',
          ).toBeTruthy()
          expect(
            loginBody.selectedRole.contextName,
            'Expected the authenticated owner bootstrap session to carry a non-null organization contextName.',
          ).toBeTruthy()

          storedSession = buildStoredAuthSession({
            refreshToken: loginBody.refreshToken,
            roles: prioritizeSelectedRole(loginBody.selectedRole, loginBody.roles),
            user: loginBody.user,
          })
        }

        const browser = await chromium.launch()

        try {
          const origin = new URL(playwrightHarnessEnv.baseURL).origin
          const context = await browser.newContext({
            baseURL: playwrightHarnessEnv.baseURL,
            storageState: {
              cookies: [],
              origins: [
                {
                  origin,
                  localStorage: [
                    {
                      name: authStorageKey,
                      value: JSON.stringify(storedSession),
                    },
                  ],
                },
              ],
            },
          })

          try {
            const page = await context.newPage()

            page.on('response', (response) => {
              if (response.status() === 401) {
                unauthorizedResponses.push(`${response.request().method()} ${response.url()}`)
              }

              if (response.status() === 403) {
                forbiddenResponses.push(`${response.request().method()} ${response.url()}`)
              }
            })

            const refreshResponsePromise = page.waitForResponse(
              (response) =>
                response.request().method() === 'POST' &&
                new URL(response.url()).pathname === '/api/v1/auth/refresh',
              { timeout: browserTimeoutMs },
            )

            await page.goto('/owner/restaurants')

            const refreshResponse = await refreshResponsePromise
            const refreshStatus = refreshResponse.status()
            const refreshBodyText = await refreshResponse.text()

            expect(
              refreshStatus,
              [
                'Post-select-role owner session bootstrap did not refresh into a usable real-stack OWNER bearer.',
                'Expected POST /api/v1/auth/refresh to return 200 after storing the selected OWNER role session.',
                `Observed status: ${refreshStatus}`,
                `Observed body: ${refreshBodyText}`,
                'This proves TEST bootstrap still lacks either the seeded Zitadel identity or the matching user-service OWNER projection/context required by the frontend owner harness.',
              ].join('\n'),
            ).toBe(200)

            await page.getByRole('navigation', { name: 'Owner navigation' }).waitFor({
              state: 'visible',
              timeout: browserTimeoutMs,
            })
            await page.getByRole('heading', { name: 'Restaurants', exact: true }).waitFor({
              state: 'visible',
              timeout: browserTimeoutMs,
            })

            expect(new URL(page.url()).pathname).toBe('/owner/restaurants')
            expect(
              unauthorizedResponses,
              `Unexpected unauthorized responses during owner auth bootstrap: ${unauthorizedResponses.join(' | ')}`,
            ).toEqual([])
            expect(
              forbiddenResponses,
              `Unexpected forbidden responses during owner auth bootstrap: ${forbiddenResponses.join(' | ')}`,
            ).toEqual([])
          } finally {
            await context.close()
          }
        } finally {
          await browser.close()
        }
      } finally {
        await authContext.dispose()
      }
    },
    commandTimeoutMs,
  )
})
