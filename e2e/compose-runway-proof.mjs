import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  issuedZitadelIdPattern,
  ownerIdentityEnvMap,
  placeholderManagementClientIdValues,
  sharedOccupancyPortKeys,
} from './auth-proof-shared.mjs'
import {
  resolveSprint18Phase4ComposeProofPolicy,
  validateSprint18Phase4ProofEnv,
} from './sprint-18-phase-4-proof.mjs'

const composeRunwayProofKind = 'cauppo-compose-e2e-sequencing-proof'
const developmentRestartProofKind = 'cauppo-development-restart-durability-proof'
const isolatedTestRestartProofKind = 'cauppo-isolated-test-restart-durability-proof'
const isolatedTestRecoveryDrillProofKind = 'cauppo-isolated-test-recovery-drill-proof'
const proofTtlMs = 10 * 60 * 1000
const requestTimeoutMs = 20_000
const healthyBodyStatuses = new Set(['healthy', 'ok'])
const authStorageKey = 'cauppo_auth_v1'
const ownerEmailStorageKey = 'owner-email'
const ownerZitadelUserIdStorageKey = 'owner-zitadel-user-id'

/**
 * @typedef {object} ComposeRunwayInputs
 * @property {string} approvedEnvFile
 * @property {string} authoritativeAuthRecordFile
 * @property {string} ownerIdentityRecordFile
 * @property {string} proofFilePath
 * @property {string} [recoveryMetadataFile]
 * @property {string} [recoveredPatFile]
 * @property {string} [recoveredZitadelDatabaseBackupFile]
 */

/**
 * @typedef {object} IsolatedTestRecoveryDrillProofInputs
 * @property {string} approvedEnvFile
 * @property {string} authoritativeAuthRecordFile
 * @property {string} ownerIdentityRecordFile
 * @property {string} proofFilePath
 * @property {string} recoveryMetadataFile
 * @property {string} recoveredPatFile
 * @property {string} recoveredZitadelDatabaseBackupFile
 */

/**
 * @typedef {object} ProbeHttpOptions
 * @property {string} url
 * @property {string} [method]
 * @property {HeadersInit} [headers]
 * @property {BodyInit | null} [body]
 * @property {number[]} [acceptableStatuses]
 * @property {boolean} [requireHealthyBodyStatus]
 * @property {RequestRedirect} [redirect]
 */

