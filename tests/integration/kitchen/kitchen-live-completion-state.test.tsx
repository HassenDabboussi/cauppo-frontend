import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Provider, useSelector } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  activeRoleWebSocketBearerProtocolPrefix,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketSessionProtocolPrefix,
  notificationRealtimeWebSocketHandshakeContract,
} from '@/contracts/ws/active-role-handshake.contract'
import { ActiveRoleLiveWebSocketController } from '@/features/auth/active-role-live-websocket-controller'
import { KitchenCompletionPanel } from '@/pages/kitchen/kitchen-completion-panel'
import { KitchenReadyPanel } from '@/pages/kitchen/kitchen-ready-panel'
import { KitchenHeader } from '@/components/kitchen/kitchen-header'
import { baseApi } from '@/services/api/base-api'
import { kitchenApi } from '@/services/api/kitchen-api'
import { authReducer, setAuthenticatedSession } from '@/store/auth-slice'

const mockUseAuthSession = vi.fn()
const mockUseLogout = vi.fn()
const mockBuildNotificationRealtimeWebSocketHandshake = vi.fn()
const mockBuildAnalyticsManagerLiveWebSocketHandshake = vi.fn()

vi.mock('@/app/providers/auth-session-provider', () => ({
  useAuthSession: () => mockUseAuthSession(),
}))

vi.mock('@/hooks/use-logout', () => ({
  useLogout: () => mockUseLogout(),
}))

vi.mock('@/services/ws/active-role-handshake', () => ({
  buildNotificationRealtimeWebSocketHandshake: (...args: unknown[]) =>
    mockBuildNotificationRealtimeWebSocketHandshake(...args),
  buildAnalyticsManagerLiveWebSocketHandshake: (...args: unknown[]) =>
    mockBuildAnalyticsManagerLiveWebSocketHandshake(...args),
}))

const originalWebSocket = globalThis.WebSocket
const NativeRequest = globalThis.Request
const mockWebSocketInstances: MockWebSocket[] = []
const webSocketConstructorSpy = vi.fn()

type ReadyOrdersResponse = {
  orders: Array<{
    id: string
    status: 'READY'
    serviceMode: 'WAITER' | 'SELF_SERVICE'
    tableId: string
    tableNumber: string
    tableSessionId: string | null
    ready_at: string
    items: Array<{
      id: string
      menuItemId: string
      menuItemName: string
      quantity: number
      notes: string
      itemPrice: number
      extrasPrice: number
      selectedExtras: Array<{ id: string; name: string; price: number }>
    }>
  }>
  count: number
}

type CompletedOrdersResponse = {
  orders: Array<{
    id: string
    status: 'SERVED' | 'PAID'
    serviceMode: 'WAITER' | 'SELF_SERVICE'
    tableId: string
    tableNumber: string
    tableSessionId: string | null
    itemCount: number
    completionTime: string
  }>
  count: number
}

type KitchenStatsResponse = {
  queueCount: number
  preparingCount: number
  readyCount: number
  completedToday: number
}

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

const baseReadyOrder = {
  id: 'ready-order-001',
  status: 'READY' as const,
  serviceMode: 'WAITER' as const,
  tableId: 'table-001',
  tableNumber: '7',
  tableSessionId: 'session-001',
  ready_at: '2026-05-04T10:10:00Z',
  items: [
    {
      id: 'item-001',
      menuItemId: 'menu-001',
      menuItemName: 'Margherita Pizza',
      quantity: 1,
      notes: '',
      itemPrice: 12,
      extrasPrice: 0,
      selectedExtras: [],
    },
  ],
}

const servedCompletedOrder = {
  id: 'ready-order-001',
  status: 'SERVED' as const,
  serviceMode: 'WAITER' as const,
  tableId: 'table-001',
  tableNumber: '7',
  tableSessionId: 'session-001',
  itemCount: 1,
  completionTime: '2026-05-04T10:15:00Z',
}

const paidCompletedOrder = {
  id: 'ready-order-002',
  status: 'PAID' as const,
  serviceMode: 'SELF_SERVICE' as const,
  tableId: 'table-002',
  tableNumber: '4',
  tableSessionId: 'session-002',
  itemCount: 1,
  completionTime: '2026-05-04T10:17:00Z',
}

let currentReadyResponse: ReadyOrdersResponse
let currentCompletedResponse: CompletedOrdersResponse
let currentStatsResponse: KitchenStatsResponse
let fetchMock: ReturnType<typeof vi.fn>

