// @vitest-environment node

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { request } from '@playwright/test'
import { describe, expect, it } from 'vitest'

import type { AuthLoginSuccessResponse } from '../../contracts/rest/auth.contract'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const developmentEnvFile = resolve(repoRoot, 'envs', '.env.development')
const composeEnvFile = resolve(repoRoot, 'envs', '.env.ci')
const dockerExecutable = process.platform === 'win32' ? 'docker.exe' : 'docker'
const commandTimeoutMs = 300_000
const startupPollTimeoutMs = 90_000
const ownerEmail = process.env.OWNER_E2E_EMAIL ?? 'test@cauppo.com'
const ownerPassword = process.env.OWNER_E2E_PASSWORD ?? 'TestPass123!'

function readText(filePath: string) {
  return readFileSync(filePath, 'utf8')
}

function parseDotEnv(filePath: string) {
  const entries: Record<string, string> = {}

  for (const rawLine of readText(filePath).split(/\r?\n/)) {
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

function requireEnvValue(values: Record<string, string>, key: string, source: string) {
  const value = values[key]

  if (!value) {
    throw new Error(`Missing required env value ${key} in ${source}.`)
  }

  return value
}

const composeEnv = parseDotEnv(composeEnvFile)
const composeProjectName = requireEnvValue(composeEnv, 'COMPOSE_PROJECT_NAME', '.env.ci')
const composeCommandEnv = {
  ...process.env,
  ...composeEnv,
}
const baseComposeArgs = [
  'compose',
  '--project-name',
  composeProjectName,
  '--env-file',
  composeEnvFile,
]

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

function readProjectContainerRecords() {
  const result = runDocker(
    [
      'ps',
      '-a',
      '--filter',
      `label=com.docker.compose.project=${composeProjectName}`,
      '--format',
      'json',
    ],
    { allowFailure: true },
  )

  if (result.status !== 0) {
    return []
  }

  const output = result.stdout.trim()

  if (!output) {
    return []
  }

  try {
    const parsed = JSON.parse(output)

    return Array.isArray(parsed) ? parsed : [parsed]
  } catch {
    return output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  }
}

async function waitForComposeProjectRemoval() {
  const deadline = Date.now() + startupPollTimeoutMs

  while (Date.now() < deadline) {
    if (readProjectContainerRecords().length === 0) {
      return
    }

    await new Promise((resolvePoll) => setTimeout(resolvePoll, 2_000))
  }

  const lingeringContainers = readProjectContainerRecords()
    .map(
      (record) =>
        `${record.Names ?? record.Name ?? '<unknown>'}: ${record.Status ?? record.State ?? 'unknown'}`,
    )
    .join('; ')

  throw new Error(
    `Timed out waiting for ${composeProjectName} containers to finish being removed after docker compose down -v. Last status: ${lingeringContainers || 'project containers still exist.'}`,
  )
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
      // Keep polling until the compose-backed test stack is ready.
    }

    await new Promise((resolvePoll) => setTimeout(resolvePoll, 2_000))
  }

  throw new Error(`Timed out waiting for ${url} to become ready in the compose-backed test stack.`)
}

async function waitForHttpStatuses(url: string, expectedStatuses: number[]) {
  const deadline = Date.now() + startupPollTimeoutMs

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })

      if (expectedStatuses.includes(response.status)) {
        return
      }
    } catch {
      // Keep polling until the compose-backed API route is ready through Traefik.
    }

    await new Promise((resolvePoll) => setTimeout(resolvePoll, 2_000))
  }

  throw new Error(
    `Timed out waiting for ${url} to return one of: ${expectedStatuses.join(', ')} in the compose-backed test stack.`,
  )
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

function readRelevantComposeLogs() {
  return runCompose(
    [
      'logs',
      '--tail',
      '160',
      'zitadel-management-client-bootstrap',
      'test-owner-zitadel-bootstrap',
      'user-service-owner-seed',
      'user-service',
      'frontend',
      'zitadel',
    ],
    { allowFailure: true },
  ).stdout.trim()
}

