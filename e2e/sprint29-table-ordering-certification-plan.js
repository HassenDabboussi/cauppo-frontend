const phaseBSpecs = ['e2e/customer/sprint29-table-entry.spec.ts']

const phaseCSpecs = [
  'e2e/customer/sprint29-shared-cart.spec.ts',
  'e2e/customer/sprint29-cart-persistence.spec.ts',
]

const phaseDSpecs = [
  'e2e/customer/sprint29-readiness-placement.spec.ts',
  'e2e/customer/sprint29-tracking-history.spec.ts',
]

const phaseESpecs = [
  'e2e/customer/sprint29-browser-history-guards.spec.ts',
  'e2e/customer/sprint29-session-exit-guards.spec.ts',
  'e2e/customer/sprint29-completed-workspace.spec.ts',
]

const phaseFSpecs = [
  'e2e/customer/sprint29-waiter-mode-cancellation.spec.ts',
  'e2e/customer/sprint29-self-service.spec.ts',
]

const phaseGSpecs = [
  'e2e/waiter/sprint29-table-order.spec.ts',
  'e2e/kitchen/sprint29-table-order.spec.ts',
  'e2e/cashier/sprint29-table-order.spec.ts',
  'e2e/customer/sprint29-feedback-analytics-projection.spec.ts',
]

const phaseHSpecs = ['e2e/customer/sprint29-realtime-replay.spec.ts']

const unique = (values) => [...new Set(values)]

export const sprint29TableOrderingCertificationSpecs = unique([
  ...phaseBSpecs,
  ...phaseCSpecs,
  ...phaseDSpecs,
  ...phaseESpecs,
  ...phaseFSpecs,
  ...phaseGSpecs,
  ...phaseHSpecs,
])

export const sprint29TableOrderingIndividualSpecOrder = [
  ...phaseBSpecs,
  ...phaseCSpecs,
  ...phaseDSpecs,
  ...phaseESpecs,
  ...phaseFSpecs,
  ...phaseGSpecs,
  ...phaseHSpecs,
]

export const sprint29TableOrderingPhaseDefinitions = [
  {
    id: 'phase-a',
    title: 'Stack, fixtures, identity reuse, and contract readiness',
    specs: [],
  },
  {
    id: 'phase-b',
    title: 'Auth, scanner, hub, and table-entry proof',
    specs: phaseBSpecs,
  },
  {
    id: 'phase-c',
    title: 'Shared-cart ownership, browse-only restrictions, refresh, and route persistence proof',
    specs: phaseCSpecs,
  },
  {
    id: 'phase-d',
    title: 'Readiness, reset, final placement, confirmation redirect, and tracking proof',
    specs: phaseDSpecs,
  },
  {
    id: 'phase-e',
    title: 'Navigation guards, browser back, direct route, logout, and completed-workspace proof',
    specs: phaseESpecs,
  },
  {
    id: 'phase-f',
    title: 'Waiter-mode cancellation and self-service behavior proof',
    specs: phaseFSpecs,
  },
  {
    id: 'phase-g',
    title: 'Staff table-order surfaces and projection proof',
    specs: phaseGSpecs,
  },
  {
    id: 'phase-h',
    title: 'Realtime reconnect and replay proof',
    specs: phaseHSpecs,
  },
  {
    id: 'phase-i',
    title: 'Full certification matrix and verdict',
    specs: sprint29TableOrderingCertificationSpecs,
  },
]

