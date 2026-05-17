import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

type ApprovedEnvFile = {
  relativePath?: string
  provenance?: string
}

type EvidenceSlice = {
  surfaceKeys?: string[]
}

type FinalModelDurabilityManifest = {
  kind?: string
  approvedEnvFiles?: {
    development?: ApprovedEnvFile
    isolatedTest?: ApprovedEnvFile
  }
  isolatedTestProvenance?: {
    hostRunAndComposeUseSameApprovedEnv?: boolean
    borrowedDevelopmentAuthInputsDetected?: boolean
    normalStopStartCyclePreserved?: boolean
  }
  developmentHealth?: {
    normalStopStartCyclePreserved?: boolean
    borrowedIsolatedTestAuthStateDetected?: boolean
    checkedSurfaces?: string[]
  }
  restartDurability?: {
    normalStopStartCycle?: {
      isolatedTestProvenancePreserved?: boolean
      developmentHealthPreserved?: boolean
      noZitadelStateLossDetected?: boolean
    }
  }
  evidence?: {
    frontend?: EvidenceSlice
  }
  blockers?: unknown[]
}

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(currentDirectory, '../../../../')
const evidencePath = resolve(repoRoot, 'tmp-sprint20-task-2-final-model-durability.json')
const frontendSlicePath = resolve(
  repoRoot,
  'frontend/tests/fixtures/final-model-durability-evidence.manifest.json',
)
const developmentEnvPath = resolve(repoRoot, 'envs/.env.development')
const isolatedTestEnvPath = resolve(repoRoot, 'envs/.env.test')

const parseEnvFile = (filePath: string) => {
  const values: Record<string, string> = {}

  for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/u)) {
    const line = rawLine.trim()

    if (!line || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')

    if (separatorIndex === -1) {
      continue
    }

    const key = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim()

    values[key] = value
  }

  return values
}

const readJsonFile = <T>(filePath: string) => JSON.parse(readFileSync(filePath, 'utf8')) as T

const readDurabilityEvidence = (): FinalModelDurabilityManifest => {
  if (!existsSync(evidencePath)) {
    throw new Error(
      `Missing final-model durability evidence manifest at ${evidencePath}. Sprint 20 Task 2.3 must publish explicit normal stop/start evidence before subtask 2.1 can turn green.`,
    )
  }

  return readJsonFile<FinalModelDurabilityManifest>(evidencePath)
}

const assertApprovedEnvPair = () => {
  const developmentEnv = parseEnvFile(developmentEnvPath)
  const isolatedTestEnv = parseEnvFile(isolatedTestEnvPath)

  expect(developmentEnv.CAUPPO_ENV_PROVENANCE).toBe('development')
  expect(isolatedTestEnv.CAUPPO_ENV_PROVENANCE).toBe('isolated-test')
  expect(developmentEnv.CAUPPO_ENV_PROVENANCE).not.toBe(isolatedTestEnv.CAUPPO_ENV_PROVENANCE)
}

describe('Final-model durability consumer contract - frontend environment safety', () => {
  it('red: requires explicit isolated-test provenance durability evidence after a normal stop/start cycle', () => {
    assertApprovedEnvPair()

    const frontendSlice = readJsonFile<EvidenceSlice>(frontendSlicePath)

    expect(frontendSlice.surfaceKeys).toEqual(
      expect.arrayContaining([
        'docker compose --env-file envs/.env.test up -d --wait',
        'docker compose --env-file envs/.env.test down',
        'GET /v1/auth/active-role',
        'app.cauppo.localhost/login',
      ]),
    )

    const manifest = readDurabilityEvidence()

    expect(manifest.kind).toBe('cauppo-final-model-durability-evidence')
    expect(manifest.approvedEnvFiles?.isolatedTest).toEqual(
      expect.objectContaining({
        relativePath: 'envs/.env.test',
        provenance: 'isolated-test',
      }),
    )
    expect(manifest.isolatedTestProvenance).toEqual(
      expect.objectContaining({
        hostRunAndComposeUseSameApprovedEnv: true,
        borrowedDevelopmentAuthInputsDetected: false,
        normalStopStartCyclePreserved: true,
      }),
    )
    expect(manifest.restartDurability?.normalStopStartCycle).toEqual(
      expect.objectContaining({
        isolatedTestProvenancePreserved: true,
      }),
    )
    expect(manifest.blockers ?? []).toEqual([])
  })

  it('red: requires explicit development-health evidence that normal stop/start cycles do not borrow isolated-test auth state', () => {
    assertApprovedEnvPair()

    const manifest = readDurabilityEvidence()

    expect(manifest.kind).toBe('cauppo-final-model-durability-evidence')
    expect(manifest.approvedEnvFiles?.development).toEqual(
      expect.objectContaining({
        relativePath: 'envs/.env.development',
        provenance: 'development',
      }),
    )
    expect(manifest.developmentHealth).toEqual(
      expect.objectContaining({
        normalStopStartCyclePreserved: true,
        borrowedIsolatedTestAuthStateDetected: false,
      }),
    )
    expect(manifest.developmentHealth?.checkedSurfaces).toEqual(
      expect.arrayContaining([
        'docker compose --env-file envs/.env.development up -d --wait',
        'frontend login entry',
      ]),
    )
    expect(manifest.restartDurability?.normalStopStartCycle).toEqual(
      expect.objectContaining({
        developmentHealthPreserved: true,
      }),
    )
    expect(manifest.blockers ?? []).toEqual([])
  })
})
