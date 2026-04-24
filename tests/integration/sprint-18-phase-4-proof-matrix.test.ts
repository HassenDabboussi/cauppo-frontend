// @vitest-environment node

import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const proofModuleUrl = pathToFileURL(
  resolve(frontendRoot, 'e2e', 'sprint-18-phase-4-proof.mjs'),
).href

async function importProofModule(cacheKey: string) {
  return import(`${proofModuleUrl}?case=${cacheKey}`)
}

describe('Sprint 18 Phase 4 compose-backed proof matrix', () => {
  it('records lane A and lane B evidence under an explicit legacy-only, non-authorizing proof policy', async () => {
    const proofModule = await importProofModule('matrix-shape')

    expect(proofModule.sprint18Phase4ProofMatrix).toMatchObject({
      sprint: 18,
      subtask: '9.1',
      proofLane: 'sprint-18-phase-4',
      executionMode: 'compose-backed',
      stackOrientation: 'real-stack',
      liveRuntime: 'legacy-only',
      rolloutActivation: 'deferred',
      legacyRetirement: 'deferred',
    })

    expect(proofModule.sprint18Phase4ProofMatrix.lanes).toEqual([
      expect.objectContaining({
        id: 'lane-a',
        evidenceChannels: expect.arrayContaining([
          'menu-service public ingress active-role consumption',
          'order-service public ingress active-role consumption',
          'order-service to menu-service private actor propagation',
        ]),
      }),
      expect.objectContaining({
        id: 'lane-b',
        evidenceChannels: expect.arrayContaining([
          'analytics-service protected REST active-role consumption',
          'feedback-service protected REST active-role consumption',
          'analytics-service manager live websocket active-role consumption',
          'notification-service /v1/ws active-role consumption',
        ]),
      }),
    ])

    expect(proofModule.sprint18Phase4ProofMatrix.assertions).toEqual(
      expect.arrayContaining([
        'The live runtime remains legacy-only after Sprint 18 compose-backed proof closes.',
        'Proof success is implementation evidence only and does not authorize Phase 5 rollout activation.',
        'Phase 6 legacy-auth retirement remains deferred even when lane evidence passes.',
      ]),
    )
  })

  it('fails proof-policy validation if the wrapper stops asserting the legacy-only boundary', async () => {
    const proofModule = await importProofModule('matrix-validation')

    const validEnv = proofModule.createSprint18Phase4ProofEnv()

    expect(proofModule.validateSprint18Phase4ProofEnv(validEnv)).toEqual([])

    const invalidEnv = {
      ...validEnv,
      CAUPPO_PLAYWRIGHT_LIVE_RUNTIME: 'dual',
    }

    expect(proofModule.validateSprint18Phase4ProofEnv(invalidEnv)).toContain(
      'Sprint 18 proof wrapper must keep CAUPPO_PLAYWRIGHT_LIVE_RUNTIME=legacy-only; received dual.',
    )

    expect(proofModule.resolveSprint18Phase4ComposeProofPolicy()).toMatchObject({
      liveRuntime: 'legacy-only',
      rolloutActivation: 'deferred',
      legacyRetirement: 'deferred',
    })
  })
})
