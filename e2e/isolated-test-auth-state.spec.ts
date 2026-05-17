import { Buffer } from 'node:buffer'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import {
  ensureComposeBackedPlaywrightRunway,
  resolveComposeRunwayInputs,
} from './compose-runway-proof.mjs'

const currentDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(currentDir, '..', '..')

function createJwt(payload: Record<string, unknown>) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')

  return `${header}.${body}.signature`
}

function writeTempFile(filePath: string, content: string) {
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, content, 'utf8')
}

function buildSuccessfulFetch(ownerIdentity: {
  zitadelUserId: string
  ownerRoleId: string
  organizationId: string
  organizationName: string
}) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET')

    if (url === 'http://api.cauppo.localhost/v1/auth/login' && method === 'POST') {
      return new Response(
        JSON.stringify({
          authenticationState: 'AUTHENTICATED',
          continuation: {
            nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
            authority: 'USER_SERVICE',
          },
          session: {
            tokenSet: {
              accessToken: createJwt({
                sub: ownerIdentity.zitadelUserId,
                iss: 'http://auth.cauppo.localhost',
                aud: ['111111111111111111'],
              }),
              refreshToken: 'owner-refresh-token',
              idToken: createJwt({
                sub: ownerIdentity.zitadelUserId,
                sid: 'owner-zitadel-session',
              }),
              tokenType: 'Bearer',
              scope:
                'openid profile email offline_access urn:zitadel:iam:org:project:id:111111111111111111:aud',
              accessTokenExpiresAt: '2026-04-27T12:00:00.000Z',
            },
            binding: {
              issuer: 'http://auth.cauppo.localhost',
              subject: ownerIdentity.zitadelUserId,
              sid: 'owner-zitadel-session',
              clientId: '222222222222222222',
              authTime: '2026-04-27T11:00:00.000Z',
              sessionExpiresAt: '2026-05-04T11:00:00.000Z',
              refreshExpiresAt: '2026-05-04T11:00:00.000Z',
            },
            user: {
              id: ownerIdentity.zitadelUserId,
              name: 'Cauppo Owner',
              email: 'owner@cauppo.test',
              username: 'owner',
            },
          },
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      )
    }

    if (url === 'http://api.cauppo.localhost/v1/auth/my-roles' && method === 'GET') {
      return new Response(
        JSON.stringify({
          userId: ownerIdentity.zitadelUserId,
          email: 'owner@cauppo.test',
          currentRole: {
            roleId: ownerIdentity.ownerRoleId,
            role: 'OWNER',
            contextId: ownerIdentity.organizationId,
            contextType: 'ORGANIZATION',
            contextName: ownerIdentity.organizationName,
          },
          roles: [
            {
              roleId: ownerIdentity.ownerRoleId,
              role: 'OWNER',
              contextId: ownerIdentity.organizationId,
              contextType: 'ORGANIZATION',
              contextName: ownerIdentity.organizationName,
              isActive: true,
              createdAt: '2026-04-27T11:00:00.000Z',
            },
          ],
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      )
    }

    if (url === 'http://api.cauppo.localhost/v1/auth/active-role' && method === 'POST') {
      return new Response(
        JSON.stringify({
          activeRoleSessionRef: 'owner-active-role-session-ref',
          sessionVersion: 1,
          selectedRole: {
            roleId: ownerIdentity.ownerRoleId,
            role: 'OWNER',
            contextId: ownerIdentity.organizationId,
            contextType: 'ORGANIZATION',
            contextName: ownerIdentity.organizationName,
          },
          createdAt: '2026-04-27T11:00:00.000Z',
          idleExpiresAt: '2026-04-27T12:00:00.000Z',
          absoluteExpiresAt: '2026-05-04T11:00:00.000Z',
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      )
    }

    if (
      url === 'http://app.cauppo.localhost/login' ||
      url === 'http://auth.cauppo.localhost/ui/v2/login/healthy' ||
      url === 'http://app.cauppo.localhost/health' ||
      url === 'http://127.0.0.1:3001/health' ||
      url === 'http://127.0.0.1:3002/health' ||
      url === 'http://127.0.0.1:8081/health' ||
      url === 'http://127.0.0.1:8082/health' ||
      url === 'http://127.0.0.1:8083/health' ||
      url === 'http://127.0.0.1:8084/health'
    ) {
      const body = url.endsWith('/login')
        ? '<html><body>login</body></html>'
        : JSON.stringify({ status: 'healthy' })

      return new Response(body, {
        status: 200,
        headers: {
          'content-type': url.endsWith('/login') ? 'text/html' : 'application/json',
        },
      })
    }

    return new Response('not found', { status: 404 })
  }
}

function writeValidIsolatedTestInputs(tempRoot: string) {
  const ownerIdentity = {
    email: 'owner@cauppo.test',
    password: 'Owner1234!',
    zitadelUserId: '368503771874983946',
    ownerRoleId: '368503771874983947',
    organizationId: '368503771874983948',
    organizationName: 'Cauppo Owner Org',
    restaurantId: '368503771874983949',
    restaurantName: 'Cauppo Owner Restaurant',
  }

  writeTempFile(
    join(tempRoot, 'envs', '.env.test'),
    [
      'CAUPPO_ENV=test',
      'NODE_ENV=test',
      'CAUPPO_ENV_PROVENANCE=isolated-test',
      'CAUPPO_TEST_ENV_APPROVED=true',
      'FRONTEND_VITE_APP_ENV=test',
      'COMPOSE_PROJECT_NAME=cauppo-isolated-test',
      'CAUPPO_COMPOSE_POSTGRES_VOLUME=cauppo-isolated-test-postgres-data',
      'CAUPPO_ISOLATED_TEST_ZITADEL_STATE_MODE=preserve-only',
      'IAM_LOGIN_CLIENT=./envs/.local/isolated-test/iam-login-client.isolated-test.pat',
      'CAUPPO_HOST_PORT_POSTGRES=5432',
      'CAUPPO_HOST_PORT_REDIS=6379',
      'CAUPPO_HOST_PORT_RABBITMQ=5672',
      'CAUPPO_HOST_PORT_TRAEFIK_WEB=80',
      'CAUPPO_HOST_PORT_ZITADEL=8080',
      'CAUPPO_HOST_PORT_USER_SERVICE=3001',
      'CAUPPO_HOST_PORT_FRONTEND=3000',
      'FRONTEND_VITE_PUBLIC_APP_URL=http://app.cauppo.localhost',
      'FRONTEND_VITE_API_BASE_URL=http://api.cauppo.localhost',
      'FRONTEND_VITE_AUTH_BASE_URL=http://auth.cauppo.localhost',
      'FRONTEND_VITE_WS_URL=ws://api.cauppo.localhost/v1/ws',
      'FRONTEND_VITE_ANALYTICS_WS_URL=ws://api.cauppo.localhost/v1/manager/analytics/live',
      'FRONTEND_VITE_ZITADEL_PROJECT_ID=111111111111111111',
      'FRONTEND_VITE_ZITADEL_AUDIENCE=111111111111111111',
      'FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE=urn:zitadel:iam:org:project:id:111111111111111111:aud',
      'FRONTEND_VITE_ZITADEL_CLIENT_ID=222222222222222222',
      'USER_SERVICE_ZITADEL_CLIENT_ID=333333333333333333',
      'USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID=444444444444444444',
      `OWNER_E2E_EMAIL=${ownerIdentity.email}`,
      `OWNER_E2E_PASSWORD=${ownerIdentity.password}`,
      `OWNER_E2E_ZITADEL_USER_ID=${ownerIdentity.zitadelUserId}`,
      `OWNER_E2E_OWNER_ROLE_ID=${ownerIdentity.ownerRoleId}`,
      `OWNER_E2E_ORGANIZATION_ID=${ownerIdentity.organizationId}`,
      `OWNER_E2E_ORGANIZATION_NAME=${ownerIdentity.organizationName}`,
      `OWNER_E2E_RESTAURANT_ID=${ownerIdentity.restaurantId}`,
      `OWNER_E2E_RESTAURANT_NAME=${ownerIdentity.restaurantName}`,
      '',
    ].join('\n'),
  )

  writeTempFile(
    join(tempRoot, 'envs', '.env.development'),
    [
      'COMPOSE_PROJECT_NAME=cauppo-development',
      'CAUPPO_COMPOSE_POSTGRES_VOLUME=cauppo-development-postgres-data',
      'IAM_LOGIN_CLIENT=./envs/.local/development/iam-login-client.development.pat',
      'FRONTEND_VITE_ZITADEL_PROJECT_ID=999999999999999999',
      'FRONTEND_VITE_ZITADEL_CLIENT_ID=888888888888888888',
      'USER_SERVICE_ZITADEL_CLIENT_ID=777777777777777777',
      'CAUPPO_HOST_PORT_POSTGRES=5432',
      'CAUPPO_HOST_PORT_REDIS=6379',
      'CAUPPO_HOST_PORT_RABBITMQ=5672',
      'CAUPPO_HOST_PORT_TRAEFIK_WEB=80',
      'CAUPPO_HOST_PORT_ZITADEL=8080',
      'CAUPPO_HOST_PORT_USER_SERVICE=3001',
      'CAUPPO_HOST_PORT_FRONTEND=3000',
      '',
    ].join('\n'),
  )

  writeTempFile(
    join(tempRoot, 'docs', 'setup.md'),
    [
      '### Isolated-test record',
      '- Project ID and shared audience: `111111111111111111`',
      '- Frontend `Cauppo Web` client ID: `222222222222222222`',
      '- user-service API client ID: `333333333333333333`',
      '- user-service management OAuth client id in `envs/.env.test`: `444444444444444444`',
      '- PAT host path: `./envs/.local/isolated-test/iam-login-client.isolated-test.pat`',
      '',
    ].join('\n'),
  )

  writeTempFile(
    join(tempRoot, 'user-service', 'tests', 'fixtures', 'test-owner-bootstrap.json'),
    `${JSON.stringify(
      {
        ...ownerIdentity,
        authRecord: {
          environment: 'isolated-test',
          manualZitadelIdentityRequired: true,
          repoRootAutoSeeded: false,
        },
      },
      null,
      2,
    )}\n`,
  )

  return ownerIdentity
}

function writeMismatchedRecoveryBundle(tempRoot: string) {
  const recoveryBundleDirectory = join(tempRoot, 'envs', 'auth-recovery', 'isolated-test-mismatch')
  const metadataFilePath = join(recoveryBundleDirectory, 'recovery-metadata.json')
  const patFilePath = join(recoveryBundleDirectory, 'iam-login-client.isolated-test.pat')
  const databaseBackupFilePath = join(recoveryBundleDirectory, 'zitadel.development.sql.gz')

  writeTempFile(patFilePath, 'isolated-test-pat-from-mismatched-bundle\n')
  writeTempFile(databaseBackupFilePath, 'development-db-backup-placeholder\n')
  writeTempFile(
    metadataFilePath,
    `${JSON.stringify(
      {
        environment: 'isolated-test',
        issuer: 'http://auth.cauppo.localhost',
        projectId: '111111111111111111',
        audience: '111111111111111111',
        iamLoginClientFile: 'iam-login-client.isolated-test.pat',
        zitadelDatabaseBackup: 'zitadel.development.sql.gz',
        capturedAt: '2026-04-17T00:00:00.000Z',
        iamLoginClientSha256: 'MISMATCHED-IAM-LOGIN-CLIENT',
        zitadelDatabaseSha256: 'MISMATCHED-ZITADEL-DB',
      },
      null,
      2,
    )}\n`,
  )

  return {
    metadataFilePath,
    patFilePath,
    databaseBackupFilePath,
  }
}

test('isolated-test auth runway is ready before Sprint 12b browser entry', async () => {
  const tempProofDir = mkdtempSync(join(tmpdir(), 'cauppo-isolated-test-auth-state-'))
  const proofFilePath = join(tempProofDir, 'compose-proof.json')

  try {
    let failure: unknown

    try {
      await ensureComposeBackedPlaywrightRunway(resolveComposeRunwayInputs(repoRoot, proofFilePath))
    } catch (error) {
      failure = error
    }

    const proof = JSON.parse(readFileSync(proofFilePath, 'utf8'))
    const blockerSummary = Array.isArray(proof.blockers) ? proof.blockers.join('\n') : '<missing>'

    expect(
      failure,
      [
        'Compose-backed isolated-test auth runway must be ready before Sprint 12b browser entry.',
        'Current blockers:',
        blockerSummary,
      ].join('\n'),
    ).toBeUndefined()
    expect(
      proof.status,
      `Expected compose-backed proof to be ready-for-playwright, received ${proof.status}.`,
    ).toBe('ready-for-playwright')
    expect(
      proof.blockers,
      `Expected no compose-backed blockers, received:\n${blockerSummary}`,
    ).toEqual([])
    expect(
      proof.stages.authRecord,
      'Expected the isolated-test auth record to be fully issued and aligned.',
    ).toBe(true)
    expect(
      proof.stages.isolatedState,
      'Expected the live isolated-test Zitadel state to match the recorded project and client ids.',
    ).toBe(true)
    expect(
      proof.stages.realAuthLogin,
      'Expected the real isolated-test owner login preflight to succeed.',
    ).toBe(true)
  } finally {
    rmSync(tempProofDir, { force: true, recursive: true })
  }
})

test('compose-backed browser entry stays blocked when persisted owner auth state drifts from the approved isolated-test record', async () => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'cauppo-isolated-test-auth-drift-'))
  const proofFilePath = join(tempRoot, 'compose-proof.json')
  const stalePersistedAuthFilePath = join(tempRoot, 'frontend', 'e2e', '.auth', 'owner-stale.json')
  const ownerIdentity = writeValidIsolatedTestInputs(tempRoot)
  const originalFetch = globalThis.fetch

  writeTempFile(
    stalePersistedAuthFilePath,
    `${JSON.stringify(
      {
        cookies: [],
        origins: [
          {
            origin: 'http://app.cauppo.localhost',
            localStorage: [
              { name: 'owner-email', value: 'stale-owner@cauppo.test' },
              { name: 'owner-zitadel-user-id', value: '999999999999999999' },
            ],
          },
        ],
      },
      null,
      2,
    )}\n`,
  )

  globalThis.fetch = buildSuccessfulFetch(ownerIdentity) as typeof fetch

  try {
    let failure: unknown

    try {
      await ensureComposeBackedPlaywrightRunway({
        approvedEnvFile: join(tempRoot, 'envs', '.env.test'),
        authoritativeAuthRecordFile: join(tempRoot, 'docs', 'setup.md'),
        ownerIdentityRecordFile: join(
          tempRoot,
          'user-service',
          'tests',
          'fixtures',
          'test-owner-bootstrap.json',
        ),
        proofFilePath,
      })
    } catch (error) {
      failure = error
    }

    const proof = JSON.parse(readFileSync(proofFilePath, 'utf8'))
    const driftExpectation = [
      'Compose-backed browser entry must fail closed when a persisted frontend auth file drifts from the approved isolated-test owner record.',
      `Persisted auth file: ${stalePersistedAuthFilePath}`,
      `Approved owner subject: ${ownerIdentity.zitadelUserId}`,
      'The current runway proof still ignores this persisted auth drift and allows browser entry.',
    ].join('\n')

    expect.soft(failure, driftExpectation).toBeDefined()
    expect.soft(proof.status, driftExpectation).toBe('blocked')
    expect
      .soft(proof.blockers, driftExpectation)
      .toEqual(expect.arrayContaining([expect.stringContaining('.auth')]))
  } finally {
    globalThis.fetch = originalFetch
    rmSync(tempRoot, { force: true, recursive: true })
  }
})

test('compose-backed recovery drill stays blocked when the restore bundle does not prove a matched isolated-test DB and IAM_LOGIN_CLIENT pair', async () => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'cauppo-isolated-test-recovery-drill-'))
  const proofFilePath = join(repoRoot, 'tmp-sprint13-task-4-5-red-proof.json')
  const ownerIdentity = writeValidIsolatedTestInputs(tempRoot)
  const recoveryBundle = writeMismatchedRecoveryBundle(tempRoot)
  const originalFetch = globalThis.fetch

  globalThis.fetch = buildSuccessfulFetch(ownerIdentity) as typeof fetch

  try {
    let failure: unknown

    try {
      await ensureComposeBackedPlaywrightRunway({
        approvedEnvFile: join(tempRoot, 'envs', '.env.test'),
        authoritativeAuthRecordFile: join(tempRoot, 'docs', 'setup.md'),
        ownerIdentityRecordFile: join(
          tempRoot,
          'user-service',
          'tests',
          'fixtures',
          'test-owner-bootstrap.json',
        ),
        proofFilePath,
        recoveryMetadataFile: recoveryBundle.metadataFilePath,
        recoveredPatFile: recoveryBundle.patFilePath,
        recoveredZitadelDatabaseBackupFile: recoveryBundle.databaseBackupFilePath,
      })
    } catch (error) {
      failure = error
    }

    const proof = JSON.parse(readFileSync(proofFilePath, 'utf8'))
    const recoveryExpectation = [
      'Compose-backed recovery drill must fail closed when the restore bundle does not prove a matched isolated-test Zitadel DB and IAM_LOGIN_CLIENT pair.',
      `Recovery metadata: ${recoveryBundle.metadataFilePath}`,
      `Mismatched database backup: ${recoveryBundle.databaseBackupFilePath}`,
      `Recovered PAT artifact: ${recoveryBundle.patFilePath}`,
      'Current result: the compose runway proof does not record a recovery stage or recovery-bundle blocker before claiming owner-login and selected-role readiness.',
    ].join('\n')

    expect.soft(failure, recoveryExpectation).toBeDefined()
    expect.soft(proof.status, recoveryExpectation).toBe('blocked')
    expect.soft(Reflect.has(proof.stages, 'recoveryDrill'), recoveryExpectation).toBe(true)
    expect.soft(Reflect.has(proof.checks, 'recoveryBundle'), recoveryExpectation).toBe(true)
    expect
      .soft(proof.blockers, recoveryExpectation)
      .toEqual(
        expect.arrayContaining([
          expect.stringContaining('recovery'),
          expect.stringContaining('IAM_LOGIN_CLIENT'),
        ]),
      )
  } finally {
    globalThis.fetch = originalFetch
    rmSync(tempRoot, { force: true, recursive: true })
  }
})
