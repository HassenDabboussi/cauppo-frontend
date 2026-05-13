import { describe, expect, it } from 'vitest'

import {
  activeRoleWebSocketProtocol,
  notificationRealtimeWebSocketAudience,
  notificationRealtimeWebSocketHandshakeContract,
  notificationRealtimeWebSocketPath,
} from '@/contracts/ws/active-role-handshake.contract'
import {
  activeRoleWebSocketAllowedRolesByAudience,
  buildActiveRoleWebSocketAuthFailureEnvelope,
  isActiveRoleWebSocketAuthFailureEnvelope,
  resolveActiveRoleWebSocketAccess,
} from '@/lib/active-role-websocket-proof'
import {
  buildActiveRoleWebSocketHandshake,
  buildNotificationRealtimeWebSocketHandshake,
} from '@/services/ws/active-role-handshake'

describe('active role websocket access rules', () => {
  it('admits manager analytics audiences when bearer and active-role state are present', () => {
    expect(
      resolveActiveRoleWebSocketAccess({
        audience: 'analytics-manager-live',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-manager',
        role: 'MANAGER',
      }),
    ).toEqual({
      allowed: true,
      audience: 'analytics-manager-live',
    })
  })

  it('keeps owner realtime excluded on all live websocket audiences', () => {
    expect(
      resolveActiveRoleWebSocketAccess({
        audience: 'notification-realtime',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-owner',
        role: 'OWNER',
      }),
    ).toEqual({
      allowed: false,
      audience: 'notification-realtime',
      failureCode: 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN',
      reconnectPolicy: 'reselect-role',
      retryable: false,
    })
  })

  it('fails closed when bearer or active-role state is missing', () => {
    expect(
      resolveActiveRoleWebSocketAccess({
        audience: 'notification-realtime',
        accessToken: null,
        activeRoleSessionRef: 'active-role-session-ref-waiter',
        role: 'WAITER',
      }),
    ).toEqual({
      allowed: false,
      audience: 'notification-realtime',
      failureCode: 'WEBSOCKET_AUTH_MISSING',
      reconnectPolicy: 'refresh-active-role',
      retryable: false,
    })
  })

  it('fails closed when the role does not match the requested audience', () => {
    expect(
      resolveActiveRoleWebSocketAccess({
        audience: 'analytics-manager-live',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-customer',
        role: 'CUSTOMER',
      }),
    ).toEqual({
      allowed: false,
      audience: 'analytics-manager-live',
      failureCode: 'WEBSOCKET_AUTH_MISMATCH',
      reconnectPolicy: 'refresh-active-role',
      retryable: false,
    })
  })

  it('builds and recognizes the shared auth-failure envelope shape', () => {
    const envelope = buildActiveRoleWebSocketAuthFailureEnvelope({
      code: 'WEBSOCKET_SESSION_REVOKED',
      message: 'The active-role session was revoked after connect.',
      path: '/v1/ws',
      traceId: 'trace-active-role-revoke',
    })

    expect(isActiveRoleWebSocketAuthFailureEnvelope(envelope)).toBe(true)
    expect(envelope).toEqual({
      type: 'auth_failure',
      code: 'WEBSOCKET_SESSION_REVOKED',
      message: 'The active-role session was revoked after connect.',
      reconnectPolicy: 'reselect-role',
      retryable: false,
      path: '/v1/ws',
      traceId: 'trace-active-role-revoke',
    })
  })

  it('keeps the audience role maps explicit for downstream websocket tasks', () => {
    expect(activeRoleWebSocketAllowedRolesByAudience['analytics-manager-live']).toEqual(['MANAGER'])
    expect(activeRoleWebSocketAllowedRolesByAudience['notification-realtime']).toEqual([
      'CUSTOMER',
      'WAITER',
      'CHEF',
      'CASHIER',
      'MANAGER',
    ])
  })

  it('admits CUSTOMER audiences on the canonical /v1/ws realtime path', () => {
    expect(
      buildNotificationRealtimeWebSocketHandshake({
        wsUrl: 'wss://api.cauppo.app/v1/ws',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-customer',
        role: 'CUSTOMER',
      }),
    ).toEqual({
      allowed: true,
      audience: notificationRealtimeWebSocketAudience,
      contract: notificationRealtimeWebSocketHandshakeContract,
      handshake: {
        url: 'wss://api.cauppo.app/v1/ws',
        protocols: [
          activeRoleWebSocketProtocol,
          'cauppo.bearer.header.payload.signature',
          'cauppo.active-role.active-role-session-ref-customer',
        ],
      },
    })
  })

  it.each(['CUSTOMER', 'WAITER', 'CHEF', 'CASHIER', 'MANAGER'] as const)(
    'builds the /v1/ws live active-role carrier for approved %s audiences',
    (role) => {
      const result = buildNotificationRealtimeWebSocketHandshake({
        wsUrl: 'wss://api.cauppo.app/legacy-notification?token=legacy&foo=bar',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: `active-role-session-ref-${role.toLowerCase()}`,
        role,
        reconnect: {
          lastEventAt: '2026-04-24T10:00:00Z',
          lastEventId: 'evt-active-role-1',
        },
      })

      expect(result.allowed).toBe(true)

      if (!('handshake' in result)) {
        throw new Error('Expected notification handshake to be allowed.')
      }

      const url = new URL(result.handshake.url)

      expect(result.audience).toBe(notificationRealtimeWebSocketAudience)
      expect(result.contract).toEqual(notificationRealtimeWebSocketHandshakeContract)
      expect(url.pathname).toBe(notificationRealtimeWebSocketPath)
      expect(Array.from(url.searchParams.entries())).toEqual([
        ['lastEventAt', '2026-04-24T10:00:00Z'],
        ['lastEventId', 'evt-active-role-1'],
      ])
      expect(result.handshake.protocols[0]).toBe(activeRoleWebSocketProtocol)
      expect(result.handshake.protocols[1]).toBe('cauppo.bearer.header.payload.signature')
      expect(result.handshake.protocols[2]).toBe(
        `cauppo.active-role.active-role-session-ref-${role.toLowerCase()}`,
      )
      expect(result.handshake.protocols).toHaveLength(3)
    },
  )

  it('keeps shared websocket carrier URLs replay-safe by dropping pre-existing query params', () => {
    const handshake = buildActiveRoleWebSocketHandshake({
      wsUrl:
        'wss://api.cauppo.app/v1/ws?token=legacy-bearer&activeRoleSessionRef=legacy-active-role&foo=bar',
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-manager',
      reconnect: {
        lastEventAt: '2026-04-24T10:05:00Z',
      },
    })

    const url = new URL(handshake.url)

    expect(url.pathname).toBe(notificationRealtimeWebSocketPath)
    expect(Array.from(url.searchParams.entries())).toEqual([
      ['lastEventAt', '2026-04-24T10:05:00Z'],
    ])
  })

  it('preserves owner exclusion when /v1/ws active-role-only handshakes are requested', () => {
    expect(
      buildNotificationRealtimeWebSocketHandshake({
        wsUrl: 'wss://api.cauppo.app/v1/ws',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-owner',
        role: 'OWNER',
      }),
    ).toEqual({
      allowed: false,
      audience: notificationRealtimeWebSocketAudience,
      failureCode: 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN',
      reconnectPolicy: 'reselect-role',
      retryable: false,
      contract: notificationRealtimeWebSocketHandshakeContract,
    })
  })
})
