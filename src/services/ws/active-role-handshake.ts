import type { AuthRole } from '../../../contracts/rest/auth.contract'
import {
  type ActiveRoleWebSocketHandshake,
  type ActiveRoleWebSocketReconnectCursor,
  activeRoleWebSocketBearerProtocolPrefix,
  activeRoleWebSocketFailurePolicies,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketReconnectQueryKeys,
  activeRoleWebSocketSessionProtocolPrefix,
  analyticsManagerLiveWebSocketAudience,
  analyticsManagerLiveWebSocketHandshakeContract,
  analyticsManagerLiveWebSocketPath,
  notificationRealtimeWebSocketAudience,
  notificationRealtimeWebSocketHandshakeContract,
  notificationRealtimeWebSocketPath,
} from '../../../contracts/ws/active-role-handshake.contract'
import { resolveActiveRoleWebSocketAccess } from '@/lib/active-role-websocket-proof'

type ActiveRoleWebSocketAccessFailure = Extract<
  ReturnType<typeof resolveActiveRoleWebSocketAccess>,
  { allowed: false }
>

const encodeBearerCarrierPart = (value: string): string => {
  const binary = Array.from(new TextEncoder().encode(value), (character) =>
    String.fromCharCode(character),
  ).join('')

  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/u, '')
}

const hasProtocolWhitespace = (value: string): boolean => /\s/u.test(value)

const normalizeReconnectCursor = (
  reconnect: ActiveRoleWebSocketReconnectCursor | null | undefined,
): ActiveRoleWebSocketReconnectCursor | null => {
  if (!reconnect) {
    return null
  }

  const lastEventAt = reconnect.lastEventAt.trim()
  const lastEventId = reconnect.lastEventId?.trim()

  if (!lastEventAt) {
    throw new Error('Reconnect handshakes require lastEventAt when a cursor is supplied.')
  }

  return {
    lastEventAt,
    ...(lastEventId ? { lastEventId } : {}),
  }
}

const toReplaySafeWebSocketUrl = (wsUrl: string): URL => {
  const url = new URL(wsUrl)

  url.search = ''
  url.hash = ''

  return url
}

const buildAnalyticsManagerLiveHandshakeMismatch = (
  wsUrl: string,
  reconnect: ActiveRoleWebSocketReconnectCursor | null,
): ActiveRoleWebSocketHandshake => {
  const url = toReplaySafeWebSocketUrl(wsUrl)

  if (reconnect) {
    url.searchParams.set(activeRoleWebSocketReconnectQueryKeys.lastEventAt, reconnect.lastEventAt)

    if (reconnect.lastEventId) {
      url.searchParams.set(activeRoleWebSocketReconnectQueryKeys.lastEventId, reconnect.lastEventId)
    }
  }

  return {
    url: url.toString(),
    protocols: [
      activeRoleWebSocketProtocol,
      `${activeRoleWebSocketBearerProtocolPrefix}invalid`,
      `${activeRoleWebSocketSessionProtocolPrefix}invalid`,
    ],
    allowed: false,
    audience: analyticsManagerLiveWebSocketAudience,
    failureCode: 'WEBSOCKET_AUTH_MISMATCH',
    contract: analyticsManagerLiveWebSocketHandshakeContract,
    ...activeRoleWebSocketFailurePolicies.WEBSOCKET_AUTH_MISMATCH,
  } as ActiveRoleWebSocketHandshake
}

export const buildActiveRoleWebSocketHandshake = (input: {
  wsUrl: string
  accessToken: string | null
  activeRoleSessionRef: string | null
  reconnect?: ActiveRoleWebSocketReconnectCursor | null
}): ActiveRoleWebSocketHandshake => {
  const rawAccessToken = input.accessToken ?? ''
  const accessToken = rawAccessToken.trim()
  const activeRoleSessionRef = input.activeRoleSessionRef?.trim() ?? ''
  const reconnect = normalizeReconnectCursor(input.reconnect)

  if (!accessToken || !activeRoleSessionRef) {
    throw new Error('An eligible websocket handshake requires both bearer and active role state.')
  }

  if (hasProtocolWhitespace(rawAccessToken)) {
    return buildAnalyticsManagerLiveHandshakeMismatch(input.wsUrl, reconnect)
  }

  const url = toReplaySafeWebSocketUrl(input.wsUrl)

  if (reconnect) {
    url.searchParams.set(activeRoleWebSocketReconnectQueryKeys.lastEventAt, reconnect.lastEventAt)

    if (reconnect.lastEventId) {
      url.searchParams.set(activeRoleWebSocketReconnectQueryKeys.lastEventId, reconnect.lastEventId)
    }
  }

  return {
    url: url.toString(),
    protocols: [
      activeRoleWebSocketProtocol,
      `${activeRoleWebSocketBearerProtocolPrefix}${encodeBearerCarrierPart(accessToken)}`,
      `${activeRoleWebSocketSessionProtocolPrefix}${activeRoleSessionRef}`,
    ],
  } satisfies ActiveRoleWebSocketHandshake
}

