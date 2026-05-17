const preflightSpecs = ['e2e/waiter/sprint30-preflight.spec.ts']

const scannerSpecs = ['e2e/waiter/sprint30-scanner.spec.ts']

const assistedOrderingSpecs = ['e2e/waiter/sprint30-assisted-ordering.spec.ts']

const orderDetailSpecs = ['e2e/waiter/sprint30-order-detail.spec.ts']

const staffVisibilitySpecs = ['e2e/waiter/sprint30-staff-visibility.spec.ts']

const statusJourneySpecs = ['e2e/waiter/sprint30-status-journey.spec.ts']

const profileSpecs = ['e2e/waiter/sprint30-profile.spec.ts']

const negativePathsSpecs = ['e2e/waiter/sprint30-negative-paths.spec.ts']

const unique = (values) => [...new Set(values)]

export const sprint30WaiterCertificationSpecs = unique([
  ...preflightSpecs,
  ...scannerSpecs,
  ...assistedOrderingSpecs,
  ...orderDetailSpecs,
  ...staffVisibilitySpecs,
  ...statusJourneySpecs,
  ...profileSpecs,
  ...negativePathsSpecs,
])

export const sprint30WaiterIndividualSpecOrder = [
  ...preflightSpecs,
  ...scannerSpecs,
  ...assistedOrderingSpecs,
  ...orderDetailSpecs,
  ...staffVisibilitySpecs,
  ...statusJourneySpecs,
  ...profileSpecs,
  ...negativePathsSpecs,
]

export const sprint30WaiterPhaseDefinitions = [
  {
    id: 'phase-a',
    title: 'Preflight: stack health, auth fixtures, stale-code, and route protection',
    specs: preflightSpecs,
  },
  {
    id: 'phase-b',
    title: 'Auth and route protection: waiter shell and protected route guards',
    specs: preflightSpecs,
  },
  {
    id: 'phase-c',
    title: 'Scanner: manual fallback, QR URL normalization, invalid payload',
    specs: scannerSpecs,
  },
  {
    id: 'phase-d',
    title: 'Assisted ordering: menu browse, customization, cart, placement',
    specs: assistedOrderingSpecs,
  },
  {
    id: 'phase-e',
    title: 'Order detail: items, timeline, notes/extras, participant section',
    specs: orderDetailSpecs,
  },
  {
    id: 'phase-f',
    title: 'Staff visibility: kitchen queue and cashier ticket proof',
    specs: staffVisibilitySpecs,
  },
  {
    id: 'phase-g',
    title: 'Status journey: READY-to-SERVED operational flow',
    specs: statusJourneySpecs,
  },
  {
    id: 'phase-h',
    title: 'Profile: read, update, validation, persistence',
    specs: profileSpecs,
  },
  {
    id: 'phase-i',
    title: 'Negative paths: auth, tenant, invalid table/QR/cart',
    specs: negativePathsSpecs,
  },
  {
    id: 'phase-j',
    title: 'Full certification matrix and verdict',
    specs: sprint30WaiterCertificationSpecs,
  },
]

export const sprint30WaiterIndividualProofDefinitions = [
  {
    id: 'proof-preflight',
    title: 'Stack, auth fixture, stale-code, and route protection proof',
    specs: preflightSpecs,
  },
  {
    id: 'proof-scanner',
    title: 'Scanner manual fallback, QR URL normalization, invalid payload proof',
    specs: scannerSpecs,
  },
  {
    id: 'proof-assisted-ordering',
    title: 'Menu browse, customization, cart update/remove, placement proof',
    specs: assistedOrderingSpecs,
  },
  {
    id: 'proof-order-detail',
    title: 'Detail rendering, timeline, notes/extras, participant section proof',
    specs: orderDetailSpecs,
  },
  {
    id: 'proof-staff-visibility',
    title: 'Kitchen and cashier visibility through real APIs/auth contexts proof',
    specs: staffVisibilitySpecs,
  },
  {
    id: 'proof-status-journey',
    title: 'READY-to-SERVED operational flow proof',
    specs: statusJourneySpecs,
  },
  {
    id: 'proof-profile',
    title: 'Profile read, update, validation, persistence proof',
    specs: profileSpecs,
  },
  {
    id: 'proof-negative-paths',
    title: 'Invalid QR/table, empty cart, auth/tenant failures proof',
    specs: negativePathsSpecs,
  },
]

export const sprint30WaiterSupportedPhases = [
  'full',
  'individual',
  ...sprint30WaiterIndividualProofDefinitions.map((proof) => proof.id),
  ...sprint30WaiterPhaseDefinitions.map((phase) => phase.id),
]

export const resolveSprint30WaiterPhase = (requestedPhase = 'phase-a') => {
  const normalizedRequestedPhase =
    typeof requestedPhase === 'string' && requestedPhase.trim().length > 0
      ? requestedPhase.trim().toLowerCase()
      : 'phase-a'

  if (normalizedRequestedPhase === 'full') {
    return sprint30WaiterPhaseDefinitions[sprint30WaiterPhaseDefinitions.length - 1]
  }

  return (
    sprint30WaiterPhaseDefinitions.find((phase) => phase.id === normalizedRequestedPhase) ?? null
  )
}

export const resolveSprint30WaiterIndividualProof = (requestedProof = '') => {
  const normalizedRequestedProof =
    typeof requestedProof === 'string' && requestedProof.trim().length > 0
      ? requestedProof.trim().toLowerCase()
      : ''

  return (
    sprint30WaiterIndividualProofDefinitions.find(
      (proof) => proof.id === normalizedRequestedProof,
    ) ?? null
  )
}
