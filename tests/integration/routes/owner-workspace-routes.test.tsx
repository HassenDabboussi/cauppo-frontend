import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { Navigate, RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import type { AuthUserSummary, RolePayload } from '@/contracts/rest/auth.contract'
import type {
  OwnerAnalyticsFeedbackGlobalResponse,
  OwnerAnalyticsOverviewResponse,
  OwnerAnalyticsStatsResponse,
} from '@/contracts/rest/owner-analytics.contract'
import type { OwnerFeedbackResponse } from '@/contracts/rest/owner-feedback.contract'
import type {
  OwnerOrganization,
  OwnerRestaurantDetail,
  OwnerRestaurantListResponse,
} from '@/contracts/rest/owner.contract'
import { OwnerAnalyticsPage } from '@/pages/owner/owner-analytics-page'
import { OwnerFeedbackPage } from '@/pages/owner/owner-feedback-page'
import { OwnerOverviewPage } from '@/pages/owner/owner-overview-page'
import { OwnerProfilePage } from '@/pages/owner/owner-profile-page'
import { OwnerRestaurantsPage } from '@/pages/owner/owner-restaurants-page'
import { AppShell, OwnerRouteShell } from '@/routes/route-shell'
import { baseApi } from '@/services/api/base-api'
import { type AuthState, authReducer } from '@/store/auth-slice'

const authSessionMocks = vi.hoisted(() => ({
  useAuthSession: vi.fn(),
}))

const authApiMocks = vi.hoisted(() => ({
  useLogoutMutation: vi.fn(() => [vi.fn(), { isLoading: false }] as const),
  useMyRolesQuery: vi.fn(),
  useRefreshMutation: vi.fn(() => [vi.fn(), { isLoading: false }] as const),
}))

const analyticsApiMocks = vi.hoisted(() => ({
  useGetOwnerFeedbackGlobalQuery: vi.fn(),
  useGetOwnerOverviewQuery: vi.fn(),
  useGetOwnerStatsQuery: vi.fn(),
}))

const feedbackApiMocks = vi.hoisted(() => ({
  useGetOwnerFeedbackQuery: vi.fn(),
}))

const ownerApiMocks = vi.hoisted(() => ({
  useCreateOwnerRestaurantMutation: vi.fn(),
  useGetOwnerOrganizationQuery: vi.fn(),
  useGetOwnerRestaurantsQuery: vi.fn(),
  useLazyGetOwnerRestaurantQuery: vi.fn(),
  useUpdateOwnerOrganizationMutation: vi.fn(),
  useUpdateOwnerRestaurantMutation: vi.fn(),
}))

vi.mock('@/app/providers/auth-session-provider', () => ({
  AuthSessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuthSession: authSessionMocks.useAuthSession,
}))

vi.mock('@/services/api/auth-api', async () => {
  const actual = await vi.importActual('@/services/api/auth-api')

  return {
    ...actual,
    useLogoutMutation: authApiMocks.useLogoutMutation,
    useMyRolesQuery: authApiMocks.useMyRolesQuery,
    useRefreshMutation: authApiMocks.useRefreshMutation,
  }
})

vi.mock('@/services/api/analytics-api', async () => {
  const actual = await vi.importActual('@/services/api/analytics-api')

  return {
    ...actual,
    useGetOwnerFeedbackGlobalQuery: analyticsApiMocks.useGetOwnerFeedbackGlobalQuery,
    useGetOwnerOverviewQuery: analyticsApiMocks.useGetOwnerOverviewQuery,
    useGetOwnerStatsQuery: analyticsApiMocks.useGetOwnerStatsQuery,
  }
})

vi.mock('@/services/api/feedback-api', async () => {
  const actual = await vi.importActual('@/services/api/feedback-api')

  return {
    ...actual,
    useGetOwnerFeedbackQuery: feedbackApiMocks.useGetOwnerFeedbackQuery,
  }
})

vi.mock('@/services/api/owner-api', async () => {
  const actual = await vi.importActual('@/services/api/owner-api')

  return {
    ...actual,
    useCreateOwnerRestaurantMutation: ownerApiMocks.useCreateOwnerRestaurantMutation,
    useGetOwnerOrganizationQuery: ownerApiMocks.useGetOwnerOrganizationQuery,
    useGetOwnerRestaurantsQuery: ownerApiMocks.useGetOwnerRestaurantsQuery,
    useLazyGetOwnerRestaurantQuery: ownerApiMocks.useLazyGetOwnerRestaurantQuery,
    useUpdateOwnerOrganizationMutation: ownerApiMocks.useUpdateOwnerOrganizationMutation,
    useUpdateOwnerRestaurantMutation: ownerApiMocks.useUpdateOwnerRestaurantMutation,
  }
})

vi.stubGlobal(
  'matchMedia',
  vi.fn().mockReturnValue({
    matches: false,
    media: '',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
)

type MockQueryResult<T> = {
  data?: T
  error?: unknown
  isError: boolean
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

const overviewFixture: OwnerAnalyticsOverviewResponse = {
  date: '2026-04-03',
  organizationId: 'org-1',
  organizationName: 'Cauppo Group',
  totalRestaurants: 2,
  activeRestaurants: 2,
  aggregated: {
    todayRevenue: 4850.5,
    todayOrdersCount: 178,
    todayAverageOrderValue: 27.25,
    activeOrdersCount: 18,
    servedOrdersCount: 160,
    totalStaff: 45,
    activeStaffCount: 39,
    averageRating: 4.6,
    revenueTrend: [
      { date: '2026-03-30', revenue: 3500 },
      { date: '2026-03-31', revenue: 3900 },
      { date: '2026-04-01', revenue: 4250 },
      { date: '2026-04-02', revenue: 4600 },
      { date: '2026-04-03', revenue: 4850.5 },
    ],
  },
  byRestaurant: [
    {
      restaurantId: 'rest-1',
      name: 'North Star Bistro',
      todayRevenue: 2800.5,
      todayOrdersCount: 102,
      todayAverageOrderValue: 27.46,
      activeOrdersCount: 11,
      activeStaffCount: 22,
      averageRating: 4.8,
    },
    {
      restaurantId: 'rest-2',
      name: 'Harbor Kitchen',
      todayRevenue: 2050,
      todayOrdersCount: 76,
      todayAverageOrderValue: 26.97,
      activeOrdersCount: 7,
      activeStaffCount: 17,
      averageRating: 4.4,
    },
  ],
  recentActivity: [],
  freshness: {
    status: 'fresh',
    asOf: '2026-04-03T11:45:00Z',
    source: 'rollup',
  },
}

const statsFixture: OwnerAnalyticsStatsResponse = {
  period: 'today',
  startDate: '2026-04-03',
  endDate: '2026-04-03',
  organizationId: 'org-1',
  organizationName: 'Cauppo Group',
  aggregated: {
    totalRevenue: 4850.5,
    totalOrders: 178,
    averageOrderValue: 27.25,
    activeRestaurants: 2,
    averageRating: 4.6,
  },
  performanceHighlights: {
    topPerformer: {
      restaurantId: 'rest-1',
      name: 'North Star Bistro',
      revenue: 2800.5,
      growth: 12.5,
    },
    bottomPerformer: {
      restaurantId: 'rest-2',
      name: 'Harbor Kitchen',
      revenue: 2050,
      growth: -1.9,
    },
  },
  revenueTrend: [
    { date: '2026-03-30', revenue: 3500 },
    { date: '2026-03-31', revenue: 3900 },
    { date: '2026-04-01', revenue: 4250 },
    { date: '2026-04-02', revenue: 4600 },
    { date: '2026-04-03', revenue: 4850.5 },
  ],
  byRestaurant: [
    {
      restaurantId: 'rest-1',
      name: 'North Star Bistro',
      totalRevenue: 2800.5,
      totalOrders: 102,
      averageOrderValue: 27.46,
      activeStaffCount: 22,
      averageRating: 4.8,
    },
    {
      restaurantId: 'rest-2',
      name: 'Harbor Kitchen',
      totalRevenue: 2050,
      totalOrders: 76,
      averageOrderValue: 26.97,
      activeStaffCount: 17,
      averageRating: 4.4,
    },
  ],
  trends: {
    revenueChange: 12.5,
    ordersChange: 8.3,
    avgOrderChange: 3.8,
  },
  freshness: {
    status: 'fresh',
    asOf: '2026-04-03T11:45:00Z',
    source: 'rollup',
  },
}

const feedbackGlobalFixture: OwnerAnalyticsFeedbackGlobalResponse = {
  organizationId: 'org-1',
  organizationName: 'Cauppo Group',
  averageRating: 4.6,
  totalReviews: 125,
  ratingDistribution: {
    '1': 3,
    '2': 5,
    '3': 12,
    '4': 35,
    '5': 70,
  },
  restaurantRankings: [
    {
      restaurantId: 'rest-1',
      name: 'North Star Bistro',
      rating: 4.8,
      trend: 'UP',
    },
    {
      restaurantId: 'rest-2',
      name: 'Harbor Kitchen',
      rating: 4.4,
      trend: 'STABLE',
    },
  ],
  freshness: {
    status: 'fresh',
    asOf: '2026-04-03T11:45:00Z',
    source: 'rollup',
  },
}

const ownerFeedbackFixture: OwnerFeedbackResponse = {
  total: 2,
  items: [
    {
      feedbackId: 'feedback-1',
      orderId: 'order-raw-feedback-1',
      rating: 5,
      status: 'READ',
      createdAt: '2026-04-02T10:00:00Z',
    },
    {
      feedbackId: 'feedback-2',
      orderId: 'order-raw-feedback-2',
      rating: 4,
      status: 'ARCHIVED',
      createdAt: '2026-04-02T12:00:00Z',
    },
  ],
  byRestaurant: [
    {
      restaurantId: 'rest-1',
      total: 1,
      averageRating: 4.8,
      items: [
        {
          feedbackId: 'feedback-1',
          orderId: 'order-raw-feedback-1',
          rating: 5,
          status: 'READ',
          createdAt: '2026-04-02T10:00:00Z',
        },
      ],
    },
    {
      restaurantId: 'rest-2',
      total: 1,
      averageRating: 4.4,
      items: [
        {
          feedbackId: 'feedback-2',
          orderId: 'order-raw-feedback-2',
          rating: 4,
          status: 'ARCHIVED',
          createdAt: '2026-04-02T12:00:00Z',
        },
      ],
    },
  ],
}

const organizationFixture: OwnerOrganization = {
  id: 'org-1',
  name: 'Cauppo Group',
  description: 'Owner organization for route verification.',
  isActive: true,
  restaurantCount: 2,
  totalManagerCount: 3,
  totalStaffCount: 16,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-04-03T10:00:00Z',
}

const restaurantDetailFixture: OwnerRestaurantDetail = {
  id: 'rest-1',
  organizationId: 'org-1',
  name: 'North Star Bistro',
  address: '1 Marina Way, Tunis',
  phone: '+216 71 123 456',
  description: 'A flagship coastal dining room.',
  openingHours: {
    monday: { open: '09:00', close: '18:00' },
  },
  logoImageUrl: 'https://cdn.cauppo.test/restaurants/north-star/logo.png',
  coverImageUrl: 'https://cdn.cauppo.test/restaurants/north-star/cover.png',
  timezone: 'Africa/Tunis',
  serviceMode: 'WAITER',
  isActive: true,
  managers: [],
  stats: {
    staffCount: 9,
    tableCount: 14,
    menuItemCount: 42,
    ordersThisMonth: 320,
    revenueThisMonth: 18200,
  },
  createdAt: '2026-02-01T00:00:00Z',
  updatedAt: '2026-04-03T09:30:00Z',
}

const restaurantsFixture: OwnerRestaurantListResponse = {
  restaurants: [
    {
      id: 'rest-1',
      organizationId: 'org-1',
      name: 'North Star Bistro',
      address: '1 Marina Way, Tunis',
      phone: '+216 71 123 456',
      timezone: 'Africa/Tunis',
      serviceMode: 'WAITER',
      isActive: true,
      managerCount: 1,
      staffCount: 9,
      tableCount: 14,
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-04-03T09:30:00Z',
    },
    {
      id: 'rest-2',
      organizationId: 'org-1',
      name: 'Harbor Kitchen',
      address: '8 Harbor Road, Sousse',
      phone: '+216 73 765 432',
      timezone: 'Africa/Tunis',
      serviceMode: 'SELF_SERVICE',
      isActive: true,
      managerCount: 2,
      staffCount: 7,
      tableCount: 10,
      createdAt: '2026-02-10T00:00:00Z',
      updatedAt: '2026-04-03T09:45:00Z',
    },
  ],
  pagination: {
    total: 2,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
}

const ownerUser: AuthUserSummary = {
  id: 'owner-1',
  name: 'Olivia Owner',
  email: 'owner@cauppo.test',
  username: 'olivia_owner',
}

const ownerRole: RolePayload = {
  roleId: 'role-owner-1',
  role: 'OWNER',
  contextId: 'org-1',
  contextName: 'Cauppo Group',
}

function createQueryResult<T>(overrides: Partial<MockQueryResult<T>> = {}): MockQueryResult<T> {
  return {
    data: undefined,
    error: undefined,
    isError: Boolean(overrides.error),
    isFetching: false,
    isLoading: false,
    refetch: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

function createOwnerAuthState(): AuthState {
  return {
    token: 'owner-access-token',
    refreshToken: null,
    tempToken: null,
    roles: [ownerRole],
    user: ownerUser,
    isInitialized: true,
  }
}

function mockOwnerQueries({
  feedbackGlobal = createQueryResult<OwnerAnalyticsFeedbackGlobalResponse>({
    data: feedbackGlobalFixture,
  }),
  organization = createQueryResult<OwnerOrganization>({ data: organizationFixture }),
  overview = createQueryResult<OwnerAnalyticsOverviewResponse>({ data: overviewFixture }),
  ownerFeedback = createQueryResult<OwnerFeedbackResponse>({ data: ownerFeedbackFixture }),
  restaurants = createQueryResult<OwnerRestaurantListResponse>({ data: restaurantsFixture }),
  stats = createQueryResult<OwnerAnalyticsStatsResponse>({ data: statsFixture }),
}: {
  feedbackGlobal?: MockQueryResult<OwnerAnalyticsFeedbackGlobalResponse>
  organization?: MockQueryResult<OwnerOrganization>
  overview?: MockQueryResult<OwnerAnalyticsOverviewResponse>
  ownerFeedback?: MockQueryResult<OwnerFeedbackResponse>
  restaurants?: MockQueryResult<OwnerRestaurantListResponse>
  stats?: MockQueryResult<OwnerAnalyticsStatsResponse>
} = {}) {
  analyticsApiMocks.useGetOwnerOverviewQuery.mockReturnValue(overview)
  analyticsApiMocks.useGetOwnerStatsQuery.mockReturnValue(stats)
  analyticsApiMocks.useGetOwnerFeedbackGlobalQuery.mockReturnValue(feedbackGlobal)
  feedbackApiMocks.useGetOwnerFeedbackQuery.mockReturnValue(ownerFeedback)
  ownerApiMocks.useGetOwnerOrganizationQuery.mockReturnValue(organization)
  ownerApiMocks.useGetOwnerRestaurantsQuery.mockReturnValue(restaurants)
  ownerApiMocks.useCreateOwnerRestaurantMutation.mockReturnValue([vi.fn(), { isLoading: false }])
  ownerApiMocks.useUpdateOwnerOrganizationMutation.mockReturnValue([vi.fn(), { isLoading: false }])
  ownerApiMocks.useUpdateOwnerRestaurantMutation.mockReturnValue([vi.fn(), { isLoading: false }])
  ownerApiMocks.useLazyGetOwnerRestaurantQuery.mockReturnValue([
    vi.fn(() => ({ unwrap: () => Promise.resolve(restaurantDetailFixture) })),
    { data: undefined, isFetching: false, isLoading: false },
  ])
}

function renderOwnerRoute(
  initialEntry:
    | '/owner'
    | '/owner/overview'
    | '/owner/analytics'
    | '/owner/feedback'
    | '/owner/restaurants'
    | '/owner/profile',
) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: createOwnerAuthState(),
    },
  })

  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <AppShell />,
        children: [
          {
            path: 'owner',
            element: <OwnerRouteShell />,
            children: [
              {
                index: true,
                element: <OwnerOverviewPage />,
              },
              {
                path: 'overview',
                element: <Navigate replace to='/owner' />,
              },
              {
                path: 'analytics',
                element: <OwnerAnalyticsPage />,
              },
              {
                path: 'restaurants',
                element: <OwnerRestaurantsPage />,
              },
              {
                path: 'feedback',
                element: <OwnerFeedbackPage />,
              },
              {
                path: 'profile',
                element: <OwnerProfilePage />,
              },
            ],
          },
        ],
      },
    ],
    {
      initialEntries: [initialEntry],
    },
  )

  const view = render(
    <Provider store={store}>
      <AuthSessionProvider>
        <RouterProvider router={router} />
      </AuthSessionProvider>
    </Provider>,
  )

  return {
    router,
    ...view,
  }
}