type CompletionRefreshScenario = {
  initialReadyOrder: ReadyOrdersResponse['orders'][number]
  initialReadyHelperCopy: string
  completedOrder: CompletedOrdersResponse['orders'][number]
  eventId: string
  occurredAt: string
  eventData: Record<string, unknown>
  completionLabelPattern: RegExp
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

function KitchenStatsProbe() {
  const stats = useSelector(
    (state: RootState) => kitchenApi.endpoints.getKitchenStats.select(undefined)(state).data,
  )

  return (
    <p>{`Kitchen stats probe: ${stats?.readyCount ?? 'missing'}/${stats?.completedToday ?? 'missing'}`}</p>
  )
}

async function renderKitchenLiveHarness() {
  const store = createStore()

  store.dispatch(
    setAuthenticatedSession({
      tokenSet: {
        accessToken: 'header.payload.signature',
        refreshToken: 'refresh-token',
        idToken: 'id-token',
        tokenType: 'Bearer',
        scope: 'openid profile email',
        accessTokenExpiresAt: '2026-05-04T11:00:00Z',
      },
      binding: {
        issuer: 'https://zitadel.example.com',
        subject: 'user-1',
        sid: 'sid-1',
        clientId: 'client-1',
        authTime: '2026-05-04T09:00:00Z',
        sessionExpiresAt: '2026-05-04T12:00:00Z',
        refreshExpiresAt: '2026-05-04T13:00:00Z',
      },
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-chef',
        sessionVersion: 1,
        selectedRole: {
          roleId: 'role-chef-1',
          role: 'CHEF',
          contextId: 'restaurant-1',
          contextType: 'RESTAURANT',
          contextName: 'Kitchen Test Bistro',
        },
        createdAt: '2026-05-04T09:00:00Z',
        idleExpiresAt: '2026-05-04T11:00:00Z',
        absoluteExpiresAt: '2026-05-04T12:00:00Z',
      },
      roles: [
        {
          roleId: 'role-chef-1',
          role: 'CHEF',
          contextId: 'restaurant-1',
          contextType: 'RESTAURANT',
          contextName: 'Kitchen Test Bistro',
        },
      ],
      user: {
        id: 'user-1',
        name: 'Chef User',
        email: 'chef@example.com',
        username: 'chef-user',
      },
    }),
  )

  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/kitchen']}>
        <ActiveRoleLiveWebSocketController />
        <KitchenHeader />
        <KitchenReadyPanel />
        <KitchenCompletionPanel />
        <KitchenStatsProbe />
      </MemoryRouter>
    </Provider>,
  )

  return {
    store,
    ...view,
  }
}

async function expectCompletionRefreshScenario(scenario: CompletionRefreshScenario) {
  currentReadyResponse = {
    orders: [scenario.initialReadyOrder],
    count: 1,
  }
  currentCompletedResponse = {
    orders: [],
    count: 0,
  }
  currentStatsResponse = {
    queueCount: 0,
    preparingCount: 0,
    readyCount: 1,
    completedToday: 0,
  }

  await renderKitchenLiveHarness()

  await waitFor(() => {
    expect(webSocketConstructorSpy).toHaveBeenCalledTimes(1)
  })

  await waitFor(() => {
    expect(screen.getByText(scenario.initialReadyHelperCopy)).toBeInTheDocument()
  })

  expect(screen.getByText('Kitchen stats probe: 1/0')).toBeInTheDocument()

  currentReadyResponse = { orders: [], count: 0 }
  currentCompletedResponse = { orders: [scenario.completedOrder], count: 1 }
  currentStatsResponse = {
    queueCount: 0,
    preparingCount: 0,
    readyCount: 0,
    completedToday: 1,
  }

  mockWebSocketInstances[0]?.emitMessage(
    JSON.stringify({
      type: 'order_update',
      routingKey: 'order.status_changed',
      restaurantId: 'restaurant-1',
      eventId: scenario.eventId,
      occurredAt: scenario.occurredAt,
      data: scenario.eventData,
    }),
  )

  await waitFor(() => {
    expect(screen.queryByText(scenario.initialReadyHelperCopy)).not.toBeInTheDocument()
  })

  expect(screen.getByText(scenario.completionLabelPattern)).toBeInTheDocument()
  expect(screen.getByText('Kitchen stats probe: 0/1')).toBeInTheDocument()
}

