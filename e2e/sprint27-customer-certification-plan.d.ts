export type Sprint27CustomerPhaseDefinition = {
  id: string
  title: string
  specs: string[]
}

export const sprint27CustomerCertificationSpecs: string[]
export const sprint27CustomerPhaseDefinitions: Sprint27CustomerPhaseDefinition[]
export const sprint27CustomerSupportedPhases: string[]
export const resolveSprint27CustomerPhase: (
  requestedPhase?: string,
) => Sprint27CustomerPhaseDefinition | null
