const phaseBSpecs = ['e2e/customer/customer-auth-direct-landing.spec.ts']

const phaseCSpecs = [
  'e2e/customer/customer-scanner-context.spec.ts',
  'e2e/customer/customer-table-session.spec.ts',
  'e2e/customer/customer-order-placement.spec.ts',
]

const phaseDSpecs = [
  'e2e/customer/customer-active-order.spec.ts',
  'e2e/customer/customer-profile.spec.ts',
  'e2e/customer/customer-feedback.spec.ts',
]

const unique = (values) => [...new Set(values)]

export const sprint27CustomerCertificationSpecs = unique([
  ...phaseBSpecs,
  ...phaseCSpecs,
  ...phaseDSpecs,
])

export const sprint27CustomerPhaseDefinitions = [
  {
    id: 'phase-a',
    title: 'Stack and fixture readiness',
    specs: [],
  },
  {
    id: 'phase-b',
    title: 'Auth and direct-landing proof',
    specs: phaseBSpecs,
  },
  {
    id: 'phase-c',
    title: 'Front-half customer journey proof',
    specs: phaseCSpecs,
  },
  {
    id: 'phase-d',
    title: 'Back-half customer journey proof',
    specs: phaseDSpecs,
  },
  {
    id: 'phase-e',
    title: 'Full certification matrix and verdict',
    specs: sprint27CustomerCertificationSpecs,
  },
]

export const sprint27CustomerSupportedPhases = [
  'full',
  ...sprint27CustomerPhaseDefinitions.map((phase) => phase.id),
]

export const resolveSprint27CustomerPhase = (requestedPhase = 'full') => {
  const normalizedRequestedPhase =
    typeof requestedPhase === 'string' && requestedPhase.trim().length > 0
      ? requestedPhase.trim().toLowerCase()
      : 'full'

  if (normalizedRequestedPhase === 'full') {
    return sprint27CustomerPhaseDefinitions[sprint27CustomerPhaseDefinitions.length - 1]
  }

  return (
    sprint27CustomerPhaseDefinitions.find((phase) => phase.id === normalizedRequestedPhase) ?? null
  )
}
