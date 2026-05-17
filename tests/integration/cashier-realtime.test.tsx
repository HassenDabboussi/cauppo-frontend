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

  emitOpen() {
    for (const listener of this.listeners.open ?? []) {
      listener({})
    }
  }

  emitMessage(data: string) {
    for (const listener of this.listeners.message ?? []) {
      listener({ data })
    }
  }

  emitClose() {
    this.readyState = MockWebSocket.CLOSED
    for (const listener of this.listeners.close ?? []) {
      listener({})
    }
  }
}

const originalWebSocket = globalThis.WebSocket

describe('cashier realtime integration', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket

    mockWebSocketInstances.length = 0
    mockDispatch.mockReset()
    mockUseAuthSession.mockReset()
    mockBuildNotificationRealtimeWebSocketHandshake.mockReset()
    mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReset()

    mockUseAuthSession.mockReturnValue({
      accessToken: 'header.payload.signature',
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-cashier',
        selectedRole: {
          role: 'CASHIER',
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
          'cauppo.active-role.active-role-session-ref-cashier',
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
    vi.useRealTimers()
  })

  it('silently invalidates cashier cache state for cashier-relevant order_update messages', async () => {
    const dispatchEventSpy = vi.spyOn(window, 'dispatchEvent')

    render(
      <MemoryRouter initialEntries={['/cashier']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    expect(mockWebSocketInstances).toHaveLength(1)

    const socket = mockWebSocketInstances[0]
    socket.emitOpen()
    mockDispatch.mockClear()

    act(() => {
      socket.emitMessage(
        JSON.stringify({
          type: 'order_update',
          routingKey: 'order.paid',
          restaurantId: 'restaurant-1',
          eventId: 'evt-cashier-paid-1',
          occurredAt: '2026-05-06T11:10:00Z',
          data: {
            orderId: 'ord-101',
            paidBy: 'cashier-user-1',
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
        expect.objectContaining({ type: 'CashierOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CashierSummary', id: 'CURRENT' }),
        expect.objectContaining({ type: 'CashierOrders', id: 'ord-101' }),
      ]),
    )

    expect(dispatchEventSpy).not.toHaveBeenCalled()
  })

  it('forces authoritative cashier refetch on websocket reconnect', async () => {
    render(
      <MemoryRouter initialEntries={['/cashier']}>
        <ActiveRoleLiveWebSocketController />
      </MemoryRouter>,
    )

    expect(mockWebSocketInstances).toHaveLength(1)

    const firstSocket = mockWebSocketInstances[0]
    firstSocket.emitOpen()
    mockDispatch.mockClear()

    act(() => {
      firstSocket.emitClose()
      vi.advanceTimersByTime(1000)
    })

    expect(mockWebSocketInstances).toHaveLength(2)

    const secondSocket = mockWebSocketInstances[1]
    act(() => {
      secondSocket.emitOpen()
    })

    const invalidateAction = mockDispatch.mock.calls.find(
      ([action]: [Record<string, unknown>]) => action?.type === 'api/invalidateTags',
    )?.[0]

    expect(invalidateAction).toBeDefined()
    expect(invalidateAction.payload).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CashierOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CashierSummary', id: 'CURRENT' }),
      ]),
    )
  })
})