describe('owner workspace routes', () => {
  beforeEach(() => {
    authSessionMocks.useAuthSession.mockReturnValue({
      token: 'owner-access-token',
      tempToken: null,
      roles: [ownerRole],
      userName: ownerUser.name,
      isInitialized: true,
      isAuthenticated: true,
      primaryRoleLabel: ownerRole.contextName,
      hasRole: (role: string) => role === 'OWNER',
    })
    authApiMocks.useMyRolesQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isError: false,
    })
    authApiMocks.useRefreshMutation.mockReturnValue([vi.fn(), { isLoading: false }])
    authApiMocks.useLogoutMutation.mockReturnValue([vi.fn(), { isLoading: false }])
    mockOwnerQueries()
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('restores the standalone owner route family, redirects legacy overview, and keeps shell navigation working', async () => {
    const user = userEvent.setup()
    const { router } = renderOwnerRoute('/owner/overview')

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/owner')
    })

    expect(screen.getByRole('heading', { name: /portfolio overview/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /cauppo group/i })).toBeInTheDocument()

    const navigation = screen.getByRole('navigation', { name: /owner navigation/i })

    await user.click(within(navigation).getByRole('link', { name: /^analytics/i }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/owner/analytics')
    })

    expect(screen.getByRole('heading', { name: /^analytics$/i })).toBeInTheDocument()
    expect(screen.getByText(/compare performance across every restaurant/i)).toBeInTheDocument()

    await user.click(within(navigation).getByRole('link', { name: /^feedback/i }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/owner/feedback')
    })

    expect(screen.getByRole('heading', { name: /organization feedback/i })).toBeInTheDocument()
    expect(
      screen.getByText(/global, aggregate-only insight across your restaurants/i),
    ).toBeInTheDocument()

    await user.click(within(navigation).getByRole('link', { name: /^restaurants/i }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/owner/restaurants')
    })

    expect(screen.getByRole('heading', { name: /^restaurants$/i })).toBeInTheDocument()
    expect(screen.getByText(/create and edit restaurants in-place/i)).toBeInTheDocument()
    expect(screen.getByText(/north star bistro/i)).toBeInTheDocument()

    await user.click(within(navigation).getByRole('link', { name: /^profile/i }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/owner/profile')
    })

    expect(screen.getByRole('heading', { name: /organization profile/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument()
  })

  it('renders the standalone analytics route with the expected controls and aggregate comparison content', () => {
    renderOwnerRoute('/owner/analytics')

    expect(screen.getByRole('heading', { name: /^analytics$/i })).toBeInTheDocument()
    expect(screen.getByText(/^timeframe$/i)).toBeInTheDocument()
    expect(screen.getAllByText(/^restaurant$/i).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('combobox')).toHaveLength(2)
    expect(screen.getByRole('img', { name: /revenue trend chart/i })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: /restaurant breakdown table/i })).toBeInTheDocument()
    expect(screen.getByText(/restaurant comparison/i)).toBeInTheDocument()
    expect(screen.getAllByText(/north star bistro/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/harbor kitchen/i).length).toBeGreaterThan(0)
  })

  it('keeps the analytics shell usable during degraded reads and surfaces lagging-state messaging', () => {
    mockOwnerQueries({
      overview: createQueryResult<OwnerAnalyticsOverviewResponse>({
        error: {
          status: 503,
          code: 'ANALYTICS_UNAVAILABLE',
          message: 'Overview analytics are temporarily unavailable.',
        },
        isError: true,
      }),
      stats: createQueryResult<OwnerAnalyticsStatsResponse>({
        data: {
          ...statsFixture,
          freshness: {
            status: 'stale',
            asOf: '2026-04-02T04:30:00Z',
            source: 'rollup',
          },
        },
      }),
    })

    renderOwnerRoute('/owner/analytics')

    expect(screen.getByRole('heading', { name: /^analytics$/i })).toBeInTheDocument()
    expect(screen.getByText(/some owner data is temporarily unavailable/i)).toBeInTheDocument()
    expect(screen.getByText(/analytics may be lagging/i)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /revenue trend chart/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /refresh/i })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /owner navigation/i })).toBeInTheDocument()
  })

  it('keeps owner feedback aggregate-first and hides raw feedback records from the owner route', () => {
    renderOwnerRoute('/owner/feedback')

    expect(screen.getByRole('heading', { name: /organization feedback/i })).toBeInTheDocument()
    expect(screen.getAllByText(/read only/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/aggregate first/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/it does not expose a second moderation surface/i)).toBeInTheDocument()
    expect(screen.getAllByText(/top performing locations/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/125 reviews across the organization/i)).toBeInTheDocument()
    expect(screen.queryByText(/order-raw-feedback-1/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/order-raw-feedback-2/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/^read$/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/^archived$/i)).not.toBeInTheDocument()
  })

  it('preserves the feedback route during partial owner-feedback degradation', () => {
    mockOwnerQueries({
      feedbackGlobal: createQueryResult<OwnerAnalyticsFeedbackGlobalResponse>({
        error: {
          status: 503,
          code: 'FEEDBACK_ANALYTICS_UNAVAILABLE',
          message: 'Organization feedback analytics are temporarily unavailable.',
        },
        isError: true,
      }),
      ownerFeedback: createQueryResult<OwnerFeedbackResponse>({
        data: ownerFeedbackFixture,
      }),
    })

    renderOwnerRoute('/owner/feedback')

    expect(screen.getByRole('heading', { name: /organization feedback/i })).toBeInTheDocument()
    expect(screen.getByText(/some feedback data is temporarily unavailable/i)).toBeInTheDocument()
    expect(
      screen.getByText(/2 owner-visible feedback entries across 2 restaurants/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /owner navigation/i })).toBeInTheDocument()
  })
})
