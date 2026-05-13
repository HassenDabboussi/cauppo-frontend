import { act, cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  activeRoleWebSocketProtocol,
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

  constructor(_url: string | URL, _protocols?: string | string[]) {
    mockWebSocketInstances.push(this)
  }

  emitMessage(data: string) {
    for (const listener of this.listeners.message ?? []) {
      listener({ data })
    }
  }
}

const originalWebSocket = globalThis.WebSocket

describe('customer realtime integration', () => {
  beforeEach(() => {
    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket

    mockWebSocketInstances.length = 0
    mockDispatch.mockReset()
    mockUseAuthSession.mockReset()
    mockBuildNotificationRealtimeWebSocketHandshake.mockReset()
    mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReset()

    mockUseAuthSession.mockReturnValue({
      accessToken: 'header.payload.signature',
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-customer',
        selectedRole: {
          role: 'CUSTOMER',
          contextName: 'North Star Bistro',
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
          'cauppo.bearer.header.payload.signature',
          'cauppo.active-role.active-role-session-ref-customer',
        ],
      },
    })

    mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReturnValue({
      allowed: false,
      failureCode: 'WEBSOCKET_OWNER_REALTIME_FORBIDDEN',
      reconnectPolicy: 'reselect-role',
      retryable: false,
    })
  })

  afterEach(() => {
    cleanup()
    globalThis.WebSocket = originalWebSocket
  })

  it('invalidates customer order and feedback caches for customer-visible order updates', () => {
    render(
      <MemoryRouter initialEntries={['/profile/active-orders']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    expect(mockWebSocketInstances).toHaveLength(1)

    act(() => {
      mockWebSocketInstances[0]?.emitMessage(
        JSON.stringify({
          type: 'order_update',
          routingKey: 'feedback.submitted',
          restaurantId: 'restaurant-1',
          eventId: 'evt-feedback-submitted-1',
          occurredAt: '2026-05-07T12:10:00Z',
          data: {
            orderId: 'ord-101',
          },
        }),
      )
    })

    const invalidateAction = mockDispatch.mock.calls.find(
      ([action]: [Record<string, unknown>]) => action?.type === 'api/invalidateTags',
    )?.[0]

    expect(invalidateAction).toBeDefined()
    expect(invalidateAction.payload).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CustomerOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CustomerOrders', id: 'ord-101' }),
        expect.objectContaining({ type: 'CustomerFeedback', id: 'LIST' }),
      ]),
    )
  })
})
