import type { AuthRole } from '@/contracts/rest/auth.contract'
import {
  type ActiveRoleWebSocketHandshake,
  type ActiveRoleWebSocketReconnectCursor,
  activeRoleWebSocketBearerProtocolPrefix,
  activeRoleWebSocketProofOnlyProtocol,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketReconnectQueryKeys,
  activeRoleWebSocketSessionProtocolPrefix,
  notificationRealtimeWebSocketAudience,
  notificationRealtimeWebSocketHandshakeContract,
  notificationRealtimeWebSocketPath,
} from '@/contracts/ws/active-role-handshake.contract'
import { resolveActiveRoleWebSocketProofGate } from '@/lib/active-role-websocket-proof'

const encodeBearerCarrierPart = (value: string): string => {
  const binary = Array.from(new TextEncoder().encode(value), (character) =>
    String.fromCharCode(character),
  ).join('')

  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/u, '')
}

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

export const buildActiveRoleWebSocketHandshake = (input: {
  wsUrl: string
  accessToken: string | null
  activeRoleSessionRef: string | null
  reconnect?: ActiveRoleWebSocketReconnectCursor | null
}): ActiveRoleWebSocketHandshake => {
  const accessToken = input.accessToken?.trim() ?? ''
  const activeRoleSessionRef = input.activeRoleSessionRef?.trim() ?? ''
  const reconnect = normalizeReconnectCursor(input.reconnect)

  if (!accessToken || !activeRoleSessionRef) {
    throw new Error('An eligible websocket handshake requires both bearer and active role state.')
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
      activeRoleWebSocketProofOnlyProtocol,
    ],
  } satisfies ActiveRoleWebSocketHandshake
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
    } & ReturnType<typeof resolveActiveRoleWebSocketProofGate>)

export const buildNotificationRealtimeWebSocketHandshake = (input: {
  wsUrl: string
  proofLaneEnabled: boolean
  accessToken: string | null | undefined
  activeRoleSessionRef: string | null | undefined
  role: AuthRole | null | undefined
  reconnect?: ActiveRoleWebSocketReconnectCursor | null
}): NotificationRealtimeWebSocketHandshakeResult => {
  const proofGate = resolveActiveRoleWebSocketProofGate({
    audience: notificationRealtimeWebSocketAudience,
    proofLaneEnabled: input.proofLaneEnabled,
    accessToken: input.accessToken,
    activeRoleSessionRef: input.activeRoleSessionRef,
    role: input.role,
  })

  if (!proofGate.allowed) {
    return {
      ...proofGate,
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
