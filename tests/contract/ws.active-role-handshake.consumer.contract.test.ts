import {
  CONTRACT_NOTES,
  activeRoleWebSocketFailurePolicies,
  activeRoleWebSocketHeartbeatRevalidationContract,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketReconnectQueryKeys,
  analyticsManagerLiveWebSocketAudience,
  analyticsManagerLiveWebSocketHandshakeContract,
  analyticsManagerLiveWebSocketPath,
  notificationRealtimeWebSocketApprovedRoles,
  notificationRealtimeWebSocketAudience,
  notificationRealtimeWebSocketHandshakeContract,
  notificationRealtimeWebSocketPath,
} from '@/contracts/ws/active-role-handshake.contract'
import {
  buildActiveRoleWebSocketHandshake,
  buildNotificationRealtimeWebSocketHandshake,
} from '@/services/ws/active-role-handshake'
import { describe, expect, it } from 'vitest'

describe('CDC Consumer Contract - Frontend active-role-only websocket handshake carrier', () => {
  it('defines the analytics manager live handshake as active-role-only with only the shared carrier protocols', () => {
    const handshake = buildActiveRoleWebSocketHandshake({
      wsUrl: `wss://api.cauppo.app${analyticsManagerLiveWebSocketPath}`,
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-123',
    })

    const url = new URL(handshake.url)

    expect(analyticsManagerLiveWebSocketHandshakeContract).toMatchObject({
      path: analyticsManagerLiveWebSocketPath,
      audience: analyticsManagerLiveWebSocketAudience,
      runtime: 'active-role-only',
      approvedRoles: ['MANAGER'],
      ownerExcluded: true,
      queryBearerAllowed: false,
      queryActiveRoleAllowed: false,
      heartbeatRevalidation: activeRoleWebSocketHeartbeatRevalidationContract,
    })
    expect(url.pathname).toBe(analyticsManagerLiveWebSocketPath)
    expect(handshake.protocols[0]).toBe(activeRoleWebSocketProtocol)
    expect(handshake.protocols[1]).toBe('cauppo.bearer.header.payload.signature')
    expect(handshake.protocols[2]).toBe('cauppo.active-role.active-role-session-ref-123')
    expect(handshake.protocols).toHaveLength(3)
    expect(url.searchParams.has('token')).toBe(false)
    expect(url.searchParams.has('accessToken')).toBe(false)
    expect(url.searchParams.has('activeRoleSessionRef')).toBe(false)
  })

  it('uses query params only for reconnect cursors and preserves the analytics route', () => {
    const handshake = buildActiveRoleWebSocketHandshake({
      wsUrl: `wss://api.cauppo.app${analyticsManagerLiveWebSocketPath}`,
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-123',
      reconnect: {
        lastEventAt: '2026-04-22T12:00:00Z',
        lastEventId: '6d0c0f3a-03d8-44f3-8841-d0fe30f20c08',
      },
    })

    const url = new URL(handshake.url)

    expect(url.pathname).toBe(analyticsManagerLiveWebSocketPath)
    expect(url.searchParams.get(activeRoleWebSocketReconnectQueryKeys.lastEventAt)).toBe(
      '2026-04-22T12:00:00Z',
    )
    expect(url.searchParams.get(activeRoleWebSocketReconnectQueryKeys.lastEventId)).toBe(
      '6d0c0f3a-03d8-44f3-8841-d0fe30f20c08',
    )
    expect([...url.searchParams.keys()].sort()).toEqual([
      activeRoleWebSocketReconnectQueryKeys.lastEventAt,
      activeRoleWebSocketReconnectQueryKeys.lastEventId,
    ])
  })

  it('requires both bearer and active-role state before a handshake can be attempted', () => {
    expect(() =>
      buildActiveRoleWebSocketHandshake({
        wsUrl: `wss://api.cauppo.app${analyticsManagerLiveWebSocketPath}`,
        accessToken: null,
        activeRoleSessionRef: 'active-role-session-ref-123',
      }),
    ).toThrow(/both bearer and active role state/i)

    expect(() =>
      buildActiveRoleWebSocketHandshake({
        wsUrl: `wss://api.cauppo.app${analyticsManagerLiveWebSocketPath}`,
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: null,
      }),
    ).toThrow(/both bearer and active role state/i)
  })

  it('fails closed when manager analytics live would otherwise normalize a whitespace-polluted bearer carrier token', () => {
    expect(
      buildActiveRoleWebSocketHandshake({
        wsUrl: `wss://api.cauppo.app${analyticsManagerLiveWebSocketPath}`,
        accessToken: ' header.payload.signature ',
        activeRoleSessionRef: 'active-role-session-ref-123',
      }),
    ).toMatchObject({
      allowed: false,
      audience: analyticsManagerLiveWebSocketAudience,
      failureCode: 'WEBSOCKET_AUTH_MISMATCH',
      reconnectPolicy: 'refresh-active-role',
      retryable: false,
      contract: analyticsManagerLiveWebSocketHandshakeContract,
    })
  })

  it('keeps the live analytics handshake scoped to manager-only admission and preserves owner exclusion', () => {
    expect(analyticsManagerLiveWebSocketHandshakeContract.approvedRoles).toEqual(['MANAGER'])
    expect(analyticsManagerLiveWebSocketHandshakeContract.ownerExcluded).toBe(true)
  })

  it('keeps mismatch and heartbeat-revalidation outcomes explicit for active-role-only handshakes', () => {
    expect(activeRoleWebSocketFailurePolicies.WEBSOCKET_AUTH_MISMATCH).toEqual({
      reconnectPolicy: 'refresh-active-role',
      retryable: false,
    })
    expect(activeRoleWebSocketFailurePolicies.WEBSOCKET_SESSION_REVOKED).toEqual({
      reconnectPolicy: 'reselect-role',
      retryable: false,
    })
    expect(activeRoleWebSocketFailurePolicies.WEBSOCKET_OWNER_REALTIME_FORBIDDEN).toEqual({
      reconnectPolicy: 'reselect-role',
      retryable: false,
    })
    expect(activeRoleWebSocketHeartbeatRevalidationContract).toEqual({
      required: true,
      trigger: 'heartbeat',
      failureCode: 'WEBSOCKET_SESSION_REVOKED',
      reconnectPolicy: 'reselect-role',
    })
    expect(CONTRACT_NOTES).toMatch(/active-role-only/i)
    expect(CONTRACT_NOTES).toMatch(/manager live analytics consumes that shared carrier/i)
    expect(CONTRACT_NOTES).toMatch(/owner realtime expansion remains out of scope/i)
    expect(CONTRACT_NOTES).toMatch(/heartbeat-time revalidation remains mandatory/i)
    expect(CONTRACT_NOTES).toMatch(/query-param JWT carryover/i)
  })

  it('defines notification /v1/ws as a customer and staff active-role-only handshake without leaking auth into query params', () => {
    expect(notificationRealtimeWebSocketHandshakeContract).toMatchObject({
      path: notificationRealtimeWebSocketPath,
      audience: notificationRealtimeWebSocketAudience,
      runtime: 'active-role-only',
      ownerExcluded: true,
      queryBearerAllowed: false,
      queryActiveRoleAllowed: false,
      approvedRoles: ['CUSTOMER', 'WAITER', 'CHEF', 'CASHIER', 'MANAGER'],
      heartbeatRevalidation: activeRoleWebSocketHeartbeatRevalidationContract,
    })

    expect(notificationRealtimeWebSocketApprovedRoles).toEqual([
      'CUSTOMER',
      'WAITER',
      'CHEF',
      'CASHIER',
      'MANAGER',
    ])

    const handshakeResult = buildNotificationRealtimeWebSocketHandshake({
      wsUrl: 'wss://api.cauppo.app/not-the-live-path?token=legacy&activeRoleSessionRef=legacy',
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-notification',
      role: 'WAITER',
      reconnect: {
        lastEventAt: '2026-04-22T12:00:00Z',
        lastEventId: '6d0c0f3a-03d8-44f3-8841-d0fe30f20c08',
      },
    })

    expect(handshakeResult.allowed).toBe(true)

    if (!handshakeResult.allowed) {
      throw new Error('Expected notification handshake to be allowed.')
    }

    const url = new URL(handshakeResult.handshake.url)

    expect(url.pathname).toBe(notificationRealtimeWebSocketPath)
    expect(handshakeResult.audience).toBe(notificationRealtimeWebSocketAudience)
    expect(handshakeResult.contract).toBe(notificationRealtimeWebSocketHandshakeContract)
    expect(handshakeResult.handshake.protocols[0]).toBe(activeRoleWebSocketProtocol)
    expect(handshakeResult.handshake.protocols[1]).toBe('cauppo.bearer.header.payload.signature')
    expect(handshakeResult.handshake.protocols).toHaveLength(3)
    expect(url.searchParams.get(activeRoleWebSocketReconnectQueryKeys.lastEventAt)).toBe(
      '2026-04-22T12:00:00Z',
    )
    expect(url.searchParams.get(activeRoleWebSocketReconnectQueryKeys.lastEventId)).toBe(
      '6d0c0f3a-03d8-44f3-8841-d0fe30f20c08',
    )
    expect(url.searchParams.has('token')).toBe(false)
    expect(url.searchParams.has('accessToken')).toBe(false)
    expect(url.searchParams.has('activeRoleSessionRef')).toBe(false)
  })

  it('keeps notification active-role-only scope aligned to customer and staff audiences while preserving owner exclusion', () => {
    expect(notificationRealtimeWebSocketApprovedRoles).toContain('CUSTOMER')
    expect(notificationRealtimeWebSocketApprovedRoles).not.toContain('OWNER')

    expect(
      buildNotificationRealtimeWebSocketHandshake({
        wsUrl: 'wss://api.cauppo.app/v1/ws',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-customer',
        role: 'CUSTOMER',
      }),
    ).toMatchObject({
      allowed: true,
      audience: notificationRealtimeWebSocketAudience,
      contract: notificationRealtimeWebSocketHandshakeContract,
    })
  })

  it('fails closed when notification /v1/ws would otherwise emit a malformed active-role carrier token for an approved staff audience', () => {
    expect(
      buildNotificationRealtimeWebSocketHandshake({
        wsUrl: 'wss://api.cauppo.app/v1/ws',
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref waiter',
        role: 'WAITER',
      }),
    ).toMatchObject({
      allowed: false,
      audience: notificationRealtimeWebSocketAudience,
      failureCode: 'WEBSOCKET_AUTH_MISMATCH',
      reconnectPolicy: 'refresh-active-role',
      retryable: false,
      contract: notificationRealtimeWebSocketHandshakeContract,
    })
  })
})
