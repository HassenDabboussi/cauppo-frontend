export type Sprint29TableOrderingPhaseDefinition = {
  id: string
  title: string
  specs: string[]
}

export const sprint29TableOrderingCertificationSpecs: string[]
export const sprint29TableOrderingIndividualSpecOrder: string[]
export const sprint29TableOrderingPhaseDefinitions: Sprint29TableOrderingPhaseDefinition[]
export const sprint29TableOrderingIndividualProofDefinitions: Sprint29TableOrderingPhaseDefinition[]
export const sprint29TableOrderingSupportedPhases: string[]
export const resolveSprint29TableOrderingPhase: (
  requestedPhase?: string,
) => Sprint29TableOrderingPhaseDefinition | null
export const resolveSprint29TableOrderingIndividualProof: (
  requestedProof?: string,
) => Sprint29TableOrderingPhaseDefinition | null
