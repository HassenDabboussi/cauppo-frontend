export const sprint30WaiterCertificationSpecs: string[]
export const sprint30WaiterIndividualSpecOrder: string[]
export const sprint30WaiterPhaseDefinitions: Array<{
  id: string
  title: string
  specs: string[]
}>
export const sprint30WaiterIndividualProofDefinitions: Array<{
  id: string
  title: string
  specs: string[]
}>
export const sprint30WaiterSupportedPhases: string[]
export function resolveSprint30WaiterPhase(
  requestedPhase?: string,
): { id: string; title: string; specs: string[] } | null
export function resolveSprint30WaiterIndividualProof(
  requestedProof?: string,
): { id: string; title: string; specs: string[] } | null
