import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Provider, useSelector } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  activeRoleWebSocketBearerProtocolPrefix,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketSessionProtocolPrefix,
  analyticsManagerLiveWebSocketHandshakeContract,
  notificationRealtimeWebSocketHandshakeContract,
} from '@/contracts/ws/active-role-handshake.contract'
import { ActiveRoleLiveWebSocketController } from '@/features/auth/active-role-live-websocket-controller'
import { analyticsApi } from '@/services/api/analytics-api'
import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'

const mockUseAuthSession = vi.fn()
const mockBuildNotificationRealtimeWebSocketHandshake = vi.fn()
const mockBuildAnalyticsManagerLiveWebSocketHandshake = vi.fn()

vi.mock('@/app/providers/auth-session-provider', () => ({
  useAuthSession: () => mockUseAuthSession(),
}))

vi.mock('@/services/ws/active-role-handshake', () => ({
  buildNotificationRealtimeWebSocketHandshake: (...args: unknown[]) =>
    mockBuildNotificationRealtimeWebSocketHandshake(...args),
  buildAnalyticsManagerLiveWebSocketHandshake: (...args: unknown[]) =>
    mockBuildAnalyticsManagerLiveWebSocketHandshake(...args),
}))

const originalWebSocket = globalThis.WebSocket
const mockWebSocketInstances: MockWebSocket[] = []
const webSocketConstructorSpy = vi.fn()

const overviewFixture = {
  date: '2026-04-28',
  restaurantId: 'restaurant-1',
  restaurantName: 'North Star Bistro',
  todayRevenue: 1250.5,
  todayOrdersCount: 45,
  todayAverageOrderValue: 27.79,
  activeOrdersCount: 5,
  servedOrdersCount: 40,
  paidOrdersCount: 39,
  cancelledOrdersCount: 2,
  revenueDelta: {
    value: 180.25,
    percentage: 16.8,
    direction: 'up',
    comparisonLabel: 'vs yesterday',
  },
  ordersDelta: {
    value: 6,
    percentage: 15.4,
    direction: 'up',
    comparisonLabel: 'vs yesterday',
  },
  averageOrderValueDelta: {
    value: 1.35,
    percentage: 5.1,
    direction: 'up',
    comparisonLabel: 'vs yesterday',
  },
  recentOrders: [
    {
      id: 'ord-045',
      tableNumber: '7',
      totalPrice: 32.5,
      status: 'READY',
      itemCount: 3,
      createdAt: '2026-04-28T14:30:00.000Z',
    },
    {
      id: 'ord-044',
      tableNumber: '2',
      totalPrice: 18,
      status: 'PREPARING',
      itemCount: 2,
      createdAt: '2026-04-28T14:25:00.000Z',
    },
  ],
  popularItems: [
    {
      menuItemId: 'item-1',
      name: 'Margherita Pizza',
      orderedCount: 12,
      revenue: 144,
    },
  ],
  revenueTrend: [
    {
      bucketStart: '2026-04-28T14:00:00.000Z',
      label: '2 PM',
      revenue: 240.5,
      ordersCount: 9,
    },
  ],
  freshness: {
    status: 'stale',
    asOf: '2026-04-28T14:35:00.000Z',
    source: 'rollup',
  },
} as const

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

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

type RootState = ReturnType<ReturnType<typeof createStore>['getState']>

function OverviewCacheProbe() {
  const overview = useSelector(
    (state: RootState) => analyticsApi.endpoints.getManagerOverview.select(undefined)(state).data,
  )

  return (
    <div>
      <p>{`Revenue probe: ${String(overview?.todayRevenue ?? 'missing')}`}</p>
      <p>{`Orders probe: ${String(overview?.todayOrdersCount ?? 'missing')}`}</p>
      <p>{`Active orders probe: ${String(overview?.activeOrdersCount ?? 'missing')}`}</p>
      <p>{`Served orders probe: ${String(overview?.servedOrdersCount ?? 'missing')}`}</p>
      <p>{`Lead order probe: ${overview?.recentOrders[0]?.id ?? 'missing'}`}</p>
      <p>{`Lead order status probe: ${overview?.recentOrders[0]?.status ?? 'missing'}`}</p>
      <p>{`Popular item probe: ${overview?.popularItems[0]?.name ?? 'missing'}`}</p>
      <p>{`Freshness probe: ${overview?.freshness.status ?? 'missing'}/${overview?.freshness.source ?? 'missing'}`}</p>
    </div>
  )
}

async function renderLiveHarness() {
  const store = createStore()

  await store.dispatch(
    analyticsApi.util.upsertQueryData('getManagerOverview', undefined, overviewFixture),
  )

  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/manager/overview']}>
        <ActiveRoleLiveWebSocketController />
        <OverviewCacheProbe />
      </MemoryRouter>
    </Provider>,
  )

  return {
    store,
    ...view,
  }
}

