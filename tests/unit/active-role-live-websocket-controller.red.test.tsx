import { cleanup, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  activeRoleWebSocketBearerProtocolPrefix,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketSessionProtocolPrefix,
  analyticsManagerLiveWebSocketHandshakeContract,
  notificationRealtimeWebSocketHandshakeContract,
} from '@/contracts/ws/active-role-handshake.contract'

const mockUseAuthSession = vi.fn()
const mockDispatch = vi.fn()
const mockBuildNotificationRealtimeWebSocketHandshake = vi.fn()
const mockBuildAnalyticsManagerLiveWebSocketHandshake = vi.fn()

vi.mock('@/app/providers/auth-session-provider', () => ({
  useAuthSession: () => mockUseAuthSession(),
}))

vi.mock('@/store/store', () => ({
  useAppDispatch: () => mockDispatch,
}))

vi.mock('@/services/ws/active-role-handshake', () => ({
  buildNotificationRealtimeWebSocketHandshake: (...args: unknown[]) =>
    mockBuildNotificationRealtimeWebSocketHandshake(...args),
  buildAnalyticsManagerLiveWebSocketHandshake: (...args: unknown[]) =>
    mockBuildAnalyticsManagerLiveWebSocketHandshake(...args),
}))

import { ActiveRoleLiveWebSocketController } from '@/features/auth/active-role-live-websocket-controller'

const webSocketConstructorSpy = vi.fn()

const mockWebSocketInstances: MockWebSocket[] = []

class MockWebSocket {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3

  readyState = MockWebSocket.OPEN
  listeners: Record<string, Array<(event: { data?: string }) => void>> = {}
  addEventListener = vi.fn((eventName: string, listener: (event: { data?: string }) => void) => {
    this.listeners[eventName] = [...(this.listeners[eventName] ?? []), listener]
  })
  close = vi.fn()

  constructor(url: string | URL, protocols?: string | string[]) {
    mockWebSocketInstances.push(this)
    webSocketConstructorSpy(url, protocols)
  }

  emitMessage(data: string) {
    for (const listener of this.listeners.message ?? []) {
      listener({ data })
    }
  }
}

const originalWebSocket = globalThis.WebSocket

