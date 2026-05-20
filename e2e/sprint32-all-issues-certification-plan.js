const phaseBSpecs = [
  'e2e/manager/manager-overview-and-analytics.spec.ts',
  'e2e/manager/manager-staff-persistence.spec.ts',
  'e2e/manager/manager-profile.spec.ts',
]

const phaseCSpecs = [
  'e2e/sprint32-analytics-seed.spec.ts',
  'e2e/customer/sprint29-table-entry.spec.ts',
  'e2e/customer/sprint29-shared-cart.spec.ts',
  'e2e/customer/sprint29-readiness-placement.spec.ts',
]

const phaseDSpecs = [
  'e2e/waiter/sprint29-table-order.spec.ts',
  'e2e/kitchen/sprint29-table-order.spec.ts',
  'e2e/cashier/sprint29-table-order.spec.ts',
]

const phaseESpecs = ['e2e/customer/sprint29-feedback-analytics-projection.spec.ts']

const phaseFSpecs = ['e2e/owner-dashboard.spec.ts']

const unique = (values) => [...new Set(values)]

export const sprint32AllIssuesCertificationSpecs = unique([
  ...phaseBSpecs,
  ...phaseCSpecs,
  ...phaseDSpecs,
  ...phaseESpecs,
  ...phaseFSpecs,
])

export const sprint32AllIssuesIndividualSpecOrder = [
  ...phaseBSpecs,
  ...phaseCSpecs,
  ...phaseDSpecs,
  ...phaseESpecs,
  ...phaseFSpecs,
]

export const sprint32AllIssuesPhaseDefinitions = [
  {
    id: 'phase-a',
    title: 'Readiness: stack health, auth fixtures, reusable customers, and analytics proof inventory',
    specs: [],
  },
  {
    id: 'phase-b',
    title: 'Manager analytics, staff, and profile route proof on the real stack',
    specs: phaseBSpecs,
  },
  {
    id: 'phase-c',
    title: 'Customer shared-table session and placement proof for analytics seed facts',
    specs: phaseCSpecs,
  },
  {
    id: 'phase-d',
    title: 'Waiter, kitchen, and cashier operational proof for status and payment transitions',
    specs: phaseDSpecs,
  },
  {
    id: 'phase-e',
    title: 'Feedback projection proof for owner overview recent activity and ratings',
    specs: phaseESpecs,
  },
  {
    id: 'phase-f',
    title: 'Owner overview and analytics route proof on the real stack',
    specs: phaseFSpecs,
  },
  {
    id: 'phase-g',
    title: 'Full currently-implemented Sprint 32 analytics certification matrix',
    specs: sprint32AllIssuesCertificationSpecs,
  },
]

export const sprint32AllIssuesIndividualProofDefinitions = [
  {
    id: 'proof-manager-analytics',
    title: 'Manager overview, analytics, staff, and profile route proof',
    specs: phaseBSpecs,
  },
  {
    id: 'proof-customer-placement',
    title: 'Customer shared-table placement proof',
    specs: phaseCSpecs,
  },
  {
    id: 'proof-status-and-payment',
    title: 'Waiter, kitchen, and cashier status/payment proof',
    specs: phaseDSpecs,
  },
  {
    id: 'proof-feedback-projection',
    title: 'Customer feedback analytics projection proof',
    specs: phaseESpecs,
  },
  {
    id: 'proof-owner-analytics',
    title: 'Owner overview and analytics route proof',
    specs: phaseFSpecs,
  },
]

export const sprint32AllIssuesSupportedPhases = [
  'full',
  'individual',
  ...sprint32AllIssuesIndividualProofDefinitions.map((proof) => proof.id),
  ...sprint32AllIssuesPhaseDefinitions.map((phase) => phase.id),
]

export const resolveSprint32AllIssuesPhase = (requestedPhase = 'phase-a') => {
  const normalizedRequestedPhase =
    typeof requestedPhase === 'string' && requestedPhase.trim().length > 0
      ? requestedPhase.trim().toLowerCase()
      : 'phase-a'

  if (normalizedRequestedPhase === 'full') {
    return sprint32AllIssuesPhaseDefinitions[sprint32AllIssuesPhaseDefinitions.length - 1]
  }

  return (
    sprint32AllIssuesPhaseDefinitions.find((phase) => phase.id === normalizedRequestedPhase) ??
    null
  )
}

export const resolveSprint32AllIssuesIndividualProof = (requestedProof = '') => {
  const normalizedRequestedProof =
    typeof requestedProof === 'string' && requestedProof.trim().length > 0
      ? requestedProof.trim().toLowerCase()
      : ''

  return (
    sprint32AllIssuesIndividualProofDefinitions.find(
      (proof) => proof.id === normalizedRequestedProof,
    ) ?? null
  )
}
