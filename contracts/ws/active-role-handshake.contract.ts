import type { AuthRole } from '@/contracts/rest/auth.contract'

export const activeRoleWebSocketProtocol = 'cauppo.ws.active-role.v1'
export const activeRoleWebSocketProofOnlyProtocol = 'cauppo.ws.proof-only.v1'
export const activeRoleWebSocketBearerProtocolPrefix = 'cauppo.bearer.'
export const activeRoleWebSocketSessionProtocolPrefix = 'cauppo.active-role.'
export const notificationRealtimeWebSocketPath = '/v1/ws'
export const notificationRealtimeWebSocketAudience = 'notification-realtime'
export const analyticsManagerLiveWebSocketPath = '/v1/manager/analytics/live'
export const analyticsManagerLiveWebSocketAudience = 'analytics-manager-live'

export const activeRoleWebSocketReconnectQueryKeys = {
  lastEventAt: 'lastEventAt',
  lastEventId: 'lastEventId',
} as const

export const notificationRealtimeWebSocketApprovedRoles = [
  'CUSTOMER',
  'WAITER',
  'CHEF',
  'CASHIER',
  'MANAGER',
] as const satisfies readonly AuthRole[]

export type NotificationRealtimeWebSocketApprovedRole =
  (typeof notificationRealtimeWebSocketApprovedRoles)[number]

export interface ActiveRoleWebSocketAudienceContract<
  TAudience extends string = string,
  TRole extends AuthRole = AuthRole,
> {
  path: string
  audience: TAudience
  runtime: 'legacy-only'
  lane: 'proof-only'
  approvedRoles: readonly TRole[]
  ownerExcluded: true
  queryBearerAllowed: false
  queryActiveRoleAllowed: false
  reconnectQueryKeys: typeof activeRoleWebSocketReconnectQueryKeys
}

export const notificationRealtimeWebSocketHandshakeContract = {
  path: notificationRealtimeWebSocketPath,
  audience: notificationRealtimeWebSocketAudience,
  runtime: 'legacy-only',
  lane: 'proof-only',
  approvedRoles: notificationRealtimeWebSocketApprovedRoles,
  ownerExcluded: true,
  queryBearerAllowed: false,
  queryActiveRoleAllowed: false,
  reconnectQueryKeys: activeRoleWebSocketReconnectQueryKeys,
} as const satisfies ActiveRoleWebSocketAudienceContract<
  typeof notificationRealtimeWebSocketAudience,
  NotificationRealtimeWebSocketApprovedRole
>

export type ActiveRoleWebSocketReconnectCursor = {
  lastEventAt: string
  lastEventId?: string
}

export interface ActiveRoleWebSocketHandshake {
  url: string
  protocols: readonly [
    typeof activeRoleWebSocketProtocol,
    `${typeof activeRoleWebSocketBearerProtocolPrefix}${string}`,
    `${typeof activeRoleWebSocketSessionProtocolPrefix}${string}`,
    typeof activeRoleWebSocketProofOnlyProtocol,
  ]
}

export type ActiveRoleWebSocketHandshakeFailureCode =
  | 'WEBSOCKET_AUTH_MISSING'
  | 'WEBSOCKET_AUTH_MISMATCH'
  | 'WEBSOCKET_SESSION_REVOKED'
  | 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN'
  | 'WEBSOCKET_PROOF_LANE_DISABLED'

export type ActiveRoleWebSocketReconnectPolicy =
  | 'refresh-active-role'
  | 'reselect-role'
  | 'stop-until-proof-lane-enabled'

export const activeRoleWebSocketFailurePolicies: Record<
  ActiveRoleWebSocketHandshakeFailureCode,
  {
    reconnectPolicy: ActiveRoleWebSocketReconnectPolicy
    retryable: boolean
  }
> = {
  WEBSOCKET_AUTH_MISSING: {
    reconnectPolicy: 'refresh-active-role',
    retryable: false,
  },
  WEBSOCKET_AUTH_MISMATCH: {
    reconnectPolicy: 'refresh-active-role',
    retryable: false,
  },
  WEBSOCKET_SESSION_REVOKED: {
    reconnectPolicy: 'reselect-role',
    retryable: false,
  },
  WEBSOCKET_OWNER_REALTIME_FORBIDDEN: {
    reconnectPolicy: 'stop-until-proof-lane-enabled',
    retryable: false,
  },
  WEBSOCKET_PROOF_LANE_DISABLED: {
    reconnectPolicy: 'stop-until-proof-lane-enabled',
    retryable: false,
  },
}

export const CONTRACT_NOTES = [
  'Sprint 18 Task 1.6 defines a browser-compatible carrier only for proof-only coexistence lanes. The live runtime remains legacy-only after this contract lands.',
  'Manager live analytics consumes that shared carrier only on /v1/manager/analytics/live, and OWNER analytics remains REST-only and out of scope for realtime admission.',
  'Notification-service /v1/ws consumes that same proof-only carrier only for CUSTOMER, WAITER, CHEF, CASHIER, and MANAGER. OWNER remains excluded from realtime admission.',
  'The shared websocket carrier uses Sec-WebSocket-Protocol entries for the bearer token and the opaque activeRoleSessionRef so browser clients do not depend on custom headers.',
  'Reconnect cursors may use lastEventAt and optional lastEventId query parameters, but bearer or active-role values must never move into the URL because Sprint 18 does not normalize query-param JWT carryover.',
  'If the bearer identity and active-role session disagree, admission must fail closed. The frontend must stop automatic reconnect until it refreshes the active role or re-enters explicit role selection.',
  'If proof-only gating is disabled or the requested audience remains out of scope, the frontend must not silently fall back to live active-role admission. It must keep the route on the legacy-only runtime path.',
].join(' ')
