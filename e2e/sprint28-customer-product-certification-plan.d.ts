export type Sprint28CustomerProductPhaseDefinition = {
  id: string
  title: string
  specs: string[]
}

export const sprint28CustomerProductCertificationSpecs: string[]
export const sprint28CustomerProductIndividualSpecOrder: string[]
export const sprint28CustomerProductPhaseDefinitions: Sprint28CustomerProductPhaseDefinition[]
export const sprint28CustomerProductIndividualProofDefinitions: Sprint28CustomerProductPhaseDefinition[]
export const sprint28CustomerProductSupportedPhases: string[]
export const resolveSprint28CustomerProductPhase: (
  requestedPhase?: string,
) => Sprint28CustomerProductPhaseDefinition | null
export const resolveSprint28CustomerProductIndividualProof: (
  requestedProof?: string,
) => Sprint28CustomerProductPhaseDefinition | null
