// @vitest-environment node

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const composeEnvFile = resolve(repoRoot, 'envs', '.env.ci')
const dockerExecutable = process.platform === 'win32' ? 'docker.exe' : 'docker'
const commandTimeoutMs = 120_000
const bootstrapPollTimeoutMs = 60_000
const requiredSchemaDatabases = ['cauppo_users_test', 'cauppo_feedback_test'] as const

const deferredSchemaDatabases = [
  'cauppo_menu_test',
  'cauppo_orders_test',
  'cauppo_analytics_test',
  'cauppo_analytics_read_test',
] as const

const schemaDatabases = [...requiredSchemaDatabases, ...deferredSchemaDatabases] as const
const composeHookTimeoutMs = 300_000

function parseDotEnv(envFilePath: string) {
  const entries: Record<string, string> = {}

  for (const rawLine of readFileSync(envFilePath, 'utf8').split(/\r?\n/)) {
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

function requireComposeEnvValue(values: Record<string, string>, key: string) {
  const value = values[key]

  if (!value) {
    throw new Error(`Missing required compose env value ${key} in ${composeEnvFile}.`)
  }

  return value
}

const composeEnv = parseDotEnv(composeEnvFile)
const composeProjectName = requireComposeEnvValue(composeEnv, 'COMPOSE_PROJECT_NAME')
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

type SchemaDatabase = (typeof schemaDatabases)[number]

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
  const startedAt = Date.now()

  while (Date.now() - startedAt < bootstrapPollTimeoutMs) {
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

async function waitForPostgres() {
  const startedAt = Date.now()

  while (Date.now() - startedAt < bootstrapPollTimeoutMs) {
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
    'Timed out waiting for postgres to become ready in the compose-backed test bootstrap.',
  )
}

function getPublicTableCount(databaseName: SchemaDatabase) {
  const query = [
    'SELECT COUNT(*)::int',
    'FROM information_schema.tables',
    "WHERE table_schema = 'public'",
    "  AND table_type = 'BASE TABLE';",
  ].join(' ')

  const result = runCompose([
    'exec',
    '-T',
    'postgres',
    'psql',
    '-U',
    'postgres',
    '-d',
    databaseName,
    '-At',
    '-c',
    query,
  ])
  return Number.parseInt(result.stdout.trim(), 10)
}

function readSchemaCounts() {
  return Object.fromEntries(
    schemaDatabases.map((databaseName) => [databaseName, getPublicTableCount(databaseName)]),
  ) as Record<SchemaDatabase, number>
}

function formatCounts(
  databases: readonly SchemaDatabase[],
  counts: Record<SchemaDatabase, number>,
) {
  return databases.map((databaseName) => `${databaseName}=${counts[databaseName]}`).join(', ')
}

beforeAll(async () => {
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
  runCompose(['up', '-d', 'postgres'])
  await waitForPostgres()
  runCompose(['run', '--rm', '--no-deps', 'user-service-db-init'])
  runCompose(['run', '--rm', '--no-deps', 'feedback-service-db-init'])
}, composeHookTimeoutMs)

afterAll(() => {
  runCompose(['down', '-v', '--remove-orphans'], { allowFailure: true })
}, composeHookTimeoutMs)

describe('compose-backed TEST bootstrap', () => {
  it(
    'migrates the TS-backed _test databases before app services or browser harnesses run while feedback-service-db-init remains the control-path model',
    () => {
      const counts = readSchemaCounts()

      expect(counts.cauppo_feedback_test).toBeGreaterThan(0)
      expect(counts.cauppo_users_test).toBeGreaterThan(0)

      const missingSchemaDatabases = requiredSchemaDatabases.filter(
        (databaseName) => counts[databaseName] === 0,
      )

      if (missingSchemaDatabases.length > 0) {
        throw new Error(
          [
            'Compose-backed TEST bootstrap left required TS-backed _test databases without migrated application tables.',
            `Missing schemas: ${missingSchemaDatabases.join(', ')}`,
            `Observed TS-backed table counts: ${formatCounts(requiredSchemaDatabases, counts)}`,
            `Observed deferred Go-service table counts: ${formatCounts(deferredSchemaDatabases, counts)}`,
            'Triage expectation: feedback-service-db-init is the control-path model, user-service must match it in repo-root bootstrap, and the remaining Go-service schema-init coverage stays deferred to subtask 2.3.',
          ].join('\n'),
        )
      }
    },
    commandTimeoutMs,
  )
})
