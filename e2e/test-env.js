import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  issuedZitadelIdPattern,
  ownerIdentityEnvMap,
  retiredManagementClientIdValues,
  sharedOccupancyPortKeys,
} from './auth-proof-shared.mjs'

const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(currentDirectory, '..', '..')
const approvedEnvFilePath = path.resolve(workspaceRoot, 'envs', '.env.test')
const approvedDevelopmentEnvFilePath = path.resolve(workspaceRoot, 'envs', '.env.development')
const ownerIdentityRecordPath = path.resolve(
  workspaceRoot,
  'user-service',
  'tests',
  'fixtures',
  'test-owner-bootstrap.json',
)

const urlChecks = [
  [
    'FRONTEND_VITE_PUBLIC_APP_URL',
    ['app.cauppo.localhost'],
    ['http:', 'https:'],
    'CAUPPO_HOST_PORT_TRAEFIK_WEB',
  ],
  [
    'FRONTEND_VITE_API_BASE_URL',
    ['api.cauppo.localhost'],
    ['http:', 'https:'],
    'CAUPPO_HOST_PORT_TRAEFIK_WEB',
  ],
  [
    'FRONTEND_VITE_AUTH_BASE_URL',
    ['auth.cauppo.localhost'],
    ['http:', 'https:'],
    'CAUPPO_HOST_PORT_TRAEFIK_WEB',
  ],
  [
    'FRONTEND_VITE_WS_URL',
    ['api.cauppo.localhost'],
    ['ws:', 'wss:'],
    'CAUPPO_HOST_PORT_TRAEFIK_WEB',
  ],
  [
    'FRONTEND_VITE_ANALYTICS_WS_URL',
    ['api.cauppo.localhost'],
    ['ws:', 'wss:'],
    'CAUPPO_HOST_PORT_TRAEFIK_WEB',
  ],
]

function parseDotEnv(envFilePath) {
  if (!fs.existsSync(envFilePath)) {
    throw new Error(`Approved frontend test env file not found: ${envFilePath}`)
  }

  const entries = {}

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

function parseJsonFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Required owner suite identity record not found: ${filePath}`)
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to parse owner suite identity record ${filePath}: ${message}`)
  }
}

function expectValue(entries, key, expected) {
  if (entries[key] !== expected) {
    throw new Error(
      `Approved frontend test env must declare ${key}=${expected}, received ${entries[key] ?? '<missing>'}`,
    )
  }
}

function expectPresent(entries, key) {
  const value = entries[key]

  if (!value) {
    throw new Error(`Approved frontend test env is missing ${key}`)
  }

  return value
}

