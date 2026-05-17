export const sprint25RemediationCertificationSpecs = [
  'e2e/kitchen/kitchen-invitation-flow.spec.ts',
  'e2e/kitchen/kitchen-queue-view.spec.ts',
  'e2e/kitchen/kitchen-start-preparing.spec.ts',
  'e2e/kitchen/kitchen-mark-ready.spec.ts',
  'e2e/kitchen/kitchen-ready-completion.spec.ts',
  'e2e/kitchen/kitchen-realtime-notifications.spec.ts',
  'e2e/kitchen/kitchen-self-service-empty-state.spec.ts',
  'e2e/kitchen/kitchen-stats-modal.spec.ts',
]

export const sprint25RemediationEvidenceTargets = [
  'tmp-sprint25-remediation-lane-readiness.json',
  'tmp-sprint25-remediation-proof-publication.json',
  'tmp-sprint25-remediation-certification.json',
  'frontend/test-results/',
]

export const sprint25RemediationLaneName = 'sprint-25-remediation'

export const sprint25RemediationActorPrerequisites = {
  waiter: {
    mode: 'persisted-active-role',
    storageState: 'frontend/e2e/.auth/sprint24-accepted-waiter-storage.json',
    metadata: 'frontend/e2e/.auth/sprint24-accepted-waiter-metadata.json',
    source: 'Sprint 24 remediation waiter proof lane',
  },
  chef: {
    mode: 'manager-invite-via-mailpit',
    proofState: 'frontend/e2e/kitchen/sprint25-kitchen-proof-state.ts',
    managerState: 'frontend/e2e/manager/sprint23-manager-proof-state.ts',
    note: 'Accepted CHEF storage may be reused only after it is validated against the same isolated-test restaurant record; otherwise Task 7 must reprovision it from a fresh manager invite.',
  },
  cashier: {
    mode: 'fresh-invite-required',
    managerState: 'frontend/e2e/manager/sprint23-manager-proof-state.ts',
    note: 'Task 7 must provision a fresh CASHIER invitation and active-role session on isolated-test. No persisted cashier storage shortcut is published in Task 6.',
  },
}

export const sprint25RemediationEvidenceMatrix = {
  'RD-1': 'Realtime completion refresh and READY auto-removal proof path',
  'RD-2':
    'Compose-backed remediation lane, readiness gate, and replacement certification authority',
  'RD-3':
    'Kitchen queue, preparing, and ready behavior against the trimmed frontend contract surface',
  'RD-4': 'SELF_SERVICE completion empty-state copy on the completion panel',
  'RD-5': 'Architect-approved mute semantics across sound and flash',
  'RD-6':
    'Dedicated waiter-mode and self-service completion paths, including SELF_SERVICE paid outcomes',
}