function parseDotEnv(filePath) {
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

function parseJsonFile(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'))
}

function parseJsonBody(bodyText) {
  if (!bodyText) {
    return null
  }

  try {
    return JSON.parse(bodyText)
  } catch {
    return null
  }
}

function decodeJwtPayload(token) {
  if (typeof token !== 'string') {
    return null
  }

  const segments = token.split('.')

  if (segments.length < 2 || !segments[1]) {
    return null
  }

  try {
    const decoded = Buffer.from(segments[1], 'base64url').toString('utf8')

    return JSON.parse(decoded)
  } catch {
    return null
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseSelectedRoleIdentity({ accessToken, selectedRoleResponse }) {
  const claims = decodeJwtPayload(accessToken)
  const selectedRole = isRecord(selectedRoleResponse?.selectedRole)
    ? selectedRoleResponse.selectedRole
    : null

  if (!isRecord(selectedRole)) {
    return null
  }

  const roleId = typeof selectedRole.roleId === 'string' ? selectedRole.roleId : null
  const role = typeof selectedRole.role === 'string' ? selectedRole.role : null
  const contextId = typeof selectedRole.contextId === 'string' ? selectedRole.contextId : null
  const contextType = typeof selectedRole.contextType === 'string' ? selectedRole.contextType : null
  const contextName = typeof selectedRole.contextName === 'string' ? selectedRole.contextName : null

  if (!roleId || !role || !contextId || !contextType || !contextName) {
    return null
  }

  return {
    subject: isRecord(claims) && typeof claims.sub === 'string' ? claims.sub : null,
    issuer: isRecord(claims) && typeof claims.iss === 'string' ? claims.iss : null,
    audience:
      isRecord(claims) && Array.isArray(claims.aud)
        ? claims.aud.filter((value) => typeof value === 'string')
        : isRecord(claims) && typeof claims.aud === 'string'
          ? [claims.aud]
          : [],
    roleId,
    role,
    contextId,
    contextType,
    contextName,
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function extractMarkdownSection(markdown, heading) {
  const match = markdown.match(
    new RegExp(`### ${escapeRegExp(heading)}\\r?\\n([\\s\\S]*?)(?:\\r?\\n### |\\r?\\n## |$)`),
  )

  return match?.[1] ?? null
}

function extractBacktickedValue(section, label) {
  const match = section.match(new RegExp(`- ${escapeRegExp(label)}: \`([^\`]+)\``))

  return match?.[1] ?? null
}

function loadAuthoritativeIsolatedTestRecord(filePath) {
  const markdown = readFileSync(filePath, 'utf8')
  const isolatedTestSection = extractMarkdownSection(markdown, 'Isolated-test record')

  if (!isolatedTestSection) {
    throw new Error(
      `docs/setup.md must contain an Isolated-test record section for compose-backed auth proof: ${filePath}`,
    )
  }

  return {
    filePath,
    projectId: extractBacktickedValue(isolatedTestSection, 'Project ID and shared audience'),
    frontendClientId: extractBacktickedValue(
      isolatedTestSection,
      'Frontend `Cauppo Web` client ID',
    ),
    userServiceApiClientId: extractBacktickedValue(
      isolatedTestSection,
      'user-service API client ID',
    ),
    managementClientId: extractBacktickedValue(
      isolatedTestSection,
      'user-service management OAuth client id in `envs/.env.test`',
    ),
    patHostPath: extractBacktickedValue(isolatedTestSection, 'PAT host path'),
  }
}

function loadAuthoritativeDevelopmentRecord(filePath) {
  const markdown = readFileSync(filePath, 'utf8')
  const developmentSection = extractMarkdownSection(markdown, 'Development record')

  if (!developmentSection) {
    throw new Error(
      `docs/setup.md must contain a Development record section for development restart proof: ${filePath}`,
    )
  }

  return {
    filePath,
    projectId: extractBacktickedValue(developmentSection, 'Project ID and shared audience'),
    frontendClientId: extractBacktickedValue(developmentSection, 'Frontend `Cauppo Web` client ID'),
    userServiceApiClientId: extractBacktickedValue(
      developmentSection,
      'user-service API client ID',
    ),
    patHostPath: extractBacktickedValue(developmentSection, 'PAT host path'),
    browserHandoffStatus: extractBacktickedValue(
      developmentSection,
      'Current Sprint 12b Task 4.5 browser-handoff status',
    ),
  }
}

function summarizeBody(bodyText) {
  if (!bodyText) {
    return ''
  }

  return bodyText.replace(/\s+/g, ' ').trim().slice(0, 400)
}

function extractBodyStatus(bodyText) {
  if (!bodyText) {
    return null
  }

  try {
    const parsed = JSON.parse(bodyText)

    return typeof parsed?.status === 'string' ? parsed.status.trim().toLowerCase() : null
  } catch {
    return null
  }
}

function buildProofFilePayload({
  kind = composeRunwayProofKind,
  readyStatus = 'ready-for-playwright',
  envSource = 'compose',
  approvedEnvFile,
  blockers,
  checks,
  stageResults,
  checkedAt,
  proofPolicy,
}) {
  const ready = blockers.length === 0

  return {
    kind,
    status: ready ? readyStatus : 'blocked',
    envSource,
    approvedEnvFile,
    checkedAt,
    expiresAt: ready ? new Date(Date.parse(checkedAt) + proofTtlMs).toISOString() : null,
    stages: stageResults,
    checks,
    blockers,
    ...(proofPolicy ? { proofPolicy } : {}),
  }
}

function writeProofFile(proofFilePath, payload) {
  mkdirSync(dirname(proofFilePath), { recursive: true })
  writeFileSync(proofFilePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
}

function addBlocker(blockers, message) {
  if (!blockers.includes(message)) {
    blockers.push(message)
  }
}

function hasIssuedManagementClientId(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !placeholderManagementClientIdValues.has(value.trim())
  )
}

function validateProjectAudienceRecord(entries, blockers) {
  const projectId = entries.FRONTEND_VITE_ZITADEL_PROJECT_ID ?? '<missing>'
  const audience = entries.FRONTEND_VITE_ZITADEL_AUDIENCE ?? '<missing>'
  const audienceScope = entries.FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE ?? '<missing>'

  if (!issuedZitadelIdPattern.test(projectId)) {
    addBlocker(
      blockers,
      `FRONTEND_VITE_ZITADEL_PROJECT_ID must be an issued numeric project id; received ${projectId}.`,
    )
  }

  if (audience !== projectId) {
    addBlocker(
      blockers,
      `FRONTEND_VITE_ZITADEL_AUDIENCE must equal FRONTEND_VITE_ZITADEL_PROJECT_ID (${projectId}); received ${audience}.`,
    )
  }

  const expectedAudienceScope = `urn:zitadel:iam:org:project:id:${projectId}:aud`

  if (audienceScope !== expectedAudienceScope) {
    addBlocker(
      blockers,
      `FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE must equal ${expectedAudienceScope}; received ${audienceScope}.`,
    )
  }
}

function expectEnv(entries, key, expected, blockers) {
  const received = entries[key] ?? '<missing>'

  if (entries[key] !== expected) {
    addBlocker(blockers, `envs/.env.test must declare ${key}=${expected}; received ${received}.`)
    return false
  }

  return true
}

function validateOwnerIdentity(entries, record, blockers) {
  if (record?.authRecord?.environment !== 'isolated-test') {
    addBlocker(
      blockers,
      'user-service/tests/fixtures/test-owner-bootstrap.json must remain scoped to isolated-test.',
    )
  }

  if (record?.authRecord?.manualZitadelIdentityRequired !== true) {
    addBlocker(
      blockers,
      'user-service/tests/fixtures/test-owner-bootstrap.json must keep manual Zitadel identity ownership explicit.',
    )
  }

  if (record?.authRecord?.repoRootAutoSeeded !== false) {
    addBlocker(
      blockers,
      'user-service/tests/fixtures/test-owner-bootstrap.json must not advertise repo-root auto-seeding.',
    )
  }

  for (const [envKey, recordKey] of Object.entries(ownerIdentityEnvMap)) {
    const envValue = entries[envKey] ?? '<missing>'
    const recordValue = typeof record?.[recordKey] === 'string' ? record[recordKey] : '<missing>'

    if (envValue !== recordValue) {
      addBlocker(
        blockers,
        `${envKey} in envs/.env.test must match ${recordKey} in user-service/tests/fixtures/test-owner-bootstrap.json; received ${envValue}, expected ${recordValue}.`,
      )
    }
  }
}

function validateAuthRecord(entries, blockers) {
  const managementClientId = entries.USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID ?? '<missing>'

  if (!hasIssuedManagementClientId(managementClientId)) {
    addBlocker(
      blockers,
      [
        'Approved isolated-test auth record is incomplete.',
        'USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID must be the issued isolated-test OAuth client_id from the Zitadel console.',
        `Current value: ${managementClientId}.`,
      ].join(' '),
    )
  }

  validateProjectAudienceRecord(entries, blockers)
}

function validateAuthoritativeAuthRecord(entries, authoritativeRecord, blockers) {
  const requiredValues = [
    ['project id', authoritativeRecord.projectId, entries.FRONTEND_VITE_ZITADEL_PROJECT_ID],
    [
      'frontend client id',
      authoritativeRecord.frontendClientId,
      entries.FRONTEND_VITE_ZITADEL_CLIENT_ID,
    ],
    [
      'user-service API client id',
      authoritativeRecord.userServiceApiClientId,
      entries.USER_SERVICE_ZITADEL_CLIENT_ID,
    ],
  ]

  for (const [label, recordValue, envValue] of requiredValues) {
    if (!recordValue) {
      addBlocker(
        blockers,
        `docs/setup.md isolated-test record is missing the authoritative ${label} required by the compose-backed auth proof.`,
      )
      continue
    }

    if (recordValue !== envValue) {
      addBlocker(
        blockers,
        `docs/setup.md isolated-test record must match envs/.env.test for ${label}; received ${recordValue}, expected ${envValue}.`,
      )
    }
  }

  const managementClientId = authoritativeRecord.managementClientId ?? '<missing>'

  if (!hasIssuedManagementClientId(managementClientId)) {
    addBlocker(
      blockers,
      [
        'docs/setup.md isolated-test record still lacks the issued USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID.',
        'The authoritative isolated-test handoff must record the real OAuth client_id that belongs to the active isolated-test state.',
        `Current recorded value: ${managementClientId}.`,
      ].join(' '),
    )
    return
  }

  if (managementClientId !== entries.USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID) {
    addBlocker(
      blockers,
      `docs/setup.md isolated-test management client id must match envs/.env.test; received ${managementClientId}, expected ${entries.USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID}.`,
    )
  }
}

function validateIsolatedRestartContract({ entries, authoritativeRecord, blockers }) {
  const details = {
    restartMode: entries.CAUPPO_ISOLATED_TEST_ZITADEL_STATE_MODE ?? '<missing>',
    configuredHostPatPath: entries.IAM_LOGIN_CLIENT ?? '<missing>',
    authoritativeHostPatPath: authoritativeRecord.patHostPath ?? '<missing>',
  }

  expectEnv(entries, 'CAUPPO_ISOLATED_TEST_ZITADEL_STATE_MODE', 'preserve-only', blockers)

  if (!authoritativeRecord.patHostPath) {
    addBlocker(
      blockers,
      'docs/setup.md isolated-test record must keep the authoritative PAT host path for restart durability evidence.',
    )
  }

  if (typeof entries.IAM_LOGIN_CLIENT !== 'string' || entries.IAM_LOGIN_CLIENT.length === 0) {
    addBlocker(
      blockers,
      'envs/.env.test must declare IAM_LOGIN_CLIENT for isolated-test restart durability proof.',
    )
  } else if (
    authoritativeRecord.patHostPath &&
    entries.IAM_LOGIN_CLIENT !== authoritativeRecord.patHostPath
  ) {
    addBlocker(
      blockers,
      `envs/.env.test must keep IAM_LOGIN_CLIENT=${authoritativeRecord.patHostPath} for isolated-test restart durability proof; received ${entries.IAM_LOGIN_CLIENT}.`,
    )
  }

  return details
}

function validateDevelopmentReuseRejection({ entries, developmentEntries, blockers }) {
  const comparisons = [
    {
      label: 'compose namespace',
      envKey: 'COMPOSE_PROJECT_NAME',
    },
    {
      label: 'PostgreSQL volume',
      envKey: 'CAUPPO_COMPOSE_POSTGRES_VOLUME',
    },
    {
      label: 'PAT host path',
      envKey: 'IAM_LOGIN_CLIENT',
    },
    {
      label: 'Zitadel project id',
      envKey: 'FRONTEND_VITE_ZITADEL_PROJECT_ID',
    },
    {
      label: 'frontend client id',
      envKey: 'FRONTEND_VITE_ZITADEL_CLIENT_ID',
    },
    {
      label: 'user-service API client id',
      envKey: 'USER_SERVICE_ZITADEL_CLIENT_ID',
    },
  ]

  const details = comparisons.map(({ label, envKey }) => {
    const isolatedTestValue = entries[envKey] ?? '<missing>'
    const developmentValue = developmentEntries[envKey] ?? '<missing>'
    const ok = isolatedTestValue !== developmentValue

    if (!ok) {
      addBlocker(
        blockers,
        [
          'Isolated-test provenance cannot reject development reuse before browser entry.',
          `${label} still matches the development record through ${envKey}=${isolatedTestValue}.`,
          'Keep isolated-test scoped to envs/.env.test only and do not borrow development identifiers, volumes, or PAT paths.',
        ].join(' '),
      )
    }

    return {
      label,
      envKey,
      isolatedTestValue,
      developmentValue,
      ok,
    }
  })

  return details
}

function validateSharedOccupancyRejection({ entries, developmentEntries, blockers }) {
  const details = sharedOccupancyPortKeys.map((envKey) => {
    const isolatedTestValue = entries[envKey] ?? '<missing>'
    const developmentValue = developmentEntries[envKey] ?? '<missing>'
    const ok = isolatedTestValue === developmentValue

    if (!ok) {
      addBlocker(
        blockers,
        [
          'Shared-occupancy rejection is no longer provable before browser entry.',
          `${envKey} must keep the same host port in development and isolated-test so only one lane can own the shared graph at a time.`,
          `Received isolated-test ${isolatedTestValue} and development ${developmentValue}.`,
        ].join(' '),
      )
    }

    return {
      envKey,
      isolatedTestValue,
      developmentValue,
      ok,
    }
  })

  return details
}

function validateAuthoritativeDevelopmentRecord(entries, authoritativeRecord, blockers) {
  const requiredValues = [
    ['project id', authoritativeRecord.projectId, entries.FRONTEND_VITE_ZITADEL_PROJECT_ID],
    [
      'frontend client id',
      authoritativeRecord.frontendClientId,
      entries.FRONTEND_VITE_ZITADEL_CLIENT_ID,
    ],
    [
      'user-service API client id',
      authoritativeRecord.userServiceApiClientId,
      entries.USER_SERVICE_ZITADEL_CLIENT_ID,
    ],
    ['PAT host path', authoritativeRecord.patHostPath, entries.IAM_LOGIN_CLIENT],
  ]

  for (const [label, recordValue, envValue] of requiredValues) {
    if (!recordValue) {
      addBlocker(
        blockers,
        `docs/setup.md development record is missing the authoritative ${label} required by the development restart proof.`,
      )
      continue
    }

    if (recordValue !== envValue) {
      addBlocker(
        blockers,
        `docs/setup.md development record must match envs/.env.development for ${label}; received ${recordValue}, expected ${envValue}.`,
      )
    }
  }
}

function computeFileSha256(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex').toUpperCase()
}

function validateRecoveryBundle({
  entries,
  authoritativeRecord,
  blockers,
  recoveryMetadataFile,
  recoveredPatFile,
  recoveredZitadelDatabaseBackupFile,
  required = false,
}) {
  const requested =
    required ||
    [recoveryMetadataFile, recoveredPatFile, recoveredZitadelDatabaseBackupFile].some(
      (value) => typeof value === 'string' && value.length > 0,
    )
  const details = {
    requested,
    required,
    recoveryMetadataFile: recoveryMetadataFile ?? null,
    recoveredPatFile: recoveredPatFile ?? null,
    recoveredZitadelDatabaseBackupFile: recoveredZitadelDatabaseBackupFile ?? null,
  }

  if (!requested) {
    return {
      ok: true,
      details,
    }
  }

  const checkpoint = blockers.length

  if (
    typeof recoveryMetadataFile !== 'string' ||
    recoveryMetadataFile.length === 0 ||
    typeof recoveredPatFile !== 'string' ||
    recoveredPatFile.length === 0 ||
    typeof recoveredZitadelDatabaseBackupFile !== 'string' ||
    recoveredZitadelDatabaseBackupFile.length === 0
  ) {
    addBlocker(
      blockers,
      [
        'Recovery drill validation is incomplete.',
        'Provide the recovery metadata file, the recovered IAM_LOGIN_CLIENT artifact, and the recovered Zitadel database backup together.',
        'The proof must fail closed before owner-login or selected-role readiness when the recovery pair cannot be proven.',
      ].join(' '),
    )

    return {
      ok: false,
      details,
    }
  }

  for (const [label, filePath] of [
    ['recovery metadata', recoveryMetadataFile],
    ['recovered IAM_LOGIN_CLIENT artifact', recoveredPatFile],
    ['recovered Zitadel database backup', recoveredZitadelDatabaseBackupFile],
  ]) {
    if (!existsSync(filePath)) {
      addBlocker(
        blockers,
        `Recovery drill requires the ${label} at ${filePath}, but the file is absent.`,
      )
    }
  }

  if (blockers.length > checkpoint) {
    return {
      ok: false,
      details,
    }
  }

  let metadata

  try {
    metadata = parseJsonFile(recoveryMetadataFile)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    addBlocker(
      blockers,
      `Recovery drill metadata ${recoveryMetadataFile} is unreadable: ${message}`,
    )

    return {
      ok: false,
      details,
    }
  }

  const expectedIssuer = entries.FRONTEND_VITE_AUTH_BASE_URL ?? '<missing>'
  const expectedProjectId =
    authoritativeRecord.projectId ?? entries.FRONTEND_VITE_ZITADEL_PROJECT_ID ?? '<missing>'
  const expectedAudience = entries.FRONTEND_VITE_ZITADEL_AUDIENCE ?? expectedProjectId
  const expectedPatFile = basename(
    entries.IAM_LOGIN_CLIENT ?? authoritativeRecord.patHostPath ?? '',
  )
  const expectedDatabaseBackup = 'zitadel.isolated-test.sql.gz'
  const actualPatFile = basename(recoveredPatFile)
  const actualDatabaseBackup = basename(recoveredZitadelDatabaseBackupFile)
  const actualPatSha256 = computeFileSha256(recoveredPatFile)
  const actualDatabaseSha256 = computeFileSha256(recoveredZitadelDatabaseBackupFile)

  details.metadata = metadata
  details.expectedIssuer = expectedIssuer
  details.expectedProjectId = expectedProjectId
  details.expectedAudience = expectedAudience
  details.expectedPatFile = expectedPatFile || null
  details.expectedDatabaseBackup = expectedDatabaseBackup
  details.actualPatFile = actualPatFile
  details.actualDatabaseBackup = actualDatabaseBackup
  details.actualPatSha256 = actualPatSha256
  details.actualDatabaseSha256 = actualDatabaseSha256

  if (!isRecord(metadata)) {
    addBlocker(blockers, `Recovery drill metadata ${recoveryMetadataFile} must be a JSON object.`)

    return {
      ok: false,
      details,
    }
  }

  if (metadata.environment !== 'isolated-test') {
    addBlocker(
      blockers,
      `Recovery drill metadata must remain scoped to isolated-test; received environment=${metadata.environment ?? '<missing>'}.`,
    )
  }

  if (metadata.issuer !== expectedIssuer) {
    addBlocker(
      blockers,
      `Recovery drill metadata issuer must equal ${expectedIssuer}; received ${metadata.issuer ?? '<missing>'}.`,
    )
  }

  if (metadata.projectId !== expectedProjectId) {
    addBlocker(
      blockers,
      `Recovery drill metadata projectId must equal ${expectedProjectId}; received ${metadata.projectId ?? '<missing>'}.`,
    )
  }

  if (metadata.audience !== expectedAudience) {
    addBlocker(
      blockers,
      `Recovery drill metadata audience must equal ${expectedAudience}; received ${metadata.audience ?? '<missing>'}.`,
    )
  }

  if (metadata.iamLoginClientFile !== actualPatFile) {
    addBlocker(
      blockers,
      [
        'Recovery drill IAM_LOGIN_CLIENT pairing is mismatched.',
        `Metadata recorded ${metadata.iamLoginClientFile ?? '<missing>'}, but the recovered IAM_LOGIN_CLIENT artifact is ${actualPatFile}.`,
      ].join(' '),
    )
  }

  if (expectedPatFile && metadata.iamLoginClientFile !== expectedPatFile) {
    addBlocker(
      blockers,
      [
        'Recovery drill metadata does not match the active isolated-test IAM_LOGIN_CLIENT contract.',
        `envs/.env.test requires ${expectedPatFile}, but recovery metadata recorded ${metadata.iamLoginClientFile ?? '<missing>'}.`,
      ].join(' '),
    )
  }

  if (metadata.zitadelDatabaseBackup !== actualDatabaseBackup) {
    addBlocker(
      blockers,
      [
        'Recovery drill database backup pairing is mismatched.',
        `Metadata recorded ${metadata.zitadelDatabaseBackup ?? '<missing>'}, but the recovered Zitadel database backup is ${actualDatabaseBackup}.`,
      ].join(' '),
    )
  }

  if (metadata.zitadelDatabaseBackup !== expectedDatabaseBackup) {
    addBlocker(
      blockers,
      [
        'Recovery drill metadata must stay on the isolated-test database backup contract.',
        `Expected ${expectedDatabaseBackup}, received ${metadata.zitadelDatabaseBackup ?? '<missing>'}.`,
      ].join(' '),
    )
  }

  if (metadata.iamLoginClientSha256 !== actualPatSha256) {
    addBlocker(
      blockers,
      [
        'Recovery drill IAM_LOGIN_CLIENT checksum validation failed.',
        `Metadata recorded ${metadata.iamLoginClientSha256 ?? '<missing>'}, but the recovered artifact hash is ${actualPatSha256}.`,
      ].join(' '),
    )
  }

  if (metadata.zitadelDatabaseSha256 !== actualDatabaseSha256) {
    addBlocker(
      blockers,
      [
        'Recovery drill Zitadel database checksum validation failed.',
        `Metadata recorded ${metadata.zitadelDatabaseSha256 ?? '<missing>'}, but the recovered database backup hash is ${actualDatabaseSha256}.`,
      ].join(' '),
    )
  }

  return {
    ok: blockers.length === checkpoint,
    details,
  }
}

function inspectDevelopmentPatArtifact({
  approvedEnvFile,
  entries,
  authoritativeRecord,
  blockers,
}) {
  const repoRoot = resolve(dirname(approvedEnvFile), '..')
  const hostPatPath = entries.IAM_LOGIN_CLIENT ?? '<missing>'
  const runtimePatPath = entries.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE ?? '<missing>'
  const resolvedHostPatPath =
    typeof entries.IAM_LOGIN_CLIENT === 'string' && entries.IAM_LOGIN_CLIENT.length > 0
      ? resolve(repoRoot, entries.IAM_LOGIN_CLIENT)
      : null

  if (!authoritativeRecord.patHostPath) {
    addBlocker(
      blockers,
      'docs/setup.md development record must keep the authoritative PAT host path for restart durability evidence.',
    )
  }

  if (typeof entries.IAM_LOGIN_CLIENT !== 'string' || entries.IAM_LOGIN_CLIENT.length === 0) {
    addBlocker(
      blockers,
      'envs/.env.development must declare IAM_LOGIN_CLIENT for the development restart durability proof.',
    )
  }

  if (
    typeof entries.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE !== 'string' ||
    entries.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE.length === 0
  ) {
    addBlocker(
      blockers,
      'envs/.env.development must declare USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE for the development restart durability proof.',
    )
  }

  if (
    typeof entries.IAM_LOGIN_CLIENT === 'string' &&
    typeof entries.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE === 'string' &&
    basename(entries.IAM_LOGIN_CLIENT) !==
      basename(entries.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE)
  ) {
    addBlocker(
      blockers,
      [
        'Development PAT pairing drift detected.',
        `IAM_LOGIN_CLIENT basename ${basename(entries.IAM_LOGIN_CLIENT)} must match USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE basename ${basename(entries.USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE)}.`,
      ].join(' '),
    )
  }

  const exists = resolvedHostPatPath !== null && existsSync(resolvedHostPatPath)

  if (!exists) {
    addBlocker(
      blockers,
      `Development restart proof requires the PAT artifact at ${hostPatPath}; the file is absent.`,
    )
  }

  return {
    configuredHostPath: hostPatPath,
    runtimePath: runtimePatPath,
    authoritativeHostPath: authoritativeRecord.patHostPath ?? null,
    exists,
    ...(resolvedHostPatPath === null ? {} : { resolvedHostPath: resolvedHostPatPath }),
    ...(exists && resolvedHostPatPath !== null
      ? { sha256: computeFileSha256(resolvedHostPatPath) }
      : {}),
  }
}

function listPersistedAuthFiles(authDirectoryPath) {
  if (!existsSync(authDirectoryPath)) {
    return []
  }

  const filePaths = []
  const queue = [authDirectoryPath]

  while (queue.length > 0) {
    const currentDirectory = queue.shift()

    if (!currentDirectory) {
      continue
    }

    for (const entry of readdirSync(currentDirectory, { withFileTypes: true })) {
      const entryPath = resolve(currentDirectory, entry.name)

      if (entry.isDirectory()) {
        queue.push(entryPath)
        continue
      }

      if (entry.isFile() && entry.name.endsWith('.json')) {
        filePaths.push(entryPath)
      }
    }
  }

  return filePaths.sort()
}

function isLocalStorageEntry(value) {
  return (
    isRecord(value) &&
    (value.name === undefined || typeof value.name === 'string') &&
    (value.value === undefined || typeof value.value === 'string')
  )
}

function getRelevantStorageEntries(origins) {
  const entries = []

  for (const origin of origins) {
    if (!isRecord(origin) || !Array.isArray(origin.localStorage)) {
      continue
    }

    for (const entry of origin.localStorage) {
      if (!isLocalStorageEntry(entry)) {
        continue
      }

      if (
        entry.name === authStorageKey ||
        entry.name === ownerEmailStorageKey ||
        entry.name === ownerZitadelUserIdStorageKey
      ) {
        entries.push(entry)
      }
    }
  }

  return entries
}

function validatePersistedAuthStateFiles({ authDirectoryPath, entries, blockers }) {
  const expectedOrigin = new URL(entries.FRONTEND_VITE_PUBLIC_APP_URL).origin
  const results = []

  for (const filePath of listPersistedAuthFiles(authDirectoryPath)) {
    let parsedState

    try {
      parsedState = parseJsonFile(filePath)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)

      addBlocker(
        blockers,
        `Persisted frontend auth file ${filePath} is unreadable and must block browser entry: ${message}`,
      )
      results.push({
        filePath,
        ok: false,
        issues: [message],
      })
      continue
    }

    const origins = Array.isArray(parsedState?.origins) ? parsedState.origins : []
    const relevantEntries = getRelevantStorageEntries(origins)

    if (relevantEntries.length === 0) {
      results.push({
        filePath,
        ok: true,
        ignored: true,
      })
      continue
    }

    const storageOrigin = origins.find(
      (origin) => isRecord(origin) && origin.origin === expectedOrigin,
    )
    const fileIssues = []

    if (!storageOrigin || !Array.isArray(storageOrigin.localStorage)) {
      fileIssues.push(
        `Persisted frontend auth file ${filePath} targets a stale browser origin. Expected ${expectedOrigin}.`,
      )
    } else {
      const localStorageEntries = storageOrigin.localStorage.filter(isLocalStorageEntry)
      const ownerEmailEntry = localStorageEntries.find(
        (entry) => entry.name === ownerEmailStorageKey,
      )
      const ownerZitadelUserIdEntry = localStorageEntries.find(
        (entry) => entry.name === ownerZitadelUserIdStorageKey,
      )
      const authEntry = localStorageEntries.find((entry) => entry.name === authStorageKey)

      if (ownerEmailEntry?.value && ownerEmailEntry.value !== entries.OWNER_E2E_EMAIL) {
        fileIssues.push(
          `Persisted frontend auth file ${filePath} stores ${ownerEmailStorageKey}=${ownerEmailEntry.value}; expected ${entries.OWNER_E2E_EMAIL} from envs/.env.test.`,
        )
      }

      if (
        ownerZitadelUserIdEntry?.value &&
        ownerZitadelUserIdEntry.value !== entries.OWNER_E2E_ZITADEL_USER_ID
      ) {
        fileIssues.push(
          `Persisted frontend auth file ${filePath} stores ${ownerZitadelUserIdStorageKey}=${ownerZitadelUserIdEntry.value}; expected ${entries.OWNER_E2E_ZITADEL_USER_ID} from envs/.env.test and user-service/tests/fixtures/test-owner-bootstrap.json.`,
        )
      }

      if (authEntry?.value) {
        let storedSession

        try {
          storedSession = JSON.parse(authEntry.value)
        } catch {
          fileIssues.push(
            `Persisted frontend auth file ${filePath} contains a non-JSON ${authStorageKey} payload for ${expectedOrigin}.`,
          )
        }

        if (storedSession) {
          const storedUserEmail =
            typeof storedSession?.user?.email === 'string' ? storedSession.user.email : null
          const storedOwnerRole = Array.isArray(storedSession?.roles)
            ? storedSession.roles.find((role) => isRecord(role) && role.role === 'OWNER')
            : null

          if (storedUserEmail !== entries.OWNER_E2E_EMAIL) {
            fileIssues.push(
              `Persisted frontend auth file ${filePath} stores ${authStorageKey} for ${storedUserEmail ?? '<missing>'}; expected ${entries.OWNER_E2E_EMAIL}.`,
            )
          }

          if (!isRecord(storedOwnerRole)) {
            fileIssues.push(
              `Persisted frontend auth file ${filePath} is missing an OWNER role in ${authStorageKey}.`,
            )
          } else {
            if (storedOwnerRole.roleId !== entries.OWNER_E2E_OWNER_ROLE_ID) {
              fileIssues.push(
                `Persisted frontend auth file ${filePath} stores OWNER roleId ${storedOwnerRole.roleId ?? '<missing>'}; expected ${entries.OWNER_E2E_OWNER_ROLE_ID}.`,
              )
            }

            if (storedOwnerRole.contextId !== entries.OWNER_E2E_ORGANIZATION_ID) {
              fileIssues.push(
                `Persisted frontend auth file ${filePath} stores OWNER contextId ${storedOwnerRole.contextId ?? '<missing>'}; expected ${entries.OWNER_E2E_ORGANIZATION_ID}.`,
              )
            }

            if (storedOwnerRole.contextName !== entries.OWNER_E2E_ORGANIZATION_NAME) {
              fileIssues.push(
                `Persisted frontend auth file ${filePath} stores OWNER contextName ${storedOwnerRole.contextName ?? '<missing>'}; expected ${entries.OWNER_E2E_ORGANIZATION_NAME}.`,
              )
            }
          }
        }
      }
    }

    for (const issue of fileIssues) {
      addBlocker(blockers, issue)
    }

    results.push({
      filePath,
      ok: fileIssues.length === 0,
      ...(fileIssues.length === 0 ? {} : { issues: fileIssues }),
    })
  }

  return results
}

function buildStateLossBlocker(entries, authoritativeRecord, loginProbe) {
  const projectId =
    authoritativeRecord.projectId ?? entries.FRONTEND_VITE_ZITADEL_PROJECT_ID ?? '<missing>'
  const frontendClientId =
    authoritativeRecord.frontendClientId ?? entries.FRONTEND_VITE_ZITADEL_CLIENT_ID ?? '<missing>'
  const userServiceApiClientId =
    authoritativeRecord.userServiceApiClientId ??
    entries.USER_SERVICE_ZITADEL_CLIENT_ID ??
    '<missing>'

  return [
    'Active isolated-test Zitadel state did not prove the recorded Sprint 12b browser-entry contract before Playwright started.',
    `Expected project id ${projectId}, frontend client id ${frontendClientId}, and user-service API client id ${userServiceApiClientId}.`,
    `Real auth login probe ${loginProbe.method} ${loginProbe.url} returned ${loginProbe.status}${loginProbe.bodySummary ? ` with ${loginProbe.bodySummary}` : ''}.`,
    'Treat this as a fresh or mismatched isolated-test state-loss blocker until the active isolated-test auth state and owner identity are repaired.',
  ].join(' ')
}

/** @param {ProbeHttpOptions} options */
async function probeHttp({
  url,
  method = 'GET',
  headers,
  body,
  acceptableStatuses = [200],
  requireHealthyBodyStatus = false,
  redirect = 'follow',
}) {
  try {
    const response = await fetch(url, {
      method,
      headers,
      body,
      redirect,
      signal: AbortSignal.timeout(requestTimeoutMs),
    })
    const responseText = await response.text()
    const bodyStatus = extractBodyStatus(responseText)
    const bodyJson = parseJsonBody(responseText)
    const statusOk = acceptableStatuses.includes(response.status)
    const bodyOk =
      !requireHealthyBodyStatus || bodyStatus === null || healthyBodyStatuses.has(bodyStatus)
    const location = response.headers.get('location')

    return {
      url,
      method,
      status: response.status,
      ok: statusOk && bodyOk,
      ...(location === null ? {} : { location }),
      ...(bodyStatus === null ? {} : { bodyStatus }),
      ...(bodyJson === null ? {} : { bodyJson }),
      bodySummary: summarizeBody(responseText),
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    return {
      url,
      method,
      status: 0,
      ok: false,
      bodySummary: summarizeBody(message),
    }
  }
}

export async function ensureDevelopmentRestartDurabilityProof({
  approvedEnvFile,
  authoritativeAuthRecordFile,
  proofFilePath,
}) {
  const entries = parseDotEnv(approvedEnvFile)
  const authoritativeRecord = loadAuthoritativeDevelopmentRecord(authoritativeAuthRecordFile)
  const blockers = []
  const checkedAt = new Date().toISOString()
  const stageResults = {
    envGuard: false,
    contractRecord: false,
    patArtifact: false,
    stackHealth: false,
    browserEntry: false,
    currentContractAuthorize: false,
    developmentRestartDurability: false,
  }

  let checkpoint = blockers.length
  expectEnv(entries, 'CAUPPO_ENV_PROVENANCE', 'development', blockers)
  expectEnv(entries, 'CAUPPO_DEVELOPMENT_ZITADEL_STATE_MODE', 'preserve-only', blockers)
  stageResults.envGuard = blockers.length === checkpoint

  checkpoint = blockers.length
  validateProjectAudienceRecord(entries, blockers)
  validateAuthoritativeDevelopmentRecord(entries, authoritativeRecord, blockers)
  stageResults.contractRecord = blockers.length === checkpoint

  checkpoint = blockers.length
  const patArtifact = inspectDevelopmentPatArtifact({
    approvedEnvFile,
    entries,
    authoritativeRecord,
    blockers,
  })
  stageResults.patArtifact = blockers.length === checkpoint

  const healthChecks = await Promise.all([
    probeHttp({ url: 'http://127.0.0.1:3001/health', requireHealthyBodyStatus: true }),
    probeHttp({
      url: 'http://auth.cauppo.localhost/ui/v2/login/healthy',
      requireHealthyBodyStatus: true,
    }),
    probeHttp({ url: 'http://auth.cauppo.localhost/ui/console' }),
    probeHttp({ url: 'http://app.cauppo.localhost/health', requireHealthyBodyStatus: true }),
  ])

  for (const check of healthChecks) {
    if (!check.ok) {
      addBlocker(
        blockers,
        `Development restart probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  stageResults.stackHealth = healthChecks.every((check) => check.ok)

  const loginPageProbe = await probeHttp({ url: 'http://app.cauppo.localhost/login' })

  if (!loginPageProbe.ok) {
    addBlocker(
      blockers,
      `Development browser-entry probe ${loginPageProbe.method} ${loginPageProbe.url} returned ${loginPageProbe.status}${loginPageProbe.bodySummary ? ` with ${loginPageProbe.bodySummary}` : ''}.`,
    )
  }

  stageResults.browserEntry = loginPageProbe.ok

  const redirectUri = new URL('/auth/callback', entries.FRONTEND_VITE_PUBLIC_APP_URL).toString()
  const authorizeProbe = await probeHttp({
    url: `http://auth.cauppo.localhost/oauth/v2/authorize?client_id=${encodeURIComponent(entries.FRONTEND_VITE_ZITADEL_CLIENT_ID ?? '')}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(`openid profile email offline_access ${entries.FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE ?? ''}`)}`,
    acceptableStatuses: [302, 303],
    redirect: 'manual',
  })

  if (!authorizeProbe.ok) {
    addBlocker(
      blockers,
      `Development authorize probe ${authorizeProbe.method} ${authorizeProbe.url} returned ${authorizeProbe.status}${authorizeProbe.bodySummary ? ` with ${authorizeProbe.bodySummary}` : ''}.`,
    )
  } else if (
    typeof authorizeProbe.location !== 'string' ||
    !authorizeProbe.location.includes('/ui/v2/login')
  ) {
    addBlocker(
      blockers,
      [
        'Development authorize probe must redirect into the current login flow.',
        `Received Location ${authorizeProbe.location ?? '<missing>'}.`,
      ].join(' '),
    )
  }

  stageResults.currentContractAuthorize =
    authorizeProbe.ok &&
    typeof authorizeProbe.location === 'string' &&
    authorizeProbe.location.includes('/ui/v2/login')

  stageResults.developmentRestartDurability =
    stageResults.envGuard &&
    stageResults.contractRecord &&
    stageResults.patArtifact &&
    stageResults.stackHealth &&
    stageResults.browserEntry &&
    stageResults.currentContractAuthorize

  const payload = buildProofFilePayload({
    kind: developmentRestartProofKind,
    readyStatus: 'development-restart-durable',
    envSource: 'development-restart',
    approvedEnvFile,
    blockers,
    checks: {
      authoritativeRecord,
      patArtifact,
      healthChecks,
      loginPageProbe,
      authorizeProbe,
    },
    stageResults,
    checkedAt,
  })

  writeProofFile(proofFilePath, payload)

  if (blockers.length > 0) {
    throw new Error(blockers.join('\n'))
  }

  return payload
}

async function ensureIsolatedTestProof({
  approvedEnvFile,
  authoritativeAuthRecordFile,
  ownerIdentityRecordFile,
  proofFilePath,
  recoveryMetadataFile,
  recoveredPatFile,
  recoveredZitadelDatabaseBackupFile,
  requireRecoveryBundle = false,
  kind,
  readyStatus,
  envSource,
}) {
  const entries = parseDotEnv(approvedEnvFile)
  const developmentEntries = parseDotEnv(resolve(dirname(approvedEnvFile), '.env.development'))
  const authoritativeRecord = loadAuthoritativeIsolatedTestRecord(authoritativeAuthRecordFile)
  const ownerIdentityRecord = parseJsonFile(ownerIdentityRecordFile)
  const blockers = []
  const checkedAt = new Date().toISOString()
  const authDirectoryPath = resolve(dirname(approvedEnvFile), '..', 'frontend', 'e2e', '.auth')
  const sprint18Phase4ProofEnabled = process.env.CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_PROOF === 'true'

  const stageResults = {
    envGuard: true,
    legacyOnlyProofBoundary: true,
    isolatedRestartDurability: false,
    developmentReuseRejection: false,
    sharedOccupancyRejection: false,
    stackHealth: false,
    traefikRoutes: false,
    browserEntry: false,
    authRecord: false,
    persistedAuthState: false,
    recoveryDrill: true,
    isolatedState: false,
    realAuthLogin: false,
    realAuthSelectedRole: false,
  }

  expectEnv(entries, 'CAUPPO_ENV', 'test', blockers)
  expectEnv(entries, 'NODE_ENV', 'test', blockers)
  expectEnv(entries, 'CAUPPO_ENV_PROVENANCE', 'isolated-test', blockers)
  expectEnv(entries, 'CAUPPO_TEST_ENV_APPROVED', 'true', blockers)
  expectEnv(entries, 'FRONTEND_VITE_APP_ENV', 'test', blockers)

  stageResults.envGuard = blockers.length === 0

  let checkpoint = blockers.length
  if (sprint18Phase4ProofEnabled) {
    for (const issue of validateSprint18Phase4ProofEnv()) {
      addBlocker(blockers, issue)
    }
  }
  stageResults.legacyOnlyProofBoundary = blockers.length === checkpoint

  checkpoint = blockers.length
  const isolatedRestartContract = validateIsolatedRestartContract({
    entries,
    authoritativeRecord,
    blockers,
  })
  stageResults.isolatedRestartDurability = blockers.length === checkpoint

  checkpoint = blockers.length
  const developmentReuseChecks = validateDevelopmentReuseRejection({
    entries,
    developmentEntries,
    blockers,
  })
  stageResults.developmentReuseRejection = blockers.length === checkpoint

  checkpoint = blockers.length
  const sharedOccupancyChecks = validateSharedOccupancyRejection({
    entries,
    developmentEntries,
    blockers,
  })
  stageResults.sharedOccupancyRejection = blockers.length === checkpoint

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
      addBlocker(
        blockers,
        `Health probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  stageResults.stackHealth = healthChecks.every((check) => check.ok)

  const routeChecks = await Promise.all([
    probeHttp({ url: 'http://app.cauppo.localhost/login' }),
    probeHttp({ url: 'http://auth.cauppo.localhost/ui/v2/login/healthy' }),
  ])

  for (const check of routeChecks) {
    if (!check.ok) {
      addBlocker(
        blockers,
        `Traefik route probe ${check.method} ${check.url} returned ${check.status}${check.bodySummary ? ` with ${check.bodySummary}` : ''}.`,
      )
    }
  }

  stageResults.traefikRoutes = routeChecks.every((check) => check.ok)
  stageResults.browserEntry = routeChecks.some(
    (check) => check.url === 'http://app.cauppo.localhost/login' && check.ok,
  )

  validateOwnerIdentity(entries, ownerIdentityRecord, blockers)
  validateAuthRecord(entries, blockers)
  validateAuthoritativeAuthRecord(entries, authoritativeRecord, blockers)
  const persistedAuthStateChecks = validatePersistedAuthStateFiles({
    authDirectoryPath,
    entries,
    blockers,
  })
  stageResults.authRecord = !blockers.some(
    (message) =>
      message.includes('USER_SERVICE_ZITADEL_MANAGEMENT_CLIENT_ID') ||
      message.includes('docs/setup.md isolated-test') ||
      message.includes('user-service/tests/fixtures/test-owner-bootstrap.json') ||
      message.includes('OWNER_E2E_') ||
      message.includes('FRONTEND_VITE_ZITADEL_'),
  )
  stageResults.persistedAuthState = persistedAuthStateChecks.every(
    (check) => check.ok || check.ignored,
  )
  checkpoint = blockers.length
  const recoveryBundle = validateRecoveryBundle({
    entries,
    authoritativeRecord,
    blockers,
    recoveryMetadataFile,
    recoveredPatFile,
    recoveredZitadelDatabaseBackupFile,
    required: requireRecoveryBundle,
  })
  stageResults.recoveryDrill = blockers.length === checkpoint
  stageResults.browserEntry =
    routeChecks.some((check) => check.url === 'http://app.cauppo.localhost/login' && check.ok) &&
    stageResults.isolatedRestartDurability &&
    stageResults.developmentReuseRejection &&
    stageResults.sharedOccupancyRejection &&
    stageResults.authRecord &&
    stageResults.persistedAuthState

  let loginProbe = null
  let selectRoleProbe = null
  let selectedRoleIdentity = null

  if (recoveryBundle.ok) {
    loginProbe = await probeHttp({
      url: 'http://api.cauppo.localhost/v1/auth/login',
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        email: entries.OWNER_E2E_EMAIL,
        password: entries.OWNER_E2E_PASSWORD,
      }),
      acceptableStatuses: [200],
    })

    if (!loginProbe.ok) {
      addBlocker(blockers, buildStateLossBlocker(entries, authoritativeRecord, loginProbe))
    }

    const loginBody = isRecord(loginProbe.bodyJson) ? loginProbe.bodyJson : null
    const loginRoles = Array.isArray(loginBody?.roles)
      ? loginBody.roles.filter((value) => isRecord(value))
      : []
    const ownerRole = loginRoles.find((role) => role.role === 'OWNER') ?? null
    const tempToken = typeof loginBody?.tempToken === 'string' ? loginBody.tempToken : null
    const ownerRoleId = typeof ownerRole?.roleId === 'string' ? ownerRole.roleId : null

    if (loginProbe.ok && tempToken === null) {
      addBlocker(
        blockers,
        'The live isolated-test login preflight returned 200 but did not include a tempToken for the selected-role handoff.',
      )
    }

    if (loginProbe.ok && ownerRoleId === null) {
      addBlocker(
        blockers,
        'The live isolated-test login preflight returned 200 but did not expose an OWNER roleId for the selected-role handoff.',
      )
    }

    const loginReadyForSelectedRole = loginProbe.ok && tempToken !== null && ownerRoleId !== null

    stageResults.isolatedState = loginReadyForSelectedRole
    stageResults.realAuthLogin = loginReadyForSelectedRole

    if (loginReadyForSelectedRole) {
      selectRoleProbe = await probeHttp({
        url: 'http://api.cauppo.localhost/v1/auth/select-role',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${tempToken}`,
        },
        body: JSON.stringify({
          roleId: ownerRoleId,
        }),
        acceptableStatuses: [200],
      })

      if (!selectRoleProbe.ok) {
        addBlocker(
          blockers,
          `Selected-role probe ${selectRoleProbe.method} ${selectRoleProbe.url} returned ${selectRoleProbe.status}${selectRoleProbe.bodySummary ? ` with ${selectRoleProbe.bodySummary}` : ''}.`,
        )
      }

      const selectRoleBody = isRecord(selectRoleProbe.bodyJson) ? selectRoleProbe.bodyJson : null
      const selectedRoleAccessToken =
        typeof selectRoleBody?.accessToken === 'string' ? selectRoleBody.accessToken : null

      if (selectRoleProbe.ok && selectedRoleAccessToken === null) {
        addBlocker(
          blockers,
          'The live isolated-test selected-role preflight returned 200 but did not include an accessToken for the owner session boundary.',
        )
      }

      if (selectedRoleAccessToken !== null) {
        selectedRoleIdentity = parseSelectedRoleIdentity({
          accessToken: selectedRoleAccessToken,
          selectedRoleResponse: selectRoleBody,
        })
      }

      if (selectRoleProbe.ok && selectedRoleIdentity === null) {
        addBlocker(
          blockers,
          'The live isolated-test selected-role preflight returned a bearer, but the owner session boundary did not expose the required roleId, role, contextId, contextType, and contextName claims.',
        )
      }

      if (selectedRoleIdentity !== null) {
        if (selectedRoleIdentity.roleId !== entries.OWNER_E2E_OWNER_ROLE_ID) {
          addBlocker(
            blockers,
            `Selected-role bearer roleId must match OWNER_E2E_OWNER_ROLE_ID=${entries.OWNER_E2E_OWNER_ROLE_ID}; received ${selectedRoleIdentity.roleId}.`,
          )
        }

        if (selectedRoleIdentity.role !== 'OWNER') {
          addBlocker(
            blockers,
            `Selected-role bearer role must remain OWNER at the owner session boundary; received ${selectedRoleIdentity.role}.`,
          )
        }

        if (selectedRoleIdentity.contextId !== entries.OWNER_E2E_ORGANIZATION_ID) {
          addBlocker(
            blockers,
            `Selected-role bearer contextId must match OWNER_E2E_ORGANIZATION_ID=${entries.OWNER_E2E_ORGANIZATION_ID}; received ${selectedRoleIdentity.contextId}.`,
          )
        }

        if (selectedRoleIdentity.contextType !== 'ORGANIZATION') {
          addBlocker(
            blockers,
            `Selected-role bearer contextType must remain ORGANIZATION at the owner session boundary; received ${selectedRoleIdentity.contextType}.`,
          )
        }

        if (selectedRoleIdentity.contextName !== entries.OWNER_E2E_ORGANIZATION_NAME) {
          addBlocker(
            blockers,
            `Selected-role bearer contextName must match OWNER_E2E_ORGANIZATION_NAME=${entries.OWNER_E2E_ORGANIZATION_NAME}; received ${selectedRoleIdentity.contextName}.`,
          )
        }
      }

      stageResults.realAuthSelectedRole =
        selectRoleProbe.ok &&
        selectedRoleIdentity !== null &&
        !blockers.some((message) => message.startsWith('Selected-role bearer ')) &&
        !blockers.includes(
          'The live isolated-test selected-role preflight returned a bearer, but the owner session boundary did not expose the required roleId, role, contextId, contextType, and contextName claims.',
        ) &&
        !blockers.includes(
          'The live isolated-test selected-role preflight returned 200 but did not include an accessToken for the owner session boundary.',
        )
    }
  }

  const payload = buildProofFilePayload({
    kind,
    readyStatus,
    envSource,
    approvedEnvFile,
    blockers,
    checks: {
      authoritativeRecord,
      isolatedRestartContract,
      developmentReuseChecks,
      sharedOccupancyChecks,
      healthChecks,
      routeChecks,
      persistedAuthStateChecks,
      recoveryBundle: recoveryBundle.details,
      ...(loginProbe === null ? {} : { loginProbe }),
      ...(selectRoleProbe === null ? {} : { selectRoleProbe }),
      ...(selectedRoleIdentity === null ? {} : { selectedRoleIdentity }),
    },
    stageResults,
    checkedAt,
    proofPolicy: sprint18Phase4ProofEnabled ? resolveSprint18Phase4ComposeProofPolicy() : undefined,
  })

  writeProofFile(proofFilePath, payload)

  if (blockers.length > 0) {
    throw new Error(blockers.join('\n'))
  }

  return payload
}

/** @param {ComposeRunwayInputs} options */
export async function ensureComposeBackedPlaywrightRunway({
  approvedEnvFile,
  authoritativeAuthRecordFile,
  ownerIdentityRecordFile,
  proofFilePath,
  recoveryMetadataFile,
  recoveredPatFile,
  recoveredZitadelDatabaseBackupFile,
}) {
  return ensureIsolatedTestProof({
    approvedEnvFile,
    authoritativeAuthRecordFile,
    ownerIdentityRecordFile,
    proofFilePath,
    recoveryMetadataFile,
    recoveredPatFile,
    recoveredZitadelDatabaseBackupFile,
    kind: composeRunwayProofKind,
    readyStatus: 'ready-for-playwright',
    envSource: 'compose',
  })
}

/** @param {ComposeRunwayInputs} options */
export async function ensureIsolatedTestRestartDurabilityProof({
  approvedEnvFile,
  authoritativeAuthRecordFile,
  ownerIdentityRecordFile,
  proofFilePath,
}) {
  return ensureIsolatedTestProof({
    approvedEnvFile,
    authoritativeAuthRecordFile,
    ownerIdentityRecordFile,
    proofFilePath,
    kind: isolatedTestRestartProofKind,
    readyStatus: 'isolated-test-restart-durable',
    envSource: 'isolated-test-restart',
  })
}

/** @param {IsolatedTestRecoveryDrillProofInputs} options */
export async function ensureIsolatedTestRecoveryDrillProof({
  approvedEnvFile,
  authoritativeAuthRecordFile,
  ownerIdentityRecordFile,
  proofFilePath,
  recoveryMetadataFile,
  recoveredPatFile,
  recoveredZitadelDatabaseBackupFile,
}) {
  return ensureIsolatedTestProof({
    approvedEnvFile,
    authoritativeAuthRecordFile,
    ownerIdentityRecordFile,
    proofFilePath,
    recoveryMetadataFile,
    recoveredPatFile,
    recoveredZitadelDatabaseBackupFile,
    requireRecoveryBundle: true,
    kind: isolatedTestRecoveryDrillProofKind,
    readyStatus: 'isolated-test-recovery-drill-validated',
    envSource: 'isolated-test-recovery-drill',
  })
}

export function resolveComposeRunwayInputs(repoRoot, proofFilePath) {
  return {
    approvedEnvFile: resolve(repoRoot, 'envs', '.env.test'),
    authoritativeAuthRecordFile: resolve(repoRoot, 'docs', 'setup.md'),
    ownerIdentityRecordFile: resolve(
      repoRoot,
      'user-service',
      'tests',
      'fixtures',
      'test-owner-bootstrap.json',
    ),
    proofFilePath,
  }
}

export function resolveIsolatedTestRestartProofInputs(repoRoot, proofFilePath) {
  return resolveComposeRunwayInputs(repoRoot, proofFilePath)
}

export function resolveIsolatedTestRecoveryDrillProofInputs(
  repoRoot,
  proofFilePath,
  recoveryMetadataFile,
  recoveredPatFile,
  recoveredZitadelDatabaseBackupFile,
) {
  return {
    ...resolveComposeRunwayInputs(repoRoot, proofFilePath),
    ...(typeof recoveryMetadataFile === 'string' && recoveryMetadataFile.length > 0
      ? { recoveryMetadataFile: resolve(process.cwd(), recoveryMetadataFile) }
      : {}),
    ...(typeof recoveredPatFile === 'string' && recoveredPatFile.length > 0
      ? { recoveredPatFile: resolve(process.cwd(), recoveredPatFile) }
      : {}),
    ...(typeof recoveredZitadelDatabaseBackupFile === 'string' &&
    recoveredZitadelDatabaseBackupFile.length > 0
      ? {
          recoveredZitadelDatabaseBackupFile: resolve(
            process.cwd(),
            recoveredZitadelDatabaseBackupFile,
          ),
        }
      : {}),
  }
}

export function resolveDevelopmentRestartProofInputs(repoRoot, proofFilePath) {
  return {
    approvedEnvFile: resolve(repoRoot, 'envs', '.env.development'),
    authoritativeAuthRecordFile: resolve(repoRoot, 'docs', 'setup.md'),
    proofFilePath,
  }
}

const currentFilePath = fileURLToPath(import.meta.url)

if (process.argv[1] && resolve(process.argv[1]) === currentFilePath) {
  const repoRoot = resolve(dirname(currentFilePath), '..', '..')
  const supportedModes = new Set([
    'compose-backed',
    'development-restart-durability',
    'isolated-test-restart-durability',
    'isolated-test-recovery-drill',
  ])
  const requestedMode = supportedModes.has(process.argv[2]) ? process.argv[2] : 'compose-backed'
  const requestedProofPath = supportedModes.has(process.argv[2]) ? process.argv[3] : process.argv[2]
  const recoveryMetadataFile =
    requestedMode === 'isolated-test-recovery-drill' ? process.argv[4] : undefined
  const recoveredPatFile =
    requestedMode === 'isolated-test-recovery-drill' ? process.argv[5] : undefined
  const recoveredZitadelDatabaseBackupFile =
    requestedMode === 'isolated-test-recovery-drill' ? process.argv[6] : undefined
  const proofFilePath = requestedProofPath
    ? resolve(process.cwd(), requestedProofPath)
    : requestedMode === 'development-restart-durability'
      ? resolve(repoRoot, 'tmp-development-restart-durability-proof.json')
      : requestedMode === 'isolated-test-restart-durability'
        ? resolve(repoRoot, 'tmp-isolated-test-restart-durability-proof.json')
        : requestedMode === 'isolated-test-recovery-drill'
          ? resolve(repoRoot, 'tmp-isolated-test-recovery-drill-proof.json')
          : resolve(repoRoot, 'tmp-compose-e2e-sequencing-proof.json')

  try {
    const payload =
      requestedMode === 'development-restart-durability'
        ? await ensureDevelopmentRestartDurabilityProof(
            resolveDevelopmentRestartProofInputs(repoRoot, proofFilePath),
          )
        : requestedMode === 'isolated-test-restart-durability'
          ? await ensureIsolatedTestRestartDurabilityProof(
              resolveIsolatedTestRestartProofInputs(repoRoot, proofFilePath),
            )
          : requestedMode === 'isolated-test-recovery-drill'
            ? await ensureIsolatedTestRecoveryDrillProof(
                resolveIsolatedTestRecoveryDrillProofInputs(
                  repoRoot,
                  proofFilePath,
                  recoveryMetadataFile,
                  recoveredPatFile,
                  recoveredZitadelDatabaseBackupFile,
                ),
              )
            : await ensureComposeBackedPlaywrightRunway(
                resolveComposeRunwayInputs(repoRoot, proofFilePath),
              )

    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    process.stderr.write(`${message}\n`)
    process.exitCode = 1
  }
}
