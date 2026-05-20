import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { readSprint32AlignedAcceptedManagerMetadata } from './sprint32-all-issues-fixtures.js'

const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(currentDirectory, '..', '..')
const analyticsServiceRoot = path.resolve(repoRoot, 'analytics-service')

function normalizeHostRunDsn(rawDsn: string | undefined) {
  if (!rawDsn) {
    return rawDsn
  }

  const parsed = new URL(rawDsn)
  const normalizedHost = !parsed.hostname || parsed.hostname === 'postgres' ? '127.0.0.1' : parsed.hostname
  const normalizedPort = parsed.port || '5432'

  parsed.hostname = normalizedHost
  parsed.port = normalizedPort
  parsed.searchParams.set('sslmode', 'disable')

  return parsed.toString()
}

function normalizeHostRunUrl(rawUrl: string | undefined, fallbackPort: string) {
  if (!rawUrl) {
    return rawUrl
  }

  const parsed = new URL(rawUrl)
  const normalizedHost =
    !parsed.hostname || ['postgres', 'user-service', 'menu-service'].includes(parsed.hostname)
      ? '127.0.0.1'
      : parsed.hostname
  const normalizedPort = parsed.port || fallbackPort

  parsed.hostname = normalizedHost
  parsed.port = normalizedPort

  return parsed.toString()
}

function buildNormalizedHostRunEnv() {
  return {
    ...process.env,
    ANALYTICS_SERVICE_DATABASE_URL: normalizeHostRunDsn(process.env.ANALYTICS_SERVICE_DATABASE_URL),
    ANALYTICS_SERVICE_ANALYTICS_READ_REPLICA_URL: normalizeHostRunDsn(
      process.env.ANALYTICS_SERVICE_ANALYTICS_READ_REPLICA_URL,
    ),
    USER_SERVICE_DATABASE_URL: normalizeHostRunDsn(process.env.USER_SERVICE_DATABASE_URL),
    ANALYTICS_SERVICE_USER_SERVICE_INTERNAL_URL: normalizeHostRunUrl(
      process.env.ANALYTICS_SERVICE_USER_SERVICE_INTERNAL_URL,
      process.env.CAUPPO_HOST_PORT_USER_SERVICE ?? '3001',
    ),
  }
}

export function repairAndSyncSprint32AnalyticsReplica() {
  const normalizedEnv = buildNormalizedHostRunEnv()
  const alignedManagerMetadata = readSprint32AlignedAcceptedManagerMetadata()

  if (alignedManagerMetadata?.restaurantId) {
    execFileSync('go', ['run', './cmd/projection-repair', alignedManagerMetadata.restaurantId], {
      cwd: analyticsServiceRoot,
      env: normalizedEnv,
      stdio: 'pipe',
      timeout: 120_000,
    })
  }

  execFileSync('go', ['run', './cmd/replica-sync'], {
    cwd: analyticsServiceRoot,
    env: normalizedEnv,
    stdio: 'pipe',
    timeout: 120_000,
  })
}

export function syncSprint32AnalyticsReplica() {
  const normalizedEnv = buildNormalizedHostRunEnv()
  execFileSync('go', ['run', './cmd/replica-sync'], {
    cwd: analyticsServiceRoot,
    env: normalizedEnv,
    stdio: 'pipe',
    timeout: 120_000,
  })
}