function buildKitchenFetchResponse(pathname: string) {
  const normalizedPathname = pathname.startsWith('/api/') ? pathname.slice('/api'.length) : pathname

  switch (normalizedPathname) {
    case '/v1/kitchen/orders/ready':
      return new Response(JSON.stringify(currentReadyResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    case '/v1/kitchen/orders/completed':
      return new Response(JSON.stringify(currentCompletedResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    case '/v1/kitchen/stats':
      return new Response(JSON.stringify(currentStatsResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    default:
      return new Response('Not Found', { status: 404 })
  }
}

beforeEach(() => {
  currentReadyResponse = {
    orders: [baseReadyOrder],
    count: 1,
  }
  currentCompletedResponse = {
    orders: [],
    count: 0,
  }
  currentStatsResponse = {
    queueCount: 0,
    preparingCount: 0,
    readyCount: 1,
    completedToday: 0,
  }

  vi.stubEnv('VITE_WS_URL', 'ws://localhost:8084')
  vi.stubEnv('VITE_ANALYTICS_WS_URL', 'ws://localhost:8083')

  globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket

  fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? new URL(input, 'http://localhost') : new URL(input.url)
    return Promise.resolve(buildKitchenFetchResponse(url.pathname))
  })

  vi.stubGlobal(
    'Request',
    class extends NativeRequest {
      constructor(
        input: ConstructorParameters<typeof Request>[0],
        init?: ConstructorParameters<typeof Request>[1],
      ) {
        super(
          typeof input === 'string' && input.startsWith('/')
            ? new URL(input, 'http://localhost').toString()
            : input,
          init,
        )
      }
    },
  )
  vi.stubGlobal('fetch', fetchMock)

  mockWebSocketInstances.length = 0
  webSocketConstructorSpy.mockReset()
  mockUseAuthSession.mockReset()
  mockUseLogout.mockReset()
  mockBuildNotificationRealtimeWebSocketHandshake.mockReset()
  mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReset()

  mockUseAuthSession.mockReturnValue({
    accessToken: 'header.payload.signature',
    activeRole: {
      activeRoleSessionRef: 'active-role-session-ref-chef',
      selectedRole: {
        role: 'CHEF',
        contextName: 'Kitchen Test Bistro',
      },
    },
    isRoleReady: true,
  })

  mockUseLogout.mockReturnValue({
    logout: vi.fn(),
  })

  mockBuildNotificationRealtimeWebSocketHandshake.mockReturnValue({
    allowed: true,
    audience: 'notification-realtime',
    contract: notificationRealtimeWebSocketHandshakeContract,
    handshake: {
      url: 'ws://localhost:8084/v1/ws',
      protocols: [
        activeRoleWebSocketProtocol,
        `${activeRoleWebSocketBearerProtocolPrefix}header.payload.signature`,
        `${activeRoleWebSocketSessionProtocolPrefix}active-role-session-ref-chef`,
      ],
    },
  })

  mockBuildAnalyticsManagerLiveWebSocketHandshake.mockReturnValue({
    allowed: false,
    audience: 'analytics-manager-live',
    failureCode: 'WEBSOCKET_AUTH_MISSING',
    reconnectPolicy: 'refresh-active-role',
    retryable: false,
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

afterAll(() => {
  globalThis.WebSocket = originalWebSocket
})

describe('kitchen live completion state', () => {
  it('removes waiter-service READY cards and refreshes done plus stats when a SERVED completion event arrives', async () => {
    await expectCompletionRefreshScenario({
      initialReadyOrder: baseReadyOrder,
      initialReadyHelperCopy: 'Ready for pickup',
      completedOrder: servedCompletedOrder,
      eventId: 'evt-served-001',
      occurredAt: '2026-05-04T10:15:00Z',
      eventData: {
        orderId: servedCompletedOrder.id,
        tableNumber: servedCompletedOrder.tableNumber,
        tableId: servedCompletedOrder.tableId,
        previousStatus: 'READY',
        newStatus: 'SERVED',
        serviceMode: 'WAITER',
        servedAt: servedCompletedOrder.completionTime,
      },
      completionLabelPattern: /Served at/,
    })
  })

  it('removes self-service READY cards and refreshes done plus stats when a PAID completion event arrives', async () => {
    await expectCompletionRefreshScenario({
      initialReadyOrder: {
        ...baseReadyOrder,
        id: 'ready-order-002',
        serviceMode: 'SELF_SERVICE',
        tableNumber: '4',
        tableId: 'table-002',
        tableSessionId: 'session-002',
      },
      initialReadyHelperCopy: 'Ready for customer pickup',
      completedOrder: paidCompletedOrder,
      eventId: 'evt-paid-001',
      occurredAt: '2026-05-04T10:17:00Z',
      eventData: {
        orderId: paidCompletedOrder.id,
        tableNumber: paidCompletedOrder.tableNumber,
        tableId: paidCompletedOrder.tableId,
        previousStatus: 'READY',
        newStatus: 'PAID',
        serviceMode: 'SELF_SERVICE',
        paidAt: paidCompletedOrder.completionTime,
      },
      completionLabelPattern: /Paid at/,
    })
  })
})
