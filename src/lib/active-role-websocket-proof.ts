import type { AuthRole } from '@/contracts/rest/auth.contract'
import {
  type ActiveRoleWebSocketHandshakeFailureCode,
  type ActiveRoleWebSocketReconnectPolicy,
  activeRoleWebSocketFailurePolicies,
  analyticsManagerLiveWebSocketAudience,
  notificationRealtimeWebSocketApprovedRoles,
  notificationRealtimeWebSocketAudience,
} from '@/contracts/ws/active-role-handshake.contract'

export type ActiveRoleWebSocketProofOnlyAudience =
  | typeof analyticsManagerLiveWebSocketAudience
  | typeof notificationRealtimeWebSocketAudience

export const activeRoleWebSocketAllowedRolesByAudience = {
  [analyticsManagerLiveWebSocketAudience]: ['MANAGER'],
  [notificationRealtimeWebSocketAudience]: notificationRealtimeWebSocketApprovedRoles,
} as const satisfies Record<ActiveRoleWebSocketProofOnlyAudience, readonly AuthRole[]>

export type ActiveRoleWebSocketProofGateResult =
  | {
      allowed: true
      audience: ActiveRoleWebSocketProofOnlyAudience
    }
  | {
      allowed: false
      audience: ActiveRoleWebSocketProofOnlyAudience
      failureCode: ActiveRoleWebSocketHandshakeFailureCode
      reconnectPolicy: ActiveRoleWebSocketReconnectPolicy
      retryable: boolean
    }

export interface ActiveRoleWebSocketAuthFailureEnvelope {
  type: 'auth_failure'
  code: ActiveRoleWebSocketHandshakeFailureCode
  message: string
  reconnectPolicy: ActiveRoleWebSocketReconnectPolicy
  retryable: boolean
  path: string
  traceId: string
}

const buildGateFailure = (
  audience: ActiveRoleWebSocketProofOnlyAudience,
  failureCode: ActiveRoleWebSocketHandshakeFailureCode,
): ActiveRoleWebSocketProofGateResult => ({
  allowed: false,
  audience,
  failureCode,
  ...activeRoleWebSocketFailurePolicies[failureCode],
})

const isNonEmptyString = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim().length > 0

const isEnvelopeRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export const resolveActiveRoleWebSocketProofGate = (input: {
  audience: ActiveRoleWebSocketProofOnlyAudience
  proofLaneEnabled: boolean
  accessToken: string | null | undefined
  activeRoleSessionRef: string | null | undefined
  role: AuthRole | null | undefined
}): ActiveRoleWebSocketProofGateResult => {
  if (!input.proofLaneEnabled) {
    return buildGateFailure(input.audience, 'WEBSOCKET_PROOF_LANE_DISABLED')
  }

  if (
    !isNonEmptyString(input.accessToken) ||
    !isNonEmptyString(input.activeRoleSessionRef) ||
    !input.role
  ) {
    return buildGateFailure(input.audience, 'WEBSOCKET_AUTH_MISSING')
  }

  if (input.role === 'OWNER') {
    return buildGateFailure(input.audience, 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN')
  }

  const allowedRoles: readonly AuthRole[] =
    activeRoleWebSocketAllowedRolesByAudience[input.audience]

  if (!allowedRoles.includes(input.role)) {
    return buildGateFailure(input.audience, 'WEBSOCKET_AUTH_MISMATCH')
  }

  return {
    allowed: true,
    audience: input.audience,
  }
}

export const buildActiveRoleWebSocketAuthFailureEnvelope = (input: {
  code: ActiveRoleWebSocketHandshakeFailureCode
  message: string
  path: string
  traceId: string
}): ActiveRoleWebSocketAuthFailureEnvelope => ({
  type: 'auth_failure',
  code: input.code,
  message: input.message,
  path: input.path,
  traceId: input.traceId,
  ...activeRoleWebSocketFailurePolicies[input.code],
})

export const isActiveRoleWebSocketAuthFailureEnvelope = (
  value: unknown,
): value is ActiveRoleWebSocketAuthFailureEnvelope => {
  if (!isEnvelopeRecord(value) || value.type !== 'auth_failure') {
    return false
  }

  const { code, message, reconnectPolicy, retryable, path, traceId } = value

  return (
    typeof code === 'string' &&
    code in activeRoleWebSocketFailurePolicies &&
    typeof message === 'string' &&
    typeof reconnectPolicy === 'string' &&
    typeof retryable === 'boolean' &&
    typeof path === 'string' &&
    typeof traceId === 'string'
  )
}
