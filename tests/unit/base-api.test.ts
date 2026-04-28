import { configureStore } from '@reduxjs/toolkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { authApi } from '@/services/api/auth-api'
import { analyticsApi } from '@/services/api/analytics-api'
import { baseApi } from '@/services/api/base-api'
import { feedbackApi } from '@/services/api/feedback-api'
import { ownerApi } from '@/services/api/owner-api'
import { tableApi } from '@/services/api/table-api'
import {
  createInitialAuthEntryState,
  createInitialAuthRoutingState,
  type AuthState,
  authReducer,
} from '@/store/auth-slice'

const task2LaneAOrderProbeApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTask2LaneAProtectedOrderListProbe: builder.query<{ items: unknown[] }, void>({
      query: () => '/v1/orders',
    }),
    getTask2LaneAWaiterQueueProbe: builder.query<{ items: unknown[] }, void>({
      query: () => '/v1/waiter/orders',
    }),
    getTask2LaneAKitchenQueueProbe: builder.query<{ items: unknown[] }, void>({
      query: () => '/v1/kitchen/orders/queue',
    }),
    getTask2LaneACashierQueueProbe: builder.query<{ items: unknown[] }, void>({
      query: () => '/v1/cashier/orders',
    }),
  }),
  overrideExisting: false,
})

const task20FinalModelRestCarrierProbeApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTask20FinalModelRestCarrierProbe: builder.query<{ id: string; name: string }, void>({
      query: () => ({
        url: '/v1/owner/organization',
        headers: {
          'X-Cauppo-Actor-Subject': 'browser-subject-should-not-pass',
          'X-Cauppo-Actor-Session': 'browser-session-should-not-pass',
          'X-Cauppo-Actor-Role-Id': 'role-owner',
          'X-Cauppo-Actor-Role': 'OWNER',
          'X-Cauppo-Actor-Context-Id': 'organization-123',
          'X-Cauppo-Actor-Context-Type': 'ORGANIZATION',
          'X-Cauppo-Actor-Context-Name': 'Cauppo Ownership Group',
        },
      }),
    }),
  }),
  overrideExisting: false,
})

const selectedRole = {
  roleId: 'role-owner',
  role: 'OWNER' as const,
  contextId: 'organization-123',
  contextType: 'ORGANIZATION' as const,
  contextName: 'Cauppo Ownership Group',
}

const baseActiveRole = {
  activeRoleSessionRef: 'ars_owner_123',
  sessionVersion: 1,
  selectedRole,
  createdAt: '2026-04-20T11:00:00.000Z',
  idleExpiresAt: '2026-04-20T19:00:00.000Z',
  absoluteExpiresAt: '2026-04-27T11:00:00.000Z',
}

const baseAuthState: AuthState = {
  tokenSet: {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    idToken: 'id-token',
    tokenType: 'Bearer',
    scope: 'openid profile',
    accessTokenExpiresAt: '2026-04-20T12:00:00.000Z',
  },
  binding: {
    issuer: 'http://auth.cauppo.localhost',
    subject: 'user-owner-123',
    sid: 'sid-owner-123',
    clientId: 'cauppo-web-pkce',
    authTime: '2026-04-20T11:00:00.000Z',
    sessionExpiresAt: '2026-04-20T19:00:00.000Z',
    refreshExpiresAt: '2026-04-21T11:00:00.000Z',
  },
  roles: [selectedRole],
  activeRole: baseActiveRole,
  user: {
    id: 'user-owner-123',
    name: 'Owner User',
    email: 'owner@cauppo.test',
    username: 'owner_user',
  },
  entry: createInitialAuthEntryState(),
  recovery: null,
  routing: createInitialAuthRoutingState(),
  isInitialized: true,
}

const createStore = (authState: AuthState = baseAuthState) =>
  configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: authState,
    },
  })

const jsonHeaders = {
  'content-type': 'application/json; charset=utf-8',
}

const activeRoleReadResponse = {
  activeRoleSessionRef: 'ars_owner_123',
  sessionVersion: 1,
  selectedRole,
  createdAt: '2026-04-20T11:00:00.000Z',
  lastVerifiedAt: '2026-04-20T11:05:00.000Z',
  idleExpiresAt: '2026-04-20T19:00:00.000Z',
  absoluteExpiresAt: '2026-04-27T11:00:00.000Z',
}

const activeRoleRefreshRequest = {
  sid: baseAuthState.binding?.sid ?? '',
  clientId: baseAuthState.binding?.clientId ?? '',
  authTime: baseAuthState.binding?.authTime ?? '',
  sessionExpiresAt: baseAuthState.binding?.sessionExpiresAt ?? '',
  refreshExpiresAt: baseAuthState.binding?.refreshExpiresAt ?? '',
}