export type AnalyticsManagerLiveWebSocketHandshakeResult =
  | {
      allowed: true
      audience: typeof analyticsManagerLiveWebSocketAudience
      contract: typeof analyticsManagerLiveWebSocketHandshakeContract
      handshake: ActiveRoleWebSocketHandshake
    }
  | ({
      contract: typeof analyticsManagerLiveWebSocketHandshakeContract
    } & ActiveRoleWebSocketAccessFailure)

export const buildAnalyticsManagerLiveWebSocketHandshake = (input: {
  wsUrl: string
  accessToken: string | null | undefined
  activeRoleSessionRef: string | null | undefined
  role: AuthRole | null | undefined
  reconnect?: ActiveRoleWebSocketReconnectCursor | null
}): AnalyticsManagerLiveWebSocketHandshakeResult => {
  const accessResult = resolveActiveRoleWebSocketAccess({
    audience: analyticsManagerLiveWebSocketAudience,
    accessToken: input.accessToken,
    activeRoleSessionRef: input.activeRoleSessionRef,
    role: input.role,
  })

  if (!accessResult.allowed) {
    return {
      ...accessResult,
      contract: analyticsManagerLiveWebSocketHandshakeContract,
    }
  }

  const url = toReplaySafeWebSocketUrl(input.wsUrl)
  url.pathname = analyticsManagerLiveWebSocketPath

  return {
    allowed: true,
    audience: analyticsManagerLiveWebSocketAudience,
    contract: analyticsManagerLiveWebSocketHandshakeContract,
    handshake: buildActiveRoleWebSocketHandshake({
      wsUrl: url.toString(),
      accessToken: input.accessToken ?? null,
      activeRoleSessionRef: input.activeRoleSessionRef ?? null,
      reconnect: input.reconnect,
    }),
  }
}

export type NotificationRealtimeWebSocketHandshakeResult =
  | {
      allowed: true
      audience: typeof notificationRealtimeWebSocketAudience
      contract: typeof notificationRealtimeWebSocketHandshakeContract
      handshake: ActiveRoleWebSocketHandshake
    }
  | ({
      contract: typeof notificationRealtimeWebSocketHandshakeContract
    } & ActiveRoleWebSocketAccessFailure)

export const buildNotificationRealtimeWebSocketHandshake = (input: {
  wsUrl: string
  accessToken: string | null | undefined
  activeRoleSessionRef: string | null | undefined
  role: AuthRole | null | undefined
  reconnect?: ActiveRoleWebSocketReconnectCursor | null
}): NotificationRealtimeWebSocketHandshakeResult => {
  const accessResult = resolveActiveRoleWebSocketAccess({
    audience: notificationRealtimeWebSocketAudience,
    accessToken: input.accessToken,
    activeRoleSessionRef: input.activeRoleSessionRef,
    role: input.role,
  })

  if (!accessResult.allowed) {
    return {
      ...accessResult,
      contract: notificationRealtimeWebSocketHandshakeContract,
    }
  }

  const url = toReplaySafeWebSocketUrl(input.wsUrl)
  url.pathname = notificationRealtimeWebSocketPath

  return {
    allowed: true,
    audience: notificationRealtimeWebSocketAudience,
    contract: notificationRealtimeWebSocketHandshakeContract,
    handshake: buildActiveRoleWebSocketHandshake({
      wsUrl: url.toString(),
      accessToken: input.accessToken ?? null,
      activeRoleSessionRef: input.activeRoleSessionRef ?? null,
      reconnect: input.reconnect,
    }),
  }
}