describe('ActiveRoleLiveWebSocketController red boundary', () => {
  beforeEach(() => {
    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket

    webSocketConstructorSpy.mockReset()
    mockWebSocketInstances.length = 0
    mockDispatch.mockReset()
    mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReset()
    mockBuildNotificationRealtimeWebSocketHandshake.mockReset()
    mockUseAuthSession.mockReset()

    mockUseAuthSession.mockReturnValue({
      accessToken: 'header.payload.signature',
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-waiter',
        selectedRole: {
          role: 'WAITER',
          contextName: 'Test Restaurant',
        },
      },
      isRoleReady: true,
    })

    mockBuildNotificationRealtimeWebSocketHandshake.mockReturnValue({
      allowed: true,
      audience: 'notification-realtime',
      contract: notificationRealtimeWebSocketHandshakeContract,
      handshake: {
        url: 'ws://localhost:8084/v1/ws',
        protocols: [
          activeRoleWebSocketProtocol,
          'cauppo.bearer.aGVhZGVyLnBheWxvYWQuc2lnbmF0dXJl',
          'cauppo.active-role.active-role-session-ref-waiter',
          'cauppo.actor.subject.browser-forged',
        ],
      },
    })
  })

  afterEach(() => {
    cleanup()
    globalThis.WebSocket = originalWebSocket
  })

  it('fails closed when a browser-forged internal actor protocol is appended to the notification handshake', async () => {
    render(
      <MemoryRouter initialEntries={['/waiter/orders']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(mockBuildNotificationRealtimeWebSocketHandshake).toHaveBeenCalledTimes(1)
    })

    expect(webSocketConstructorSpy).not.toHaveBeenCalled()
  })

  it('fails closed when the notification handshake carries an empty bearer subprotocol on an otherwise approved staff route while the active-role carrier remains present', async () => {
    mockBuildNotificationRealtimeWebSocketHandshake.mockReturnValue({
      allowed: true,
      audience: 'notification-realtime',
      contract: notificationRealtimeWebSocketHandshakeContract,
      handshake: {
        url: 'ws://localhost:8084/v1/ws',
        protocols: [
          activeRoleWebSocketProtocol,
          activeRoleWebSocketBearerProtocolPrefix,
          `${activeRoleWebSocketSessionProtocolPrefix}active-role-session-ref-waiter`,
        ],
      },
    })

    render(
      <MemoryRouter initialEntries={['/waiter/orders']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(mockBuildNotificationRealtimeWebSocketHandshake).toHaveBeenCalledTimes(1)
    })

    expect(webSocketConstructorSpy).not.toHaveBeenCalled()
  })

  it('fails closed when a browser-forged internal actor protocol is appended to the manager analytics handshake', async () => {
    mockUseAuthSession.mockReturnValue({
      accessToken: 'header.payload.signature',
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-manager',
        selectedRole: {
          role: 'MANAGER',
          contextName: 'Test Restaurant',
        },
      },
      isRoleReady: true,
    })

    mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReturnValue({
      allowed: true,
      audience: 'analytics-manager-live',
      contract: analyticsManagerLiveWebSocketHandshakeContract,
      handshake: {
        url: 'ws://localhost:8083/v1/manager/analytics/live',
        protocols: [
          activeRoleWebSocketProtocol,
          'cauppo.bearer.aGVhZGVyLnBheWxvYWQuc2lnbmF0dXJl',
          'cauppo.active-role.active-role-session-ref-manager',
          'cauppo.actor.subject.browser-forged',
        ],
      },
    })

    render(
      <MemoryRouter initialEntries={['/manager/analytics']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(mockBuildAnalyticsManagerLiveWebSocketHandshake).toHaveBeenCalledTimes(1)
    })

    expect(webSocketConstructorSpy).not.toHaveBeenCalled()
  })

  it('fails closed when the manager analytics handshake carries an empty active-role subprotocol on the approved route', async () => {
    mockUseAuthSession.mockReturnValue({
      accessToken: 'header.payload.signature',
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-manager',
        selectedRole: {
          role: 'MANAGER',
          contextName: 'Test Restaurant',
        },
      },
      isRoleReady: true,
    })

    mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReturnValue({
      allowed: true,
      audience: 'analytics-manager-live',
      contract: analyticsManagerLiveWebSocketHandshakeContract,
      handshake: {
        url: 'ws://localhost:8083/v1/manager/analytics/live',
        protocols: [
          activeRoleWebSocketProtocol,
          'cauppo.bearer.aGVhZGVyLnBheWxvYWQuc2lnbmF0dXJl',
          activeRoleWebSocketSessionProtocolPrefix,
        ],
      },
    })

    render(
      <MemoryRouter initialEntries={['/manager/analytics']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(mockBuildAnalyticsManagerLiveWebSocketHandshake).toHaveBeenCalledTimes(1)
    })

    expect(webSocketConstructorSpy).not.toHaveBeenCalled()
  })

  it('fails closed when the manager analytics handshake carries an empty bearer subprotocol on the approved route while the active-role carrier remains present', async () => {
    mockUseAuthSession.mockReturnValue({
      accessToken: 'header.payload.signature',
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-manager',
        selectedRole: {
          role: 'MANAGER',
          contextName: 'Test Restaurant',
        },
      },
      isRoleReady: true,
    })

    mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReturnValue({
      allowed: true,
      audience: 'analytics-manager-live',
      contract: analyticsManagerLiveWebSocketHandshakeContract,
      handshake: {
        url: 'ws://localhost:8083/v1/manager/analytics/live',
        protocols: [
          activeRoleWebSocketProtocol,
          activeRoleWebSocketBearerProtocolPrefix,
          'cauppo.active-role.active-role-session-ref-manager',
        ],
      },
    })

    render(
      <MemoryRouter initialEntries={['/manager/analytics']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(mockBuildAnalyticsManagerLiveWebSocketHandshake).toHaveBeenCalledTimes(1)
    })

    expect(webSocketConstructorSpy).not.toHaveBeenCalled()
  })

  it('opens active-role recovery when the current notification websocket reports a session revocation', async () => {
    mockBuildNotificationRealtimeWebSocketHandshake.mockReturnValue({
      allowed: true,
      audience: 'notification-realtime',
      contract: notificationRealtimeWebSocketHandshakeContract,
      handshake: {
        url: 'ws://localhost:8084/v1/ws',
        protocols: [
          activeRoleWebSocketProtocol,
          `${activeRoleWebSocketBearerProtocolPrefix}header.payload.signature`,
          `${activeRoleWebSocketSessionProtocolPrefix}active-role-session-ref-waiter`,
        ],
      },
    })

    render(
      <MemoryRouter initialEntries={['/waiter/orders']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(webSocketConstructorSpy).toHaveBeenCalledTimes(1)
    })

    mockWebSocketInstances[0]?.emitMessage(
      JSON.stringify({
        type: 'auth_failure',
        code: 'WEBSOCKET_SESSION_REVOKED',
        message: 'Active role session was revoked.',
        reconnectPolicy: 'refresh-active-role',
        retryable: false,
        path: '/v1/ws',
        traceId: 'trace-current-session-revoked',
      }),
    )

    expect(mockDispatch).toHaveBeenCalledWith({
      payload: undefined,
      type: 'auth/clearActiveRole',
    })
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'auth/setRecoveryState' }),
    )
  })

  it('ignores notification websocket auth failures from a logged-out active-role session', async () => {
    mockBuildNotificationRealtimeWebSocketHandshake.mockReturnValue({
      allowed: true,
      audience: 'notification-realtime',
      contract: notificationRealtimeWebSocketHandshakeContract,
      handshake: {
        url: 'ws://localhost:8084/v1/ws',
        protocols: [
          activeRoleWebSocketProtocol,
          `${activeRoleWebSocketBearerProtocolPrefix}header.payload.signature`,
          `${activeRoleWebSocketSessionProtocolPrefix}active-role-session-ref-waiter`,
        ],
      },
    })

    const { rerender } = render(
      <MemoryRouter initialEntries={['/waiter/orders']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(webSocketConstructorSpy).toHaveBeenCalledTimes(1)
    })

    mockUseAuthSession.mockReturnValue({
      accessToken: 'fresh-login-token',
      activeRole: null,
      isRoleReady: false,
    })
    mockBuildNotificationRealtimeWebSocketHandshake.mockReturnValue({
      allowed: false,
      audience: 'notification-realtime',
      failureCode: 'WEBSOCKET_AUTH_MISSING',
      reconnectPolicy: 'refresh-active-role',
      retryable: false,
    })
    mockDispatch.mockReset()

    rerender(
      <MemoryRouter initialEntries={['/login']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    mockWebSocketInstances[0]?.emitMessage(
      JSON.stringify({
        type: 'auth_failure',
        code: 'WEBSOCKET_SESSION_REVOKED',
        message: 'Previous active role session was revoked.',
        reconnectPolicy: 'refresh-active-role',
        retryable: false,
        path: '/v1/ws',
        traceId: 'trace-stale-session-revoked',
      }),
    )

    expect(mockDispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'auth/setRecoveryState' }),
    )
  })
})