const ownerOrganizationResponse = {
  id: 'organization-123',
  name: 'Cauppo Ownership Group',
}

const ownerFeedbackResponse = {
  total: 0,
  items: [],
  byRestaurant: [],
}

const managerAnalyticsOverviewResponse = {
  date: '2026-04-24',
  restaurantId: 'restaurant-123',
  restaurantName: 'Cauppo Kitchen',
  todayRevenue: 420,
  todayOrdersCount: 12,
  todayAverageOrderValue: 35,
  activeOrdersCount: 2,
  servedOrdersCount: 10,
  recentOrders: [],
  popularItems: [],
  freshness: {
    status: 'fresh',
    asOf: '2026-04-24T12:00:00.000Z',
    source: 'redis',
  },
}

const ownerFeedbackGlobalResponse = {
  organizationId: 'organization-123',
  organizationName: 'Cauppo Ownership Group',
  summary: {
    totalFeedbackCount: 0,
    averageRating: 0,
    unreadCount: 0,
  },
  byRestaurant: [],
}

const tableContextResponse = {
  table: {
    id: 'table-123',
    number: 'Table 12',
    restaurantId: 'restaurant-123',
  },
  restaurant: {
    id: 'restaurant-123',
    name: 'Cauppo Kitchen',
    logoImageUrl: null,
    address: '123 Main Street',
    phone: '+21671123456',
    serviceMode: 'WAITER',
  },
  menuId: 'menu-123',
  activeSession: null,
}

const menuResponse = {
  id: 'menu-123',
  name: 'Main Menu',
  restaurantId: 'restaurant-123',
  restaurantName: 'Cauppo Kitchen',
  categories: [],
  updatedAt: '2026-04-24T12:00:00.000Z',
}

const menuSearchResponse = {
  query: 'pizza',
  results: [],
  total: 0,
}

const orderProbeResponse = {
  items: [],
}

let fetchMock: ReturnType<typeof vi.fn>
const NativeRequest = Request

const readHeader = (callIndex: number, headerName: string) => {
  const [input, init] = fetchMock.mock.calls[callIndex] ?? []

  if (input instanceof Request) {
    return input.headers.get(headerName)
  }

  return new Headers(init?.headers).get(headerName)
}

const readJsonBody = async (callIndex: number) => {
  const [input, init] = fetchMock.mock.calls[callIndex] ?? []

  if (input instanceof Request) {
    return input.clone().json()
  }

  return JSON.parse(String(init?.body ?? '{}'))
}