function assertApprovedComposeTarget() {
  const developmentEnv = parseDotEnv(developmentEnvFile)
  const composeEnv = parseDotEnv(composeEnvFile)
  const manifestRelativePath = requireEnvValue(composeEnv, 'CAUPPO_AUTH_MANIFEST_FILE', '.env.ci')
  const manifestPath = resolve(repoRoot, manifestRelativePath)
  const manifestEnv = parseDotEnv(manifestPath)
  const failures: string[] = []

  if (composeEnv.CAUPPO_TEST_ENV_APPROVED !== 'true') {
    failures.push(
      '.env.ci must declare CAUPPO_TEST_ENV_APPROVED=true before destructive compose test teardown is allowed.',
    )
  }

  if (composeEnv.CAUPPO_ENV !== 'test' || composeEnv.NODE_ENV !== 'test') {
    failures.push(
      `.env.ci must stay on CAUPPO_ENV=test and NODE_ENV=test, received ${composeEnv.CAUPPO_ENV ?? '<missing>'}/${composeEnv.NODE_ENV ?? '<missing>'}.`,
    )
  }

  if (composeEnv.CAUPPO_ENV_PROVENANCE !== 'test-compose') {
    failures.push(
      `.env.ci must declare CAUPPO_ENV_PROVENANCE=test-compose, received ${composeEnv.CAUPPO_ENV_PROVENANCE ?? '<missing>'}.`,
    )
  }

  if (manifestRelativePath !== 'envs/auth-manifests/test-compose.auth-manifest.env') {
    failures.push(
      `.env.ci must target envs/auth-manifests/test-compose.auth-manifest.env, received ${manifestRelativePath}.`,
    )
  }

  if (!composeEnv.COMPOSE_PROJECT_NAME) {
    failures.push(
      '.env.ci must declare COMPOSE_PROJECT_NAME so destructive cleanup does not fall back to the repo root namespace.',
    )
  } else if (composeEnv.COMPOSE_PROJECT_NAME === developmentEnv.COMPOSE_PROJECT_NAME) {
    failures.push(
      `.env.ci COMPOSE_PROJECT_NAME=${composeEnv.COMPOSE_PROJECT_NAME} still collides with development.`,
    )
  }

  if (
    composeEnv.ZITADEL_DATABASE_POSTGRES_DATABASE ===
    developmentEnv.ZITADEL_DATABASE_POSTGRES_DATABASE
  ) {
    failures.push(
      `Zitadel database target is ambiguous: development and compose test both point at ${composeEnv.ZITADEL_DATABASE_POSTGRES_DATABASE}.`,
    )
  }

  if (
    composeEnv.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE ===
    developmentEnv.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE
  ) {
    failures.push(
      `Login-client PAT path is ambiguous: development and compose test both point at ${composeEnv.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE}.`,
    )
  }

  if (manifestEnv.CAUPPO_ENV !== 'test' || manifestEnv.CAUPPO_ENV_PROVENANCE !== 'test-compose') {
    failures.push(
      `Current test compose auth manifest is not test-scoped: ${manifestEnv.CAUPPO_ENV ?? '<missing>'}/${manifestEnv.CAUPPO_ENV_PROVENANCE ?? '<missing>'}.`,
    )
  }

  if (manifestEnv.FRONTEND_VITE_APP_ENV !== 'test') {
    failures.push(
      `Current test compose auth manifest must keep FRONTEND_VITE_APP_ENV=test, received ${manifestEnv.FRONTEND_VITE_APP_ENV ?? '<missing>'}.`,
    )
  }

  if (
    manifestEnv.FRONTEND_VITE_AUTH_BASE_URL !== composeEnv.FRONTEND_VITE_AUTH_BASE_URL ||
    manifestEnv.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE !==
      composeEnv.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE
  ) {
    failures.push(
      'The current test compose auth manifest no longer matches the active .env.ci auth base URL and PAT path, so teardown target selection is ambiguous.',
    )
  }

  if (failures.length > 0) {
    throw new Error(
      [
        'Compose-backed TEST auth teardown must fail closed when the target environment is ambiguous.',
        ...failures.map((failure, index) => `${index + 1}. ${failure}`),
      ].join('\n'),
    )
  }

  return composeEnv
}

