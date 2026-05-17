export const sprint26CashierCertificationSpecs = [
  'e2e/cashier/cashier-invitation-flow.spec.ts',
  'e2e/cashier/cashier-dashboard.spec.ts',
  'e2e/cashier/cashier-ticket-modal.spec.ts',
  'e2e/cashier/cashier-mark-paid.spec.ts',
  'e2e/cashier/cashier-paid-tab.spec.ts',
  'e2e/cashier/cashier-realtime-notifications.spec.ts',
  'e2e/cashier/cashier-realtime-replay.spec.ts',
  'e2e/cashier/cashier-realtime-degraded.spec.ts',
] as const

export const sprint26CashierEvidenceTargets = [
  'tmp-sprint26-cashier-lane-readiness.json',
  'tmp-sprint26-cashier-certification.json',
  'frontend/test-results/',
] as const

export const sprint26CashierLaneName = 'sprint-26-cashier-certification'
