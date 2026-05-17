import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

type PointInTimeEvidence = {
  observedAt?: string
  sourcePath?: string
  sourcePresent?: boolean
}

type EvidenceSlice = {
  surfaceKeys?: string[]
  unresolvedMismatchCount?: number
  legacyOnlyRequestCount?: number
}

type GateBCutoffManifest = {
  kind?: string
  pointInTimeEvidence?: PointInTimeEvidence
  evidence?: {
    frontend?: EvidenceSlice
  }
  gateB?: {
    readinessRule?: string
    entryVerdict?: string
    cutoverAuthorized?: boolean
  }
  blockers?: unknown[]
}

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(currentDirectory, '../../../../')
const cutoffEvidencePath = resolve(repoRoot, 'tmp-gate-b-cutoff-certification.json')

const readCutoffEvidence = (): GateBCutoffManifest => {
  if (!existsSync(cutoffEvidencePath)) {
    throw new Error(
      `Missing Gate B cutoff evidence manifest at ${cutoffEvidencePath}. Task 7.3 must publish explicit frontend carrier evidence before cutoff certification can continue.`,
    )
  }

  return JSON.parse(readFileSync(cutoffEvidencePath, 'utf8')) as GateBCutoffManifest
}

const assertIsoTimestamp = (value: unknown, label: string) => {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new Error(`Missing or invalid ${label} in the Gate B cutoff evidence manifest.`)
  }
}

const assertPointInTimeEvidenceMetadata = (
  evidence: PointInTimeEvidence | undefined,
  label: string,
) => {
  if (!evidence) {
    throw new Error(`Missing point-in-time evidence metadata for ${label}.`)
  }

  assertIsoTimestamp(evidence.observedAt, `${label} pointInTimeEvidence.observedAt`)

  if (typeof evidence.sourcePath !== 'string' || evidence.sourcePath.length === 0) {
    throw new Error(`Missing pointInTimeEvidence.sourcePath for ${label}.`)
  }
}

const assertZeroCounter = (
  value: unknown,
  label: string,
  counterName: 'unresolved mismatches' | 'legacy-only requests',
) => {
  if (typeof value !== 'number') {
    throw new Error(`Missing ${counterName} evidence for ${label}.`)
  }

  if (value !== 0) {
    throw new Error(
      `Gate B readiness still failing for ${label}: expected ${counterName}=0, received ${value}.`,
    )
  }
}

describe('Gate B cutoff-certification consumer contract - frontend carriers', () => {
  it('red: requires explicit point-in-time zero-mismatch and zero-legacy carrier evidence plus tests before cutover can be certified', () => {
    const manifest = readCutoffEvidence()

    expect(manifest.kind).toBe('cauppo-gate-b-cutoff-certification')

    assertPointInTimeEvidenceMetadata(manifest.pointInTimeEvidence, 'frontend carriers')

    const frontendEvidence = manifest.evidence?.frontend

    if (!frontendEvidence) {
      throw new Error('Missing frontend carrier evidence in the Gate B cutoff evidence manifest.')
    }

    expect(frontendEvidence.surfaceKeys).toEqual(
      expect.arrayContaining([
        'GET /v1/auth/active-role',
        'POST /v1/auth/active-role/refresh',
        'DELETE /v1/auth/active-role',
        'POST /v1/feedback',
        'PATCH /v1/manager/feedback/{feedbackId}/read',
        'GET /v1/owner/feedback',
      ]),
    )

    const hasCounters =
      typeof frontendEvidence.unresolvedMismatchCount === 'number' &&
      typeof frontendEvidence.legacyOnlyRequestCount === 'number'

    if (hasCounters) {
      assertZeroCounter(
        frontendEvidence.unresolvedMismatchCount,
        'frontend carriers',
        'unresolved mismatches',
      )
      assertZeroCounter(
        frontendEvidence.legacyOnlyRequestCount,
        'frontend carriers',
        'legacy-only requests',
      )

      expect(manifest.blockers ?? []).toEqual([])
    } else {
      expect(manifest.blockers ?? []).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ code: 'GATE_B_POINT_IN_TIME_EVIDENCE_MISSING' }),
        ]),
      )
    }

    if (!manifest.gateB?.entryVerdict) {
      throw new Error('Missing explicit Gate B entry verdict in the cutoff evidence manifest.')
    }

    expect(manifest.gateB.readinessRule).toBe(
      'point-in-time-zero-mismatch-zero-legacy-evidence-plus-tests',
    )
    expect(manifest.gateB.cutoverAuthorized).toBe(false)
  })
})