describe('compose-backed TEST auth isolate-and-recreate gate', () => {
  it(
    'proves owner auth bootstrap survives a guarded TEST-only destructive recreate',
    async () => {
      const composeEnv = assertApprovedComposeTarget()
      const composeApiBaseUrl = requireEnvValue(composeEnv, 'FRONTEND_VITE_API_BASE_URL', '.env.ci')
      const composeUserServiceHealthUrl = `http://127.0.0.1:${requireEnvValue(composeEnv, 'CAUPPO_HOST_PORT_USER_SERVICE', '.env.ci')}/health`
      const composeTraefikPingUrl = `http://127.0.0.1:${requireEnvValue(composeEnv, 'CAUPPO_HOST_PORT_TRAEFIK_DASHBOARD', '.env.ci')}/ping`

      runDocker([
        ...baseComposeArgs,
        '--profile',
        'test-guard',
        'run',
        '--rm',
        '--no-deps',
        'test-env-guard',
      ])
      runCompose(['down', '-v', '--remove-orphans'], { allowFailure: true })
      await waitForComposeProjectRemoval()
      runDocker([
        ...baseComposeArgs,
        '--profile',
        'test-guard',
        'run',
        '--rm',
        '--no-deps',
        'test-env-guard',
      ])

      runCompose(['up', '-d', 'postgres', 'redis', 'rabbitmq', 'minio', 'mailpit', 'traefik'])
      await waitForPostgresReady()
      await waitForHttpOk(composeTraefikPingUrl)

      runCompose(['up', '-d', 'zitadel'])
      await waitForZitadelReady()

      const bootstrapResult = runCompose(
        [
          'up',
          '--abort-on-container-exit',
          '--exit-code-from',
          'zitadel-management-client-bootstrap',
          'zitadel-management-client-bootstrap',
        ],
        { allowFailure: true },
      )
      const relevantLogs = readRelevantComposeLogs()

      expect(
        bootstrapResult.status,
        [
          'Isolated compose-backed TEST teardown and recreate must deterministically rebuild the auth control plane before owner auth bootstrap can begin.',
          `Observed exit code: ${bootstrapResult.status ?? 'null'}`,
          relevantLogs ? `Relevant compose logs:\n${relevantLogs}` : 'No compose logs captured.',
          'This is the current Sprint 10i Task 3.1 red when the recreate path still breaks TEST owner auth bootstrap after guarded destructive cleanup.',
        ].join('\n\n'),
      ).toBe(0)

      runCompose(['up', '-d', 'user-service'])
      await waitForHttpOk(composeUserServiceHealthUrl)
      await waitForHttpStatuses(
        new URL('/v1/auth/my-roles', composeApiBaseUrl).toString(),
        [401, 403],
      )

      const authContext = await request.newContext({
        baseURL: composeApiBaseUrl,
        extraHTTPHeaders: {
          Accept: 'application/json',
        },
      })

      try {
        const loginResponse = await authContext.post('/v1/auth/login', {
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
            'The guarded TEST-only recreate path finished, but the canonical owner auth bootstrap login still failed.',
            `Expected POST /api/v1/auth/login to return 200 for ${ownerEmail}.`,
            `Observed status: ${loginStatus}`,
            `Observed body: ${loginBodyText}`,
          ].join('\n'),
        ).toBe(200)

        const loginBody = JSON.parse(loginBodyText) as AuthLoginSuccessResponse

        expect(
          loginBody.roles.some(
            (role) => role.role === 'OWNER' && Boolean(role.contextId) && Boolean(role.contextName),
          ),
          [
            `Expected ${ownerEmail} to retain an organization-scoped OWNER role after TEST auth recreate.`,
            `Observed roles: ${JSON.stringify(loginBody.roles)}`,
          ].join('\n'),
        ).toBe(true)
      } finally {
        await authContext.dispose()
      }
    },
    commandTimeoutMs,
  )
})