describe('baseApi public auth carriers', () => {
  beforeEach(() => {
    fetchMock = vi.fn()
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
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses only the public auth carriers for active-role read and revoke requests', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(activeRoleReadResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 204,
        }),
      )

    const store = createStore()

    await store.dispatch(authApi.endpoints.activeRoleRead.initiate()).unwrap()
    await store.dispatch(authApi.endpoints.activeRoleRevoke.initiate()).unwrap()

    for (const callIndex of [0, 1]) {
      expect(readHeader(callIndex, 'authorization')).toBe('Bearer access-token')
      expect(readHeader(callIndex, 'x-cauppo-active-role')).toBe('ars_owner_123')
      expect(readHeader(callIndex, 'x-trace-id')).toMatch(/.+/)
      expect(readHeader(callIndex, 'x-cauppo-zitadel-sid')).toBeNull()
      expect(readHeader(callIndex, 'x-cauppo-client-id')).toBeNull()
    }
  })

  it('keeps refresh tuple values in the request body instead of public headers', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          activeRoleSessionRef: 'ars_owner_456',
        }),
        {
          status: 200,
          headers: jsonHeaders,
        },
      ),
    )

    const store = createStore()

    await store
      .dispatch(authApi.endpoints.activeRoleRefresh.initiate(activeRoleRefreshRequest))
      .unwrap()

    expect(readHeader(0, 'authorization')).toBe('Bearer access-token')
    expect(readHeader(0, 'x-cauppo-active-role')).toBe('ars_owner_123')
    expect(readHeader(0, 'x-trace-id')).toMatch(/.+/)
    expect(readHeader(0, 'x-cauppo-zitadel-sid')).toBeNull()
    expect(readHeader(0, 'x-cauppo-client-id')).toBeNull()
    await expect(readJsonBody(0)).resolves.toEqual(activeRoleRefreshRequest)
  })

  it('emits the active-role carrier on protected REST routes after Gate B cutover', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ownerOrganizationResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ownerFeedbackResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )

    const store = createStore()

    await store.dispatch(ownerApi.endpoints.getOwnerOrganization.initiate()).unwrap()
    await store.dispatch(feedbackApi.endpoints.getOwnerFeedback.initiate()).unwrap()

    expect(readHeader(0, 'authorization')).toBe('Bearer access-token')
    expect(readHeader(0, 'x-cauppo-active-role')).toBe('ars_owner_123')
    expect(readHeader(0, 'x-trace-id')).toMatch(/.+/)

    expect(readHeader(1, 'authorization')).toBe('Bearer access-token')
    expect(readHeader(1, 'x-cauppo-active-role')).toBe('ars_owner_123')
    expect(readHeader(1, 'x-trace-id')).toMatch(/.+/)
  })

  it('fails closed on missing active-role state for protected REST routes after Gate B cutover', async () => {
    const store = createStore({
      ...baseAuthState,
      activeRole: null,
      binding: null,
    })

    await expect(store.dispatch(ownerApi.endpoints.getOwnerOrganization.initiate()).unwrap()).rejects
      .toMatchObject({
        status: 403,
        code: 'ACTIVE_ROLE_REQUIRED',
      })

    await expect(store.dispatch(feedbackApi.endpoints.getOwnerFeedback.initiate()).unwrap()).rejects
      .toMatchObject({
        status: 403,
        code: 'ACTIVE_ROLE_REQUIRED',
      })

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('uses the shared carrier on migrated protected REST routes and fails closed without fallback', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(managerAnalyticsOverviewResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ownerFeedbackGlobalResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ownerFeedbackResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ownerOrganizationResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )

    const store = createStore()

    await store.dispatch(analyticsApi.endpoints.getManagerOverview.initiate()).unwrap()
    await store.dispatch(analyticsApi.endpoints.getOwnerFeedbackGlobal.initiate()).unwrap()
    await store.dispatch(feedbackApi.endpoints.getOwnerFeedback.initiate()).unwrap()
    await store.dispatch(ownerApi.endpoints.getOwnerOrganization.initiate()).unwrap()

    expect(fetchMock).toHaveBeenCalledTimes(4)

    for (const callIndex of [0, 1, 2, 3]) {
      expect(readHeader(callIndex, 'authorization')).toBe('Bearer access-token')
      expect(readHeader(callIndex, 'x-cauppo-active-role')).toBe('ars_owner_123')
      expect(readHeader(callIndex, 'x-trace-id')).toMatch(/.+/)
      expect(readHeader(callIndex, 'x-cauppo-zitadel-sid')).toBeNull()
      expect(readHeader(callIndex, 'x-cauppo-client-id')).toBeNull()
    }

    fetchMock.mockClear()

    const blockedStore = createStore({
      ...baseAuthState,
      activeRole: null,
      binding: null,
    })

    await expect(
      blockedStore.dispatch(analyticsApi.endpoints.getManagerOverview.initiate()).unwrap(),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ACTIVE_ROLE_REQUIRED',
    })

    await expect(
      blockedStore
        .dispatch(analyticsApi.endpoints.getOwnerFeedbackGlobal.initiate())
        .unwrap(),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ACTIVE_ROLE_REQUIRED',
    })

    await expect(
      blockedStore.dispatch(feedbackApi.endpoints.getOwnerFeedback.initiate()).unwrap(),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ACTIVE_ROLE_REQUIRED',
    })

    await expect(
      blockedStore.dispatch(ownerApi.endpoints.getOwnerOrganization.initiate()).unwrap(),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ACTIVE_ROLE_REQUIRED',
    })

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps protected browser REST carriers active-role-only by stripping browser-supplied internal actor headers', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(ownerOrganizationResponse), {
        status: 200,
        headers: jsonHeaders,
      }),
    )

    const store = createStore()

    await store
      .dispatch(
        task20FinalModelRestCarrierProbeApi.endpoints.getTask20FinalModelRestCarrierProbe.initiate(),
      )
      .unwrap()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(readHeader(0, 'authorization')).toBe('Bearer access-token')
    expect(readHeader(0, 'x-cauppo-active-role')).toBe('ars_owner_123')
    expect(readHeader(0, 'x-trace-id')).toMatch(/.+/)

    for (const headerName of [
      'x-cauppo-actor-subject',
      'x-cauppo-actor-session',
      'x-cauppo-actor-role-id',
      'x-cauppo-actor-role',
      'x-cauppo-actor-context-id',
      'x-cauppo-actor-context-type',
      'x-cauppo-actor-context-name',
    ]) {
      expect(readHeader(0, headerName)).toBeNull()
    }
  })

  it('fails closed on protected REST routes when the active-role carrier is whitespace-polluted instead of forwarding a malformed X-Cauppo-Active-Role header', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(ownerOrganizationResponse), {
        status: 200,
        headers: jsonHeaders,
      }),
    )

    const store = createStore({
      ...baseAuthState,
      activeRole: {
        ...baseActiveRole,
        activeRoleSessionRef: 'ars owner 123',
      },
    })

    await expect(
      store.dispatch(ownerApi.endpoints.getOwnerOrganization.initiate()).unwrap(),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ACTIVE_ROLE_REQUIRED',
    })

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps the active-role session intact when a lane B live gate is disabled or rolled back', async () => {
    const liveGateDisabledError = {
      error: {
        code: 'FORBIDDEN',
        message: 'Active-role public ingress is proof-only and disabled for this runtime',
      },
      traceId: 'trace-lane-b-disabled',
      timestamp: '2026-04-24T12:30:00.000Z',
      path: '/v1/owner/feedback',
    }

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(liveGateDisabledError), {
          status: 403,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(liveGateDisabledError), {
          status: 403,
          headers: jsonHeaders,
        }),
      )

    const store = createStore()

    await expect(
      store.dispatch(analyticsApi.endpoints.getManagerOverview.initiate()).unwrap(),
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Active-role public ingress is proof-only and disabled for this runtime',
    })

    await expect(store.dispatch(feedbackApi.endpoints.getOwnerFeedback.initiate()).unwrap()).rejects
      .toMatchObject({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Active-role public ingress is proof-only and disabled for this runtime',
      })

    expect(store.getState().auth.activeRole?.activeRoleSessionRef).toBe('ars_owner_123')
    expect(store.getState().auth.recovery).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)

    for (const callIndex of [0, 1]) {
      expect(readHeader(callIndex, 'authorization')).toBe('Bearer access-token')
      expect(readHeader(callIndex, 'x-cauppo-active-role')).toBe('ars_owner_123')
    }
  })

  it('attaches the active-role carrier to the live Task 2 lane A menu ingress callers', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(tableContextResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(menuResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(menuSearchResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )

    const store = createStore()

    await store.dispatch(tableApi.endpoints.getTableContext.initiate({ tableId: 'table-123' })).unwrap()
    await store.dispatch(tableApi.endpoints.getMenu.initiate({ menuId: 'menu-123' })).unwrap()
    await store
      .dispatch(tableApi.endpoints.searchMenu.initiate({ menuId: 'menu-123', q: 'pizza' }))
      .unwrap()

    expect(fetchMock).toHaveBeenCalledTimes(3)

    for (const callIndex of [0, 1, 2]) {
      expect(readHeader(callIndex, 'authorization')).toBe('Bearer access-token')
      expect(readHeader(callIndex, 'x-cauppo-active-role')).toBe('ars_owner_123')
      expect(readHeader(callIndex, 'x-trace-id')).toMatch(/.+/)
      expect(readHeader(callIndex, 'x-cauppo-zitadel-sid')).toBeNull()
      expect(readHeader(callIndex, 'x-cauppo-client-id')).toBeNull()
    }
  })

  it('keeps unsatisfied Task 2 lane A order ingress surfaces fail-closed until dedicated callers are wired', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(orderProbeResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(orderProbeResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(orderProbeResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(orderProbeResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )

    const store = createStore()

    await store
      .dispatch(task2LaneAOrderProbeApi.endpoints.getTask2LaneAProtectedOrderListProbe.initiate())
      .unwrap()
    await store
      .dispatch(task2LaneAOrderProbeApi.endpoints.getTask2LaneAWaiterQueueProbe.initiate())
      .unwrap()
    await store
      .dispatch(task2LaneAOrderProbeApi.endpoints.getTask2LaneAKitchenQueueProbe.initiate())
      .unwrap()
    await store
      .dispatch(task2LaneAOrderProbeApi.endpoints.getTask2LaneACashierQueueProbe.initiate())
      .unwrap()

    expect(fetchMock).toHaveBeenCalledTimes(4)

    for (const callIndex of [0, 1, 2, 3]) {
      expect(readHeader(callIndex, 'authorization')).toBe('Bearer access-token')
      expect(readHeader(callIndex, 'x-cauppo-active-role')).toBe('ars_owner_123')
      expect(readHeader(callIndex, 'x-trace-id')).toMatch(/.+/)
    }

    fetchMock.mockClear()

    const blockedStore = createStore({
      ...baseAuthState,
      activeRole: null,
      binding: null,
    })

    await expect(
      blockedStore
        .dispatch(
          task2LaneAOrderProbeApi.endpoints.getTask2LaneAProtectedOrderListProbe.initiate(),
        )
        .unwrap(),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ACTIVE_ROLE_REQUIRED',
    })

    expect(fetchMock).not.toHaveBeenCalled()
  })
})
