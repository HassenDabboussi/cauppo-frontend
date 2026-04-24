const sprint18Phase4LegacyOnlyRuntimeAssertions = [
  'The live runtime remains legacy-only after Sprint 18 compose-backed proof closes.',
  'Proof success is implementation evidence only and does not authorize Phase 5 rollout activation.',
  'Phase 6 legacy-auth retirement remains deferred even when lane evidence passes.',
]

const sprint18Phase4ProofLanes = [
  {
    id: 'lane-a',
    label: 'Lane A implementation evidence',
    evidenceChannels: [
      'menu-service public ingress active-role consumption',
      'order-service public ingress active-role consumption',
      'order-service to menu-service private actor propagation',
    ],
  },
  {
    id: 'lane-b',
    label: 'Lane B implementation evidence',
    evidenceChannels: [
      'analytics-service protected REST active-role consumption',
      'feedback-service protected REST active-role consumption',
      'analytics-service manager live websocket active-role consumption',
      'notification-service /v1/ws active-role consumption',
    ],
  },
]

export const sprint18Phase4ProofMatrix = Object.freeze({
  sprint: 18,
  subtask: '9.1',
  proofLane: 'sprint-18-phase-4',
  executionMode: 'compose-backed',
  stackOrientation: 'real-stack',
  liveRuntime: 'legacy-only',
  rolloutActivation: 'deferred',
  legacyRetirement: 'deferred',
  assertions: sprint18Phase4LegacyOnlyRuntimeAssertions,
  lanes: sprint18Phase4ProofLanes,
})

export function createSprint18Phase4ProofEnv() {
  return {
    CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_PROOF: 'true',
    CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_LANES: sprint18Phase4ProofMatrix.lanes
      .map((lane) => lane.id)
      .join(','),
    CAUPPO_PLAYWRIGHT_LIVE_RUNTIME: sprint18Phase4ProofMatrix.liveRuntime,
    CAUPPO_PLAYWRIGHT_PROOF_SCOPE: 'implementation-proof-only',
    CAUPPO_PLAYWRIGHT_ROLLOUT_ACTIVATION: sprint18Phase4ProofMatrix.rolloutActivation,
    CAUPPO_PLAYWRIGHT_LEGACY_RETIREMENT: sprint18Phase4ProofMatrix.legacyRetirement,
  }
}

export function validateSprint18Phase4ProofEnv(env = process.env) {
  const expectedEnv = createSprint18Phase4ProofEnv()

  return Object.entries(expectedEnv).flatMap(([key, expectedValue]) => {
    if (env[key] === expectedValue) {
      return []
    }

    return [
      `Sprint 18 proof wrapper must keep ${key}=${expectedValue}; received ${env[key] ?? '<missing>'}.`,
    ]
  })
}

export function resolveSprint18Phase4ComposeProofPolicy() {
  return {
    sprint: sprint18Phase4ProofMatrix.sprint,
    subtask: sprint18Phase4ProofMatrix.subtask,
    proofLane: sprint18Phase4ProofMatrix.proofLane,
    executionMode: sprint18Phase4ProofMatrix.executionMode,
    stackOrientation: sprint18Phase4ProofMatrix.stackOrientation,
    liveRuntime: sprint18Phase4ProofMatrix.liveRuntime,
    rolloutActivation: sprint18Phase4ProofMatrix.rolloutActivation,
    legacyRetirement: sprint18Phase4ProofMatrix.legacyRetirement,
    assertions: [...sprint18Phase4ProofMatrix.assertions],
    lanes: sprint18Phase4ProofMatrix.lanes.map((lane) => ({
      id: lane.id,
      label: lane.label,
      evidenceChannels: [...lane.evidenceChannels],
    })),
  }
}
