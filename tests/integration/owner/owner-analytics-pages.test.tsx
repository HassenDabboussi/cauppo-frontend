import { skipToken } from '@reduxjs/toolkit/query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { OwnerAnalyticsPage } from '@/pages/owner/owner-analytics-page'
import { OwnerOverviewPage } from '@/pages/owner/owner-overview-page'

const analyticsApiMocks = vi.hoisted(() => ({
  useGetOwnerOverviewQuery: vi.fn(),
  useGetOwnerStatsQuery: vi.fn(),
}))

vi.mock('@/services/api/analytics-api', async () => {
  const actual = await vi.importActual('@/services/api/analytics-api')

  return {
    ...actual,
    useGetOwnerOverviewQuery: analyticsApiMocks.useGetOwnerOverviewQuery,
    useGetOwnerStatsQuery: analyticsApiMocks.useGetOwnerStatsQuery,
  }
})

type QueryResult<T> = {
  data?: T
  error?: unknown
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

const originalResizeObserver = globalThis.ResizeObserver
const originalWebSocket = globalThis.WebSocket
const webSocketSpy = vi.fn()

const ownerOverviewFixture = {
  date: '2026-05-18',
  organizationId: 'org-owner-001',
  organizationName: '',
  totalRestaurants: 2,
  activeRestaurants: 2,
  aggregated: {
    todayRevenue: 2400.75,
    todayOrdersCount: 30,
    todayAverageOrderValue: 80.03,
    activeOrdersCount: 6,
    servedOrdersCount: 25,
    totalStaff: 3,
    activeStaffCount: 3,
    averageRating: 4.6,
    revenueTrend: [
      { date: '2026-05-12', revenue: 1800 },
      { date: '2026-05-13', revenue: 1950 },
      { date: '2026-05-18', revenue: 2400.75 },
    ],
  },
  byRestaurant: [
    {
      restaurantId: 'rest-owner-001',
      name: 'North Branch',
      todayRevenue: 1420.5,
      todayOrdersCount: 18,
      todayAverageOrderValue: 78.92,
      activeOrdersCount: 3,
      activeStaffCount: 2,
      averageRating: 4.6,
    },
    {
      restaurantId: 'rest-owner-002',
      name: 'South Branch',
      todayRevenue: 980.25,
      todayOrdersCount: 12,
      todayAverageOrderValue: 81.69,
      activeOrdersCount: 3,
      activeStaffCount: 1,
      averageRating: 4.5,
    },
  ],
  recentActivity: [
    {
      activityId: 'act-1',
      restaurantId: 'rest-owner-001',
      restaurantName: 'North Branch',
      type: 'order_paid',
      description: 'Order #001 paid',
      occurredAt: '2026-05-18T11:48:00.000Z',
    },
    {
      activityId: 'act-2',
      restaurantId: 'rest-owner-002',
      restaurantName: 'South Branch',
      type: 'feedback_received',
      description: 'New 5-star feedback',
      occurredAt: '2026-05-18T11:55:00.000Z',
    },
  ],
  freshness: {
    status: 'fresh',
    asOf: '2026-05-18T12:00:00.000Z',
    source: 'replica',
  },
} as const

const ownerAggregateStatsFixture = {
  period: 'week',
  startDate: '2026-05-12',
  endDate: '2026-05-18',
  organizationId: 'org-owner-001',
  organizationName: '',
  aggregated: {
    totalRevenue: 16805.4,
    totalOrders: 214,
    averageOrderValue: 78.53,
    activeRestaurants: 2,
    averageRating: 4.6,
  },
  performanceHighlights: {
    topPerformer: {
      restaurantId: 'rest-owner-001',
      name: 'North Branch',
      revenue: 9200,
      growth: 0,
    },
    bottomPerformer: {
      restaurantId: 'rest-owner-002',
      name: 'South Branch',
      revenue: 7605.4,
      growth: 0,
    },
  },
  revenueTrend: [
    { date: '2026-05-12', revenue: 1800 },
    { date: '2026-05-13', revenue: 2100 },
    { date: '2026-05-18', revenue: 2400.75 },
  ],
  byRestaurant: [
    {
      restaurantId: 'rest-owner-001',
      name: 'North Branch',
      totalRevenue: 9200,
      totalOrders: 118,
      averageOrderValue: 77.97,
      activeStaffCount: 2,
      averageRating: 4.6,
    },
    {
      restaurantId: 'rest-owner-002',
      name: 'South Branch',
      totalRevenue: 7605.4,
      totalOrders: 96,
      averageOrderValue: 79.22,
      activeStaffCount: 1,
      averageRating: 4.5,
    },
  ],
  trends: {
    revenueChange: 8.2,
    ordersChange: 6.1,
    avgOrderChange: 2.0,
  },
  freshness: {
    status: 'fresh',
    asOf: '2026-05-18T12:00:00.000Z',
    source: 'replica',
  },
} as const

const ownerRestaurantStatsFixture = {
  period: 'today',
  startDate: '2026-05-18',
  endDate: '2026-05-18',
  restaurantId: 'rest-owner-001',
  restaurantName: 'North Branch',
  summary: {
    totalRevenue: 1420.5,
    totalOrders: 18,
    averageOrderValue: 78.92,
    peakDay: 'Sunday',
    peakHour: '13:00',
  },
  revenueByDay: [{ date: '2026-05-18', revenue: 1420.5, ordersCount: 18 }],
  ordersByStatus: {
    SERVED: 15,
    CANCELLED: 1,
  },
  topItems: [
    {
      menuItemId: 'item-1',
      name: 'Truffle Mushroom Risotto',
      orderedCount: 11,
      revenue: 495,
      percentageOfOrders: 61.1,
    },
  ],
  topRevenueItems: [
    {
      menuItemId: 'item-1',
      name: 'Truffle Mushroom Risotto',
      orderedCount: 11,
      revenue: 495,
      percentageOfOrders: 61.1,
    },
  ],
  revenueByCategory: [
    {
      categoryId: 'cat-main',
      name: 'Main Courses',
      revenue: 915,
      percentage: 64.4,
    },
  ],
  ordersByHour: [{ hour: '13:00', ordersCount: 9 }],
  peakHours: [{ startHour: '12:00', endHour: '14:00', revenue: 740.5, ordersCount: 9 }],
  peakDays: [{ date: '2026-05-18', label: 'Sunday', revenue: 1420.5, ordersCount: 18 }],
  extrasRevenue: [
    {
      extraId: 'extra-1',
      name: 'Extra Cheese',
      revenue: 126,
      percentage: 8.9,
      quantity: 9,
    },
  ],
  freshness: {
    status: 'fresh',
    asOf: '2026-05-18T12:00:00.000Z',
    source: 'replica',
  },
} as const

function createQueryResult<T>(overrides: Partial<QueryResult<T>> = {}): QueryResult<T> {
  return {
    data: undefined,
    error: undefined,
    isFetching: false,
    isLoading: false,
    refetch: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

function LocationProbe() {
  const location = useLocation()
  return <div>{`Route probe: ${location.pathname}${location.search}`}</div>
}

function renderOwnerAnalyticsRoutes(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path='/owner'
          element={
            <>
              <LocationProbe />
              <OwnerOverviewPage />
            </>
          }
        />
        <Route
          path='/owner/analytics'
          element={
            <>
              <LocationProbe />
              <OwnerAnalyticsPage />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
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

  globalThis.ResizeObserver = class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver

  Object.defineProperties(HTMLElement.prototype, {
    hasPointerCapture: {
      configurable: true,
      value: vi.fn(() => false),
    },
    releasePointerCapture: {
      configurable: true,
      value: vi.fn(),
    },
    scrollIntoView: {
      configurable: true,
      value: vi.fn(),
    },
    setPointerCapture: {
      configurable: true,
      value: vi.fn(),
    },
  })

  globalThis.WebSocket = vi.fn(((...args: unknown[]) => {
    webSocketSpy(...args)
    return {}
  }) as unknown as typeof WebSocket)

  analyticsApiMocks.useGetOwnerOverviewQuery.mockReturnValue(
    createQueryResult({
      data: ownerOverviewFixture,
    }),
  )
  analyticsApiMocks.useGetOwnerStatsQuery.mockImplementation((args: unknown) => {
    if (args === skipToken) {
      return createQueryResult()
    }

    if (
      args &&
      typeof args === 'object' &&
      'restaurantId' in args &&
      (args as { restaurantId?: string }).restaurantId === 'rest-owner-001'
    ) {
      return createQueryResult({
        data: ownerRestaurantStatsFixture,
      })
    }

    return createQueryResult({
      data: ownerAggregateStatsFixture,
    })
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

afterAll(() => {
  globalThis.ResizeObserver = originalResizeObserver
  globalThis.WebSocket = originalWebSocket
  vi.unstubAllGlobals()
})

describe('owner analytics routes', () => {
  it('renders the owner overview with restaurant snapshot and recent activity without embedding the analytics workspace', () => {
    renderOwnerAnalyticsRoutes('/owner')

    expect(screen.getByRole('heading', { name: /portfolio overview/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^open analytics$/i })).toBeInTheDocument()
    expect(screen.getByText(/restaurant snapshot/i)).toBeInTheDocument()
    expect(screen.getAllByText(/recent activity/i).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/order #001 paid/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^analytics$/i })).not.toBeInTheDocument()
    expect(analyticsApiMocks.useGetOwnerStatsQuery).toHaveBeenCalledWith(skipToken)
    expect(webSocketSpy).not.toHaveBeenCalled()
  })

  it('keeps the owner overview stable when a recent-activity type falls outside the icon map', () => {
    analyticsApiMocks.useGetOwnerOverviewQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...ownerOverviewFixture,
          recentActivity: [
            ...ownerOverviewFixture.recentActivity,
            {
              activityId: 'act-3',
              restaurantId: 'rest-owner-001',
              restaurantName: 'North Branch',
              type: 'promotion_redeemed' as never,
              description: 'Promo SAVE10 redeemed',
              occurredAt: '2026-05-18T11:58:00.000Z',
            },
          ],
        },
      }),
    )

    renderOwnerAnalyticsRoutes('/owner')

    expect(screen.getByRole('heading', { name: /portfolio overview/i })).toBeInTheDocument()
    expect(screen.getByText(/promo save10 redeemed/i)).toBeInTheDocument()
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument()
  })

  it('navigates from owner overview restaurant focus into the analytics drill-down route', async () => {
    const user = userEvent.setup()

    renderOwnerAnalyticsRoutes('/owner')
    const firstFocusButton = screen.getAllByRole('button', { name: /focus analytics/i })[0]
    if (!firstFocusButton) {
      throw new Error('Expected at least one owner focus analytics button.')
    }
    await user.click(firstFocusButton)

    await waitFor(() => {
      expect(
        screen.getByText('Route probe: /owner/analytics?period=today&restaurantId=rest-owner-001'),
      ).toBeInTheDocument()
    })

    expect(screen.getByRole('heading', { name: /^analytics$/i })).toBeInTheDocument()
    expect(screen.getByText(/north branch.+today/i)).toBeInTheDocument()
    expect(screen.getByText('Orders by Hour')).toBeInTheDocument()
    expect(screen.getByText('Orders by Status')).toBeInTheDocument()
    expect(analyticsApiMocks.useGetOwnerStatsQuery).toHaveBeenLastCalledWith({
      period: 'today',
      restaurantId: 'rest-owner-001',
    })
    expect(webSocketSpy).not.toHaveBeenCalled()
  })

  it('renders aggregate owner analytics on the standalone analytics route and stays REST-only', () => {
    renderOwnerAnalyticsRoutes('/owner/analytics?period=week')

    expect(screen.getByRole('heading', { name: /^analytics$/i })).toBeInTheDocument()
    expect(screen.getByText(/all restaurants.+this week/i)).toBeInTheDocument()
    expect(screen.getByText('Restaurant Comparison')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Revenue Trend' })).toBeInTheDocument()
    expect(screen.getByText('Portfolio Summary')).toBeInTheDocument()
    expect(analyticsApiMocks.useGetOwnerStatsQuery).toHaveBeenLastCalledWith({ period: 'week' })
    expect(webSocketSpy).not.toHaveBeenCalled()
  })

  it('surfaces stale replica freshness without pretending the owner analytics snapshot is current', () => {
    analyticsApiMocks.useGetOwnerOverviewQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...ownerOverviewFixture,
          freshness: {
            status: 'stale',
            asOf: '2026-05-18T11:21:00.000Z',
            source: 'replica',
          },
        },
      }),
    )
    analyticsApiMocks.useGetOwnerStatsQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...ownerAggregateStatsFixture,
          freshness: {
            status: 'stale',
            asOf: '2026-05-18T11:21:00.000Z',
            source: 'replica',
          },
        },
      }),
    )

    renderOwnerAnalyticsRoutes('/owner/analytics')

    expect(screen.getByText(/analytics may be lagging/i)).toBeInTheDocument()
    expect(screen.getAllByText('Stale data').length).toBeGreaterThanOrEqual(1)
    expect(webSocketSpy).not.toHaveBeenCalled()
  })

  it('renders explicit empty owner analytics state when overview and stats are unavailable', () => {
    analyticsApiMocks.useGetOwnerOverviewQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...ownerOverviewFixture,
          totalRestaurants: 0,
          activeRestaurants: 0,
          aggregated: {
            ...ownerOverviewFixture.aggregated,
            todayRevenue: 0,
            todayOrdersCount: 0,
            todayAverageOrderValue: 0,
            activeOrdersCount: 0,
            servedOrdersCount: 0,
            totalStaff: 0,
            activeStaffCount: 0,
            averageRating: 0,
            revenueTrend: [],
          },
          byRestaurant: [],
          recentActivity: [],
          freshness: {
            ...ownerOverviewFixture.freshness,
            status: 'unavailable',
          },
        },
      }),
    )
    analyticsApiMocks.useGetOwnerStatsQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...ownerAggregateStatsFixture,
          aggregated: {
            ...ownerAggregateStatsFixture.aggregated,
            totalRevenue: 0,
            totalOrders: 0,
            averageOrderValue: 0,
            activeRestaurants: 0,
            averageRating: 0,
          },
          performanceHighlights: {},
          revenueTrend: [],
          byRestaurant: [],
          freshness: {
            ...ownerAggregateStatsFixture.freshness,
            status: 'unavailable',
          },
        },
      }),
    )

    renderOwnerAnalyticsRoutes('/owner/analytics')

    expect(screen.getByRole('heading', { name: /no data available/i })).toBeInTheDocument()
    expect(screen.getByText(/restaurants are added and begin processing orders/i)).toBeInTheDocument()
    expect(webSocketSpy).not.toHaveBeenCalled()
  })

  it('renders forbidden owner analytics state when the owner route is out of scope', () => {
    analyticsApiMocks.useGetOwnerOverviewQuery.mockReturnValue(
      createQueryResult({
        error: {
          status: 403,
          code: 'FORBIDDEN',
          message: 'Owner analytics is outside the current role scope.',
        },
      }),
    )
    analyticsApiMocks.useGetOwnerStatsQuery.mockReturnValue(
      createQueryResult({
        error: {
          status: 403,
          code: 'FORBIDDEN',
          message: 'Owner analytics is outside the current role scope.',
        },
      }),
    )

    renderOwnerAnalyticsRoutes('/owner/analytics')

    expect(screen.getByText(/cannot read owner analytics for this organization/i)).toBeInTheDocument()
    expect(webSocketSpy).not.toHaveBeenCalled()
  })
})
