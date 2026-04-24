// @vitest-environment node

import fs from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const harnessModuleUrl = pathToFileURL(resolve(frontendRoot, 'e2e', 'test-env.js')).href
const trackedEnvKeys = [
  'CAUPPO_ENV',
  'NODE_ENV',
  'CAUPPO_ENV_PROVENANCE',
  'CAUPPO_TEST_ENV_APPROVED',
  'FRONTEND_VITE_APP_ENV',
  'FRONTEND_VITE_ZITADEL_CLIENT_ID',
  'FRONTEND_VITE_ZITADEL_PROJECT_ID',
  'FRONTEND_VITE_ZITADEL_AUDIENCE',
  'FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE',
  'PLAYWRIGHT_BASE_URL',
]
const originalEnv = new Map(trackedEnvKeys.map((key) => [key, process.env[key]]))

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

function loadApprovedEntries() {
  return parseDotEnv(resolve(repoRoot, 'envs', '.env.test'))
}

const isolatedTestEntries = loadApprovedEntries()

function restoreTrackedEnv() {
  for (const key of trackedEnvKeys) {
    const originalValue = originalEnv.get(key)

    if (originalValue === undefined) {
      delete process.env[key]
      continue
    }

    process.env[key] = originalValue
  }
}

function seedHarnessProcessEnv(entries: Record<string, string>) {
  process.env.CAUPPO_ENV = entries.CAUPPO_ENV
  process.env.NODE_ENV = entries.NODE_ENV
  process.env.CAUPPO_ENV_PROVENANCE = entries.CAUPPO_ENV_PROVENANCE
  process.env.CAUPPO_TEST_ENV_APPROVED = entries.CAUPPO_TEST_ENV_APPROVED
  process.env.FRONTEND_VITE_APP_ENV = entries.FRONTEND_VITE_APP_ENV
  process.env.FRONTEND_VITE_ZITADEL_CLIENT_ID = entries.FRONTEND_VITE_ZITADEL_CLIENT_ID
  process.env.FRONTEND_VITE_ZITADEL_PROJECT_ID = entries.FRONTEND_VITE_ZITADEL_PROJECT_ID
  process.env.FRONTEND_VITE_ZITADEL_AUDIENCE = entries.FRONTEND_VITE_ZITADEL_AUDIENCE
  process.env.FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE = entries.FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE
  process.env.PLAYWRIGHT_BASE_URL = entries.FRONTEND_VITE_PUBLIC_APP_URL
}

async function importHarness(cacheKey: string) {
  return import(`${harnessModuleUrl}?case=${cacheKey}`)
}

afterEach(() => {
  restoreTrackedEnv()
})

describe('playwright harness env isolation', () => {
  it('fails closed when envs/.env.test still carries an incomplete isolated-test auth record', async () => {
    seedHarnessProcessEnv(isolatedTestEntries)

    await expect(importHarness('isolated-test-incomplete-auth-record')).rejects.toThrow(
      'Approved isolated-test auth record is incomplete.',
    )
  })

  it('keeps the incomplete isolated-test auth record blocker visible before stale inherited auth ids are evaluated', async () => {
    seedHarnessProcessEnv(isolatedTestEntries)
    process.env.FRONTEND_VITE_ZITADEL_CLIENT_ID = '367994085170020360'
    process.env.FRONTEND_VITE_ZITADEL_PROJECT_ID = '367994085170020361'
    process.env.FRONTEND_VITE_ZITADEL_AUDIENCE = '367994085170020361'
    process.env.FRONTEND_VITE_ZITADEL_AUDIENCE_SCOPE =
      'urn:zitadel:iam:org:project:id:367994085170020361:aud'

    await expect(importHarness('isolated-test-rejects-stale-auth-ids')).rejects.toThrow(
      'Approved isolated-test auth record is incomplete.',
    )
  })

  it('keeps the incomplete isolated-test auth record blocker visible before unsafe provenance is evaluated', async () => {
    seedHarnessProcessEnv(isolatedTestEntries)
    process.env.CAUPPO_ENV_PROVENANCE = 'unsafe-host'

    await expect(importHarness('isolated-test-rejects-unsafe')).rejects.toThrow(
      'Approved isolated-test auth record is incomplete.',
    )
  })
})