function expectJsonValue(record, key) {
  const value = record[key]

  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Owner suite identity record is missing ${key}: ${ownerIdentityRecordPath}`)
  }

  return value
}

function resolveEffectiveUrlPort(parsedUrl) {
  if (parsedUrl.port) {
    return parsedUrl.port
  }

  return parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'wss:' ? '443' : '80'
}

function expectSafeUrl(entries, key, allowedHosts, allowedProtocols, expectedPortEnvKey) {
  const rawValue = entries[key]

  if (!rawValue) {
    throw new Error(`Approved frontend test env is missing ${key}`)
  }

  let parsedUrl

  try {
    parsedUrl = new URL(rawValue)
  } catch {
    throw new Error(`Approved frontend test env has an invalid URL for ${key}: ${rawValue}`)
  }

  if (!allowedProtocols.includes(parsedUrl.protocol)) {
    throw new Error(
      `${key} must use one of ${allowedProtocols.join(', ')} for browser tests, received ${parsedUrl.protocol}`,
    )
  }

  if (!allowedHosts.includes(parsedUrl.hostname)) {
    throw new Error(
      `${key} must target one of ${allowedHosts.join(', ')} for the approved browser harness, received ${parsedUrl.hostname}`,
    )
  }

  if (expectedPortEnvKey) {
    const expectedPort = entries[expectedPortEnvKey]

    if (!expectedPort) {
      throw new Error(
        `Approved frontend test env is missing ${expectedPortEnvKey} required by ${key}`,
      )
    }

    const effectivePort = resolveEffectiveUrlPort(parsedUrl)

    if (effectivePort !== expectedPort) {
      throw new Error(
        `${key} must target compose host port ${expectedPort} from ${expectedPortEnvKey}, received ${effectivePort}`,
      )
    }
  }
}

function applyProcessEnvValue(key, value) {
  const currentValue = process.env[key]

  if (currentValue !== undefined && currentValue !== value) {
    throw new Error(
      `Refusing to override ${key}=${currentValue} with isolated-test browser-harness value ${value}`,
    )
  }

  process.env[key] = value
}

function expectIssuedZitadelId(key, value) {
  if (!issuedZitadelIdPattern.test(value)) {
    throw new Error(
      `Approved frontend test env must use an issued numeric Zitadel ${key}, received ${value}`,
    )
  }
}

function hasIssuedManagementClientId(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !retiredManagementClientIdValues.has(value.trim())
  )
}

function expectScopedAuthIdentity(entries) {
  const appEnv = expectPresent(entries, 'FRONTEND_VITE_APP_ENV')
  const clientId = expectPresent(entries, 'FRONTEND_VITE_ZITADEL_CLIENT_ID')
  const projectId = expectPresent(entries, 'FRONTEND_VITE_ZITADEL_PROJECT_ID')
  const audience = expectPresent(entries, 'FRONTEND_VITE_ZITADEL_AUDIENCE')
  const audienceScope = expectPresent(entries, 'FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE')

  if (appEnv !== 'test') {
    throw new Error(
      `Approved frontend test harness must use FRONTEND_VITE_APP_ENV=test, received ${appEnv}`,
    )
  }

  expectIssuedZitadelId('browser client id', clientId)
  expectIssuedZitadelId('project id', projectId)

  if (audience !== projectId) {
    throw new Error(
      `Approved frontend test env must use FRONTEND_VITE_ZITADEL_AUDIENCE exactly equal to the issued project id ${projectId}, received ${audience}`,
    )
  }

  const expectedAudienceScope = `urn:zitadel:iam:org:project:id:${projectId}:aud`

  if (audienceScope !== expectedAudienceScope) {
    throw new Error(
      `Approved frontend test env must use FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE=${expectedAudienceScope}, received ${audienceScope}`,
    )
  }
}

function expectIssuedManagementClient(entries) {
  const managementClientId = expectPresent(entries, 'USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID')

  if (!hasIssuedManagementClientId(managementClientId)) {
    throw new Error(
      [
        'Approved isolated-test auth record is incomplete.',
        'USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID must be the recorded isolated-test OAuth client_id, not a placeholder or retired machine-user name.',
        `Current value: ${managementClientId}`,
        'The retired user-service-management machine-user placeholder must stay visible and must not be normalized by the test harness.',
      ].join(' '),
    )
  }
}

function expectIsolatedRestartDurability(entries) {
  expectValue(entries, 'CAUPPO_ISOLATED_TEST_ZITADEL_STATE_MODE', 'preserve-only')

  const patHostPath = expectPresent(entries, 'IAM_LOGIN_CLIENT')

  if (patHostPath !== './envs/.local/isolated-test/iam-login-client.isolated-test.pat') {
    throw new Error(
      [
        'Approved frontend test env cannot claim isolated-test restart durability.',
        'IAM_LOGIN_CLIENT must stay on the isolated-test PAT path before suite or browser entry.',
        `Received ${patHostPath}.`,
      ].join(' '),
    )
  }
}

function expectDevelopmentReuseRejected(entries, developmentEntries) {
  const distinctKeys = [
    'COMPOSE_PROJECT_NAME',
    'CAUPPO_COMPOSE_POSTGRES_VOLUME',
    'IAM_LOGIN_CLIENT',
    'FRONTEND_VITE_ZITADEL_PROJECT_ID',
    'FRONTEND_VITE_ZITADEL_CLIENT_ID',
    'USER_SERVICE_ZITADEL_CLIENT_ID',
  ]

  for (const key of distinctKeys) {
    const isolatedTestValue = expectPresent(entries, key)
    const developmentValue = expectPresent(developmentEntries, key)

    if (isolatedTestValue === developmentValue) {
      throw new Error(
        [
          'Approved frontend test env must reject development reuse before suite or browser entry.',
          `${key} still matches the development record at ${isolatedTestValue}.`,
          'Use only isolated-test project, client, volume, and PAT values from envs/.env.test.',
        ].join(' '),
      )
    }
  }
}

function expectSharedOccupancyRejection(entries, developmentEntries) {
  for (const key of sharedOccupancyPortKeys) {
    const isolatedTestValue = expectPresent(entries, key)
    const developmentValue = expectPresent(developmentEntries, key)

    if (isolatedTestValue !== developmentValue) {
      throw new Error(
        [
          'Approved frontend test env cannot prove shared-occupancy rejection before suite or browser entry.',
          `${key} must stay aligned between development and isolated-test so the shared graph remains single-lane.`,
          `Received isolated-test ${isolatedTestValue} and development ${developmentValue}.`,
        ].join(' '),
      )
    }
  }
}

function loadOwnerSuiteIdentity(entries) {
  const record = parseJsonFile(ownerIdentityRecordPath)

  if (record?.authRecord?.environment !== 'isolated-test') {
    throw new Error(
      `Owner suite identity record must be scoped to isolated-test: ${ownerIdentityRecordPath}`,
    )
  }

  if (record?.authRecord?.manualZitadelIdentityRequired !== true) {
    throw new Error(
      `Owner suite identity record must keep manual Zitadel ownership explicit: ${ownerIdentityRecordPath}`,
    )
  }

  if (record?.authRecord?.repoRootAutoSeeded !== false) {
    throw new Error(
      `Owner suite identity record must not advertise repo-root auto-seeding: ${ownerIdentityRecordPath}`,
    )
  }

  for (const [envKey, recordKey] of Object.entries(ownerIdentityEnvMap)) {
    const envValue = expectPresent(entries, envKey)
    const recordValue = expectJsonValue(record, recordKey)

    if (envValue !== recordValue) {
      throw new Error(
        `${envKey} in ${approvedEnvFilePath} must match ${recordKey} in ${ownerIdentityRecordPath}. Received ${envValue}, expected ${recordValue}.`,
      )
    }
  }

  return {
    email: entries.OWNER_E2E_EMAIL,
    password: entries.OWNER_E2E_PASSWORD,
    zitadelUserId: entries.OWNER_E2E_ZITADEL_USER_ID,
    ownerRoleId: entries.OWNER_E2E_OWNER_ROLE_ID,
    organizationId: entries.OWNER_E2E_ORGANIZATION_ID,
    organizationName: entries.OWNER_E2E_ORGANIZATION_NAME,
    restaurantId: entries.OWNER_E2E_RESTAURANT_ID,
    restaurantName: entries.OWNER_E2E_RESTAURANT_NAME,
    envFilePath: approvedEnvFilePath,
    recordPath: ownerIdentityRecordPath,
  }
}

function loadPlaywrightHarnessEnv() {
  const entries = parseDotEnv(approvedEnvFilePath)
  const developmentEntries = parseDotEnv(approvedDevelopmentEnvFilePath)

  expectValue(entries, 'CAUPPO_ENV', 'test')
  expectValue(entries, 'NODE_ENV', 'test')
  expectValue(entries, 'CAUPPO_ENV_PROVENANCE', 'isolated-test')
  expectValue(entries, 'CAUPPO_TEST_ENV_APPROVED', 'true')
  expectValue(entries, 'FRONTEND_VITE_APP_ENV', 'test')
  expectScopedAuthIdentity(entries)
  expectIsolatedRestartDurability(entries)
  expectDevelopmentReuseRejected(entries, developmentEntries)
  expectSharedOccupancyRejection(entries, developmentEntries)
  expectIssuedManagementClient(entries)
  const ownerSuiteIdentity = loadOwnerSuiteIdentity(entries)

  for (const [key, allowedHosts, allowedProtocols, expectedPortEnvKey] of urlChecks) {
    expectSafeUrl(entries, key, allowedHosts, allowedProtocols, expectedPortEnvKey)
  }

  const envKeysToApply = [
    'CAUPPO_ENV',
    'NODE_ENV',
    'CAUPPO_ENV_PROVENANCE',
    'CAUPPO_TEST_ENV_APPROVED',
    'FRONTEND_VITE_APP_ENV',
    'FRONTEND_VITE_PUBLIC_APP_URL',
    'FRONTEND_VITE_API_BASE_URL',
    'FRONTEND_VITE_AUTH_BASE_URL',
    'FRONTEND_VITE_WS_URL',
    'FRONTEND_VITE_ANALYTICS_WS_URL',
    'FRONTEND_VITE_ZITADEL_CLIENT_ID',
    'FRONTEND_VITE_ZITADEL_PROJECT_ID',
    'FRONTEND_VITE_ZITADEL_AUDIENCE',
    'FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE',
    'USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID',
    ...Object.keys(ownerIdentityEnvMap),
  ]

  for (const key of envKeysToApply) {
    applyProcessEnvValue(key, entries[key])
  }

  applyProcessEnvValue('PLAYWRIGHT_BASE_URL', entries.FRONTEND_VITE_PUBLIC_APP_URL)

  return {
    envFilePath: approvedEnvFilePath,
    envSource: 'isolated-test',
    baseURL: entries.FRONTEND_VITE_PUBLIC_APP_URL,
    ownerSuiteIdentity,
  }
}

const loadedPlaywrightHarnessEnv = loadPlaywrightHarnessEnv()

export const playwrightHarnessEnv = {
  envFilePath: loadedPlaywrightHarnessEnv.envFilePath,
  envSource: loadedPlaywrightHarnessEnv.envSource,
  baseURL: loadedPlaywrightHarnessEnv.baseURL,
}

export const ownerSuiteIdentity = loadedPlaywrightHarnessEnv.ownerSuiteIdentity