beforeEach(() => {
  vi.stubEnv('VITE_ANALYTICS_WS_URL', 'ws://localhost:8083')
  vi.stubEnv('VITE_WS_URL', 'ws://localhost:8084')

  globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket

  mockWebSocketInstances.length = 0
  webSocketConstructorSpy.mockReset()
  mockUseAuthSession.mockReset()
  mockBuildNotificationRealtimeWebSocketHandshake.mockReset()
  mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReset()

  mockUseAuthSession.mockReturnValue({
    accessToken: 'header.payload.signature',
    activeRole: {
      activeRoleSessionRef: 'active-role-session-ref-manager',
      selectedRole: {
        role: 'MANAGER',
        contextName: 'North Star Bistro',
      },
    },
    isRoleReady: true,
  })

  mockBuildNotificationRealtimeWebSocketHandshake.mockReturnValue({
    allowed: false,
    audience: 'notification-realtime',
    failureCode: 'WEBSOCKET_AUTH_MISSING',
    reconnectPolicy: 'refresh-active-role',
    retryable: false,
    contract: notificationRealtimeWebSocketHandshakeContract,
  })

  mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReturnValue({
    allowed: true,
    audience: 'analytics-manager-live',
    contract: analyticsManagerLiveWebSocketHandshakeContract,
    handshake: {
      url: 'ws://localhost:8083/v1/manager/analytics/live',
      protocols: [
        activeRoleWebSocketProtocol,
        `${activeRoleWebSocketBearerProtocolPrefix}header.payload.signature`,
        `${activeRoleWebSocketSessionProtocolPrefix}active-role-session-ref-manager`,
      ],
    },
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

afterAll(() => {
  globalThis.WebSocket = originalWebSocket
})

describe('manager overview live state', () => {
  it('promotes the cached overview snapshot back to fresh when a manager live update arrives on the overview route', async () => {
    await renderLiveHarness()

    await waitFor(() => {
      expect(webSocketConstructorSpy).toHaveBeenCalledTimes(1)
    })

    expect(screen.getByText('Revenue probe: 1250.5')).toBeInTheDocument()
    expect(screen.getByText('Lead order probe: ord-045')).toBeInTheDocument()
    expect(screen.getByText('Freshness probe: stale/rollup')).toBeInTheDocument()

    mockWebSocketInstances[0]?.emitMessage(
      JSON.stringify({
        type: 'analytics.live_update',
        timestamp: '2026-04-28T15:00:00.000Z',
        data: {
          todayRevenue: 1600,
          todayOrdersCount: 52,
          todayAverageOrderValue: 30.77,
          activeOrdersCount: 6,
          servedOrdersCount: 46,
          lastOrder: {
            id: 'ord-052',
            tableNumber: '9',
            totalPrice: 44.2,
            status: 'PENDING',
            itemCount: 4,
            createdAt: '2026-04-28T15:00:00.000Z',
          },
        },
      }),
    )

    await waitFor(() => {
      expect(screen.getByText('Revenue probe: 1600')).toBeInTheDocument()
    })

    expect(screen.getByText('Orders probe: 52')).toBeInTheDocument()
    expect(screen.getByText('Active orders probe: 6')).toBeInTheDocument()
    expect(screen.getByText('Served orders probe: 46')).toBeInTheDocument()
    expect(screen.getByText('Lead order probe: ord-052')).toBeInTheDocument()
    expect(screen.getByText('Lead order status probe: PENDING')).toBeInTheDocument()
    expect(screen.getByText('Freshness probe: fresh/websocket')).toBeInTheDocument()
  })

  it('applies popular-item refreshes and order-status updates without requiring a route reload', async () => {
    await renderLiveHarness()

    await waitFor(() => {
      expect(webSocketConstructorSpy).toHaveBeenCalledTimes(1)
    })

    mockWebSocketInstances[0]?.emitMessage(
      JSON.stringify({
        type: 'analytics.popular_items',
        timestamp: '2026-04-28T15:05:00.000Z',
        data: {
          popularItems: [
            {
              menuItemId: 'item-3',
              name: 'Truffle Fries',
              orderedCount: 14,
              revenue: 154,
            },
          ],
        },
      }),
    )

    await waitFor(() => {
      expect(screen.getByText('Popular item probe: Truffle Fries')).toBeInTheDocument()
    })

    mockWebSocketInstances[0]?.emitMessage(
      JSON.stringify({
        type: 'order.status_changed',
        timestamp: '2026-04-28T15:06:00.000Z',
        data: {
          orderId: 'ord-045',
          tableNumber: '7',
          previousStatus: 'READY',
          newStatus: 'SERVED',
          activeOrdersCount: 4,
          servedOrdersCount: 41,
        },
      }),
    )

    await waitFor(() => {
      expect(screen.getByText('Lead order status probe: SERVED')).toBeInTheDocument()
    })

    expect(screen.getByText('Active orders probe: 4')).toBeInTheDocument()
    expect(screen.getByText('Served orders probe: 41')).toBeInTheDocument()
    expect(screen.getByText('Freshness probe: fresh/websocket')).toBeInTheDocument()
  })
})
