type ActiveRoleProtectedRestErrorLike = {
  status: number | string
  code: string
  message: string
}

export type ActiveRoleProtectedRestFailureCode = 'REST_LIVE_GATE_DISABLED'

export type ActiveRoleProtectedRestStopPolicy = 'stop-until-live-gate-enabled'

export const activeRoleProtectedRestFailurePolicies: Record<
  ActiveRoleProtectedRestFailureCode,
  {
    retryable: boolean
    stopPolicy: ActiveRoleProtectedRestStopPolicy
  }
> = {
  REST_LIVE_GATE_DISABLED: {
    retryable: false,
    stopPolicy: 'stop-until-live-gate-enabled',
  },
}

const liveGateDisabledMessageFragment = 'proof-only and disabled for this runtime'

const isNonEmptyString = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim().length > 0

const isHeaderSafeActiveRoleSessionRef = (value: string): boolean => !/\s/u.test(value)

const isErrorLikeRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isActiveRoleProtectedRestErrorLike = (
  value: unknown,
): value is ActiveRoleProtectedRestErrorLike => {
  if (!isErrorLikeRecord(value)) {
    return false
  }

  return (
    (typeof value.status === 'number' || typeof value.status === 'string') &&
    typeof value.code === 'string' &&
    typeof value.message === 'string'
  )
}

export const isActiveRoleProtectedRestGateStopError = (value: unknown) => {
  if (!isActiveRoleProtectedRestErrorLike(value)) {
    return false
  }

  return (
    value.status === 403 &&
    value.message.toLowerCase().includes(liveGateDisabledMessageFragment)
  )
}

export const hasValidActiveRoleProtectedRestCarrier = (
  value: string | null | undefined,
): value is string => isNonEmptyString(value) && isHeaderSafeActiveRoleSessionRef(value)

export const resolveActiveRoleProtectedRestGateFailure = (value: unknown) => {
  if (!isActiveRoleProtectedRestGateStopError(value)) {
    return null
  }

  return {
    failureCode: 'REST_LIVE_GATE_DISABLED' as const,
    ...activeRoleProtectedRestFailurePolicies.REST_LIVE_GATE_DISABLED,
  }
}