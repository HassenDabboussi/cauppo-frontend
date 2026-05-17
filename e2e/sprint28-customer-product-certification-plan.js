const phaseBSpecs = ['e2e/customer/sprint28-auth-scanner-hub.spec.ts']

const phaseCSpecs = [
  'e2e/customer/sprint28-first-diner-table-entry.spec.ts',
  'e2e/customer/sprint28-later-diner-participation.spec.ts',
]

const phaseDSpecs = ['e2e/customer/sprint28-menu-cart-confirmation.spec.ts']

const phaseESpecs = ['e2e/customer/sprint28-session-lifecycle-realtime.spec.ts']

const phaseFSpecs = [
  'e2e/waiter/sprint28-waiter-grouping.spec.ts',
  'e2e/kitchen/sprint28-kitchen-grouping.spec.ts',
  'e2e/cashier/sprint28-cashier-grouping.spec.ts',
]

const unique = (values) => [...new Set(values)]

export const sprint28CustomerProductCertificationSpecs = unique([
  ...phaseBSpecs,
  ...phaseCSpecs,
  ...phaseDSpecs,
  ...phaseESpecs,
  ...phaseFSpecs,
])

export const sprint28CustomerProductIndividualSpecOrder = [
  ...phaseBSpecs,
  ...phaseCSpecs,
  ...phaseDSpecs,
  ...phaseESpecs,
  ...phaseFSpecs,
]

export const sprint28CustomerProductPhaseDefinitions = [
  {
    id: 'phase-a',
    title: 'Stack, fixtures, and fixed-identity readiness',
    specs: [],
  },
  {
    id: 'phase-b',
    title: 'Auth, scanner, and hub proof',
    specs: phaseBSpecs,
  },
  {
    id: 'phase-c',
    title: 'First-diner and later-diner table-entry proof',
    specs: phaseCSpecs,
  },
  {
    id: 'phase-d',
    title: 'Menu, cart, confirmation, and tracking proof',
    specs: phaseDSpecs,
  },
  {
    id: 'phase-e',
    title: 'Session lifecycle and realtime proof',
    specs: phaseESpecs,
  },
  {
    id: 'phase-f',
    title: 'Staff grouping proof',
    specs: phaseFSpecs,
  },
  {
    id: 'phase-g',
    title: 'Full certification matrix and verdict',
    specs: sprint28CustomerProductCertificationSpecs,
  },
]

export const sprint28CustomerProductIndividualProofDefinitions = [
  {
    id: 'proof-auth-scanner-hub',
    title: 'Customer direct landing, scanner, and hub proof',
    specs: phaseBSpecs,
  },
  {
    id: 'proof-first-diner',
    title: 'First-diner table-entry proof',
    specs: ['e2e/customer/sprint28-first-diner-table-entry.spec.ts'],
  },
  {
    id: 'proof-later-diner',
    title: 'Later-diner participation proof',
    specs: ['e2e/customer/sprint28-later-diner-participation.spec.ts'],
  },
  {
    id: 'proof-menu-cart-confirmation',
    title: 'Menu, cart, confirmation, and tracking proof',
    specs: phaseDSpecs,
  },
  {
    id: 'proof-session-lifecycle-realtime',
    title: 'Session lifecycle and realtime proof',
    specs: phaseESpecs,
  },
  {
    id: 'proof-waiter-grouping',
    title: 'Waiter grouping proof',
    specs: ['e2e/waiter/sprint28-waiter-grouping.spec.ts'],
  },
  {
    id: 'proof-kitchen-grouping',
    title: 'Kitchen grouping proof',
    specs: ['e2e/kitchen/sprint28-kitchen-grouping.spec.ts'],
  },
  {
    id: 'proof-cashier-grouping',
    title: 'Cashier grouping proof',
    specs: ['e2e/cashier/sprint28-cashier-grouping.spec.ts'],
  },
]

export const sprint28CustomerProductSupportedPhases = [
  'full',
  'individual',
  ...sprint28CustomerProductIndividualProofDefinitions.map((proof) => proof.id),
  ...sprint28CustomerProductPhaseDefinitions.map((phase) => phase.id),
]

export const resolveSprint28CustomerProductPhase = (requestedPhase = 'phase-a') => {
  const normalizedRequestedPhase =
    typeof requestedPhase === 'string' && requestedPhase.trim().length > 0
      ? requestedPhase.trim().toLowerCase()
      : 'phase-a'

  if (normalizedRequestedPhase === 'full') {
    return sprint28CustomerProductPhaseDefinitions[
      sprint28CustomerProductPhaseDefinitions.length - 1
    ]
  }

  return (
    sprint28CustomerProductPhaseDefinitions.find(
      (phase) => phase.id === normalizedRequestedPhase,
    ) ?? null
  )
}

export const resolveSprint28CustomerProductIndividualProof = (requestedProof = '') => {
  const normalizedRequestedProof =
    typeof requestedProof === 'string' && requestedProof.trim().length > 0
      ? requestedProof.trim().toLowerCase()
      : ''

  return (
    sprint28CustomerProductIndividualProofDefinitions.find(
      (proof) => proof.id === normalizedRequestedProof,
    ) ?? null
  )
}
