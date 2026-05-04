import type { AuthRole } from '@/contracts/rest/auth.contract'

export const activeRoleWebSocketProtocol = 'cauppo.ws.active-role.v1'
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

export const analyticsManagerLiveWebSocketApprovedRoles = ['MANAGER'] as const satisfies readonly AuthRole[]

export const notificationRealtimeWebSocketApprovedRoles = [
  'WAITER',
  'CHEF',
  'CASHIER',
  'MANAGER',
] as const satisfies readonly AuthRole[]

export type AnalyticsManagerLiveWebSocketApprovedRole =
  (typeof analyticsManagerLiveWebSocketApprovedRoles)[number]

export type NotificationRealtimeWebSocketApprovedRole =
  (typeof notificationRealtimeWebSocketApprovedRoles)[number]

export const activeRoleWebSocketHeartbeatRevalidationContract = {
  required: true,
  trigger: 'heartbeat',
  failureCode: 'WEBSOCKET_SESSION_REVOKED',
  reconnectPolicy: 'reselect-role',
} as const

export interface ActiveRoleWebSocketAudienceContract<
  TAudience extends string = string,
  TRole extends AuthRole = AuthRole,
> {
  path: string
  audience: TAudience
  runtime: 'active-role-only'
  approvedRoles: readonly TRole[]
  ownerExcluded: true
  queryBearerAllowed: false
  queryActiveRoleAllowed: false
  reconnectQueryKeys: typeof activeRoleWebSocketReconnectQueryKeys
  heartbeatRevalidation: typeof activeRoleWebSocketHeartbeatRevalidationContract
}

export const analyticsManagerLiveWebSocketHandshakeContract = {
  path: analyticsManagerLiveWebSocketPath,
  audience: analyticsManagerLiveWebSocketAudience,
  runtime: 'active-role-only',
  approvedRoles: analyticsManagerLiveWebSocketApprovedRoles,
  ownerExcluded: true,
  queryBearerAllowed: false,
  queryActiveRoleAllowed: false,
  reconnectQueryKeys: activeRoleWebSocketReconnectQueryKeys,
  heartbeatRevalidation: activeRoleWebSocketHeartbeatRevalidationContract,
} as const satisfies ActiveRoleWebSocketAudienceContract<
  typeof analyticsManagerLiveWebSocketAudience,
  AnalyticsManagerLiveWebSocketApprovedRole
>

export const notificationRealtimeWebSocketHandshakeContract = {
  path: notificationRealtimeWebSocketPath,
  audience: notificationRealtimeWebSocketAudience,
  runtime: 'active-role-only',
  approvedRoles: notificationRealtimeWebSocketApprovedRoles,
  ownerExcluded: true,
  queryBearerAllowed: false,
  queryActiveRoleAllowed: false,
  reconnectQueryKeys: activeRoleWebSocketReconnectQueryKeys,
  heartbeatRevalidation: activeRoleWebSocketHeartbeatRevalidationContract,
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
    ...string[],
  ]
}

export type ActiveRoleWebSocketHandshakeFailureCode =
  | 'WEBSOCKET_AUTH_MISSING'
  | 'WEBSOCKET_AUTH_MISMATCH'
  | 'WEBSOCKET_SESSION_REVOKED'
  | 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN'

export type ActiveRoleWebSocketReconnectPolicy =
  | 'refresh-active-role'
  | 'reselect-role'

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
    reconnectPolicy: 'reselect-role',
    retryable: false,
  },
}

export const CONTRACT_NOTES = [
  'Sprint 19 Task 8 makes the shared browser-compatible websocket carrier active-role-only on the migrated manager and staff handshake surfaces.',
  'Manager live analytics consumes that shared carrier only on /v1/manager/analytics/live with MANAGER-only admission, and owner realtime expansion remains out of scope.',
  'Notification-service /v1/ws consumes that same active-role-only carrier only for WAITER, CHEF, CASHIER, and MANAGER. OWNER remains excluded from realtime admission, and CUSTOMER does not join the websocket audience.',
  'The shared websocket carrier uses Sec-WebSocket-Protocol entries for the raw bearer JWT token and the opaque activeRoleSessionRef so browser clients do not depend on custom headers.',
  'Reconnect cursors may use lastEventAt and optional lastEventId query parameters, but bearer or active-role values must never move into the URL because Sprint 19 forbids query-param JWT carryover and silent legacy normalization.',
  'Heartbeat-time revalidation remains mandatory on the activated websocket paths so revoked sessions surface WEBSOCKET_SESSION_REVOKED and reconnect can fall back to explicit role reselection instead of stale session reuse.',
  'If the bearer identity and active-role session disagree, admission must fail closed with an explicit mismatch outcome. The frontend must stop automatic reconnect until it refreshes the active role or re-enters explicit role selection.',
].join(' ')
