import {
  CONTRACT_NOTES,
  activeRoleWebSocketFailurePolicies,
  activeRoleWebSocketProofOnlyProtocol,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketReconnectQueryKeys,
  analyticsManagerLiveWebSocketAudience,
  analyticsManagerLiveWebSocketPath,
  notificationRealtimeWebSocketApprovedRoles,
  notificationRealtimeWebSocketAudience,
  notificationRealtimeWebSocketHandshakeContract,
  notificationRealtimeWebSocketPath,
} from '@/contracts/ws/active-role-handshake.contract'
import { resolveActiveRoleWebSocketProofGate } from '@/lib/active-role-websocket-proof'
import {
  buildActiveRoleWebSocketHandshake,
  buildNotificationRealtimeWebSocketHandshake,
} from '@/services/ws/active-role-handshake'
import { describe, expect, it } from 'vitest'

describe('CDC Consumer Contract - Frontend manager live websocket active-role carrier', () => {
  it('builds the manager-live handshake on the canonical analytics path and keeps auth values out of the URL', () => {
    const handshake = buildActiveRoleWebSocketHandshake({
      wsUrl: `wss://api.cauppo.app${analyticsManagerLiveWebSocketPath}`,
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-123',
    })

    const url = new URL(handshake.url)

    expect(url.pathname).toBe(analyticsManagerLiveWebSocketPath)
    expect(handshake.protocols[0]).toBe(activeRoleWebSocketProtocol)
    expect(handshake.protocols[3]).toBe(activeRoleWebSocketProofOnlyProtocol)
    expect(handshake.protocols[1]).toMatch(/^cauppo\.bearer\.[A-Za-z0-9_-]+$/)
    expect(handshake.protocols[2]).toBe('cauppo.active-role.active-role-session-ref-123')
    expect(url.searchParams.has('token')).toBe(false)
    expect(url.searchParams.has('accessToken')).toBe(false)
    expect(url.searchParams.has('activeRoleSessionRef')).toBe(false)
  })

  it('uses query params only for manager-live reconnect cursors and preserves the analytics route', () => {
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

  it('requires both bearer and active-role state before a proof-only handshake can be attempted', () => {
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

  it('keeps manager-live proof gating explicit for MANAGER-only admission and preserved OWNER exclusion', () => {
    expect(
      resolveActiveRoleWebSocketProofGate({
        audience: analyticsManagerLiveWebSocketAudience,
        proofLaneEnabled: true,
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-manager',
        role: 'MANAGER',
      }),
    ).toEqual({
      allowed: true,
      audience: analyticsManagerLiveWebSocketAudience,
    })

    expect(
      resolveActiveRoleWebSocketProofGate({
        audience: analyticsManagerLiveWebSocketAudience,
        proofLaneEnabled: true,
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-owner',
        role: 'OWNER',
      }),
    ).toEqual({
      allowed: false,
      audience: analyticsManagerLiveWebSocketAudience,
      failureCode: 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN',
      reconnectPolicy: 'stop-until-proof-lane-enabled',
      retryable: false,
    })
  })

  it('keeps mismatch and no-live-activation reconnect policy explicit for manager live', () => {
    expect(activeRoleWebSocketFailurePolicies.WEBSOCKET_AUTH_MISMATCH).toEqual({
      reconnectPolicy: 'refresh-active-role',
      retryable: false,
    })
    expect(activeRoleWebSocketFailurePolicies.WEBSOCKET_PROOF_LANE_DISABLED).toEqual({
      reconnectPolicy: 'stop-until-proof-lane-enabled',
      retryable: false,
    })
    expect(CONTRACT_NOTES).toMatch(/legacy-only/i)
    expect(CONTRACT_NOTES).toMatch(/manager live analytics consumes that shared carrier/i)
    expect(CONTRACT_NOTES).toMatch(/OWNER analytics remains REST-only/i)
    expect(CONTRACT_NOTES).toMatch(/query-param JWT carryover/i)
  })

  it('builds notification proof-lane handshakes on the canonical /v1/ws carrier without widening audiences or leaking auth into query params', () => {
    expect(notificationRealtimeWebSocketHandshakeContract).toMatchObject({
      path: notificationRealtimeWebSocketPath,
      audience: notificationRealtimeWebSocketAudience,
      runtime: 'legacy-only',
      lane: 'proof-only',
      ownerExcluded: true,
      queryBearerAllowed: false,
      queryActiveRoleAllowed: false,
      approvedRoles: ['CUSTOMER', 'WAITER', 'CHEF', 'CASHIER', 'MANAGER'],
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
      proofLaneEnabled: true,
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
      throw new Error('Expected notification proof-lane handshake to be allowed.')
    }

    const url = new URL(handshakeResult.handshake.url)

    expect(url.pathname).toBe(notificationRealtimeWebSocketPath)
    expect(handshakeResult.audience).toBe(notificationRealtimeWebSocketAudience)
    expect(handshakeResult.contract).toBe(notificationRealtimeWebSocketHandshakeContract)
    expect(handshakeResult.handshake.protocols[0]).toBe(activeRoleWebSocketProtocol)
    expect(handshakeResult.handshake.protocols[3]).toBe(activeRoleWebSocketProofOnlyProtocol)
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

  it('keeps notification proof gating restricted to the approved realtime audiences and excludes OWNER', () => {
    for (const role of notificationRealtimeWebSocketApprovedRoles) {
      expect(
        resolveActiveRoleWebSocketProofGate({
          audience: notificationRealtimeWebSocketAudience,
          proofLaneEnabled: true,
          accessToken: 'header.payload.signature',
          activeRoleSessionRef: `active-role-session-ref-${role.toLowerCase()}`,
          role,
        }),
      ).toEqual({
        allowed: true,
        audience: notificationRealtimeWebSocketAudience,
      })
    }

    expect(
      resolveActiveRoleWebSocketProofGate({
        audience: notificationRealtimeWebSocketAudience,
        proofLaneEnabled: true,
        accessToken: 'header.payload.signature',
        activeRoleSessionRef: 'active-role-session-ref-owner',
        role: 'OWNER',
      }),
    ).toEqual({
      allowed: false,
      audience: notificationRealtimeWebSocketAudience,
      failureCode: 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN',
      reconnectPolicy: 'stop-until-proof-lane-enabled',
      retryable: false,
    })
  })
})