export const sprint29TableOrderingIndividualProofDefinitions = [
  {
    id: 'proof-table-entry',
    title: 'Scanner, hub, first diner, later diner shared, and later diner browse-only proof',
    specs: phaseBSpecs,
  },
  {
    id: 'proof-shared-cart',
    title: 'Shared-cart participant ownership and browse-only restrictions proof',
    specs: ['e2e/customer/sprint29-shared-cart.spec.ts'],
  },
  {
    id: 'proof-cart-persistence',
    title: 'Shared-cart refresh, route persistence, and no cross-session leakage proof',
    specs: ['e2e/customer/sprint29-cart-persistence.spec.ts'],
  },
  {
    id: 'proof-readiness-placement',
    title: 'Readiness, reset, final placement, one order, and confirmation redirect proof',
    specs: ['e2e/customer/sprint29-readiness-placement.spec.ts'],
  },
  {
    id: 'proof-tracking-history',
    title: 'Track Order and history visibility proof',
    specs: ['e2e/customer/sprint29-tracking-history.spec.ts'],
  },
  {
    id: 'proof-browser-history-guards',
    title: 'Browser back active-session scanner guard proof',
    specs: ['e2e/customer/sprint29-browser-history-guards.spec.ts'],
  },
  {
    id: 'proof-session-exit-guards',
    title: 'Hub/header/active-orders/confirmation/logout scanner exit guard proof',
    specs: ['e2e/customer/sprint29-session-exit-guards.spec.ts'],
  },
  {
    id: 'proof-completed-workspace',
    title: 'Completed table workspace hardening proof',
    specs: ['e2e/customer/sprint29-completed-workspace.spec.ts'],
  },
  {
    id: 'proof-waiter-mode-cancellation',
    title: 'Waiter-mode organizer cancellation and rejection proof',
    specs: ['e2e/customer/sprint29-waiter-mode-cancellation.spec.ts'],
  },
  {
    id: 'proof-self-service',
    title: 'Self-service accepted placement and no customer cancellation proof',
    specs: ['e2e/customer/sprint29-self-service.spec.ts'],
  },
  {
    id: 'proof-waiter-table-order',
    title: 'Waiter table-order surface and actions proof',
    specs: ['e2e/waiter/sprint29-table-order.spec.ts'],
  },
  {
    id: 'proof-kitchen-table-order',
    title: 'Kitchen table-order surface and actions proof',
    specs: ['e2e/kitchen/sprint29-table-order.spec.ts'],
  },
  {
    id: 'proof-cashier-table-order',
    title: 'Cashier table-order surface, payment, and paid history proof',
    specs: ['e2e/cashier/sprint29-table-order.spec.ts'],
  },
  {
    id: 'proof-feedback-analytics-projection',
    title: 'Feedback eligibility and analytics projection compatibility proof',
    specs: ['e2e/customer/sprint29-feedback-analytics-projection.spec.ts'],
  },
  {
    id: 'proof-realtime-replay',
    title: 'Realtime reconnect and replay proof',
    specs: phaseHSpecs,
  },
]

export const sprint29TableOrderingSupportedPhases = [
  'full',
  'individual',
  ...sprint29TableOrderingIndividualProofDefinitions.map((proof) => proof.id),
  ...sprint29TableOrderingPhaseDefinitions.map((phase) => phase.id),
]

export const resolveSprint29TableOrderingPhase = (requestedPhase = 'phase-a') => {
  const normalizedRequestedPhase =
    typeof requestedPhase === 'string' && requestedPhase.trim().length > 0
      ? requestedPhase.trim().toLowerCase()
      : 'phase-a'

  if (normalizedRequestedPhase === 'full') {
    return sprint29TableOrderingPhaseDefinitions[sprint29TableOrderingPhaseDefinitions.length - 1]
  }

  return (
    sprint29TableOrderingPhaseDefinitions.find((phase) => phase.id === normalizedRequestedPhase) ??
    null
  )
}

export const resolveSprint29TableOrderingIndividualProof = (requestedProof = '') => {
  const normalizedRequestedProof =
    typeof requestedProof === 'string' && requestedProof.trim().length > 0
      ? requestedProof.trim().toLowerCase()
      : ''

  return (
    sprint29TableOrderingIndividualProofDefinitions.find(
      (proof) => proof.id === normalizedRequestedProof,
    ) ?? null
  )
}
