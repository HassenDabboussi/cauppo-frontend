import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ManagerOverviewPage } from '@/pages/manager/manager-overview-page'

const analyticsApiMocks = vi.hoisted(() => ({
  useGetManagerOverviewQuery: vi.fn(),
  useGetManagerStatsQuery: vi.fn(),
}))

vi.mock('@/services/api/analytics-api', async () => {
  const actual = await vi.importActual('@/services/api/analytics-api')

  return {
    ...actual,
    useGetManagerOverviewQuery: analyticsApiMocks.useGetManagerOverviewQuery,
    useGetManagerStatsQuery: analyticsApiMocks.useGetManagerStatsQuery,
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

const liveOverviewFixture = {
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
      status: 'SERVED',
      itemCount: 3,
      createdAt: '2026-04-28T14:30:00.000Z',
    },
    {
      id: 'ord-044',
      tableNumber: '2',
      totalPrice: 18,
      status: 'READY',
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
    {
      menuItemId: 'item-2',
      name: 'Bruschetta',
      orderedCount: 8,
      revenue: 68,
    },
  ],
  revenueTrend: [
    {
      bucketStart: '2026-04-28T12:00:00.000Z',
      label: '12 PM',
      revenue: 280.5,
      ordersCount: 10,
    },
    {
      bucketStart: '2026-04-28T13:00:00.000Z',
      label: '1 PM',
      revenue: 350.25,
      ordersCount: 12,
    },
  ],
  freshness: {
    status: 'fresh',
    asOf: '2026-04-28T14:35:00.000Z',
    source: 'redis',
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

function renderManagerOverviewPage(initialEntry = '/manager/overview') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ManagerOverviewPage />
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

  analyticsApiMocks.useGetManagerOverviewQuery.mockReturnValue(
    createQueryResult({
      data: liveOverviewFixture,
    }),
  )
  analyticsApiMocks.useGetManagerStatsQuery.mockReturnValue(
    createQueryResult({
      isLoading: true,
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

afterAll(() => {
  globalThis.ResizeObserver = originalResizeObserver
  vi.unstubAllGlobals()
})

describe('manager overview page', () => {
  it('renders the live manager overview shell with revenue trend, fresh KPI cards, recent orders, and popular items', () => {
    renderManagerOverviewPage()

    expect(screen.getByRole('heading', { name: /^overview$/i })).toBeInTheDocument()
    expect(screen.getByText(/fresh counters are available for this snapshot/i)).toBeInTheDocument()
    expect(screen.getAllByText('Fresh').length).toBeGreaterThanOrEqual(4)
    expect(screen.getByText('1,250.50 DT')).toBeInTheDocument()
    expect(screen.getByText('27.79 DT')).toBeInTheDocument()
    expect(screen.getByText(/16.8% vs yesterday/i)).toBeInTheDocument()
    expect(screen.getByText('Table 7')).toBeInTheDocument()
    expect(screen.getByText('Margherita Pizza')).toBeInTheDocument()
    expect(screen.getByText(/revenue trend today/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /open analytics/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^analytics$/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Orders by hour')).not.toBeInTheDocument()

    const recentOrdersTable = screen.getAllByRole('table')[0]
    expect(
      within(recentOrdersTable)
        .getAllByRole('columnheader')
        .map((header) => header.textContent?.trim()),
    ).toMatchInlineSnapshot(`
      [
        "Order ID",
        "Table",
        "Items",
        "Total",
        "Status",
        "Time",
      ]
    `)
  })

  it('shows the stale fallback alert and stale KPI state instead of presenting delayed numbers as live', () => {
    analyticsApiMocks.useGetManagerOverviewQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...liveOverviewFixture,
          freshness: {
            status: 'stale',
            asOf: '2026-04-28T14:35:00.000Z',
            source: 'rollup',
          },
        },
      }),
    )

    renderManagerOverviewPage()

    expect(screen.getByText(/stale fallback active/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        /rendering the latest fallback snapshot instead of presenting frozen figures as live/i,
      ),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Stale').length).toBeGreaterThanOrEqual(4)
  })

  it('renders the zero-state overview, no-orders, and popular-items empty states for a new restaurant day', () => {
    analyticsApiMocks.useGetManagerOverviewQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...liveOverviewFixture,
          todayRevenue: 0,
          todayOrdersCount: 0,
          todayAverageOrderValue: 0,
          activeOrdersCount: 0,
          servedOrdersCount: 0,
          paidOrdersCount: 0,
          cancelledOrdersCount: 0,
          revenueTrend: [],
          recentOrders: [],
          popularItems: [],
        },
      }),
    )

    renderManagerOverviewPage()

    expect(screen.getAllByText(/no service activity yet/i).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/no orders yet/i)).toBeInTheDocument()
    expect(screen.getByText(/popular items are waiting for demand/i)).toBeInTheDocument()
    expect(screen.getByText(/open detailed analytics/i)).toBeInTheDocument()
    expect(screen.getAllByText('No data')).toHaveLength(4)
  })

  it('keeps the overview in an explicit empty state when live freshness is unavailable instead of implying fresh counters', () => {
    analyticsApiMocks.useGetManagerOverviewQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...liveOverviewFixture,
          todayRevenue: 0,
          todayOrdersCount: 0,
          todayAverageOrderValue: 0,
          activeOrdersCount: 0,
          servedOrdersCount: 0,
          paidOrdersCount: 0,
          cancelledOrdersCount: 0,
          revenueTrend: [],
          recentOrders: [],
          popularItems: [],
          freshness: {
            status: 'unavailable',
            asOf: '2026-04-28T14:35:00.000Z',
            source: 'rollup',
          },
        },
      }),
    )

    renderManagerOverviewPage()

    expect(screen.getAllByText(/no service activity yet/i).length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText(/fresh counters are available for this snapshot/i)).not.toBeInTheDocument()
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(1)
  })

  it('keeps the dashboard usable when the popular items section degrades while the KPI and recent-orders slices still render', () => {
    analyticsApiMocks.useGetManagerOverviewQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...liveOverviewFixture,
          popularItems: undefined,
        },
      }),
    )

    renderManagerOverviewPage()

    expect(screen.getByText(/popular items are delayed/i)).toBeInTheDocument()
    expect(screen.getByText(/the rest of the overview can keep rendering/i)).toBeInTheDocument()
    expect(screen.getByText('1,250.50 DT')).toBeInTheDocument()
    expect(screen.getByText('Table 7')).toBeInTheDocument()
  })

  it('renders the role-forbidden overview state when analytics-service rejects the current manager surface', () => {
    analyticsApiMocks.useGetManagerOverviewQuery.mockReturnValue(
      createQueryResult({
        error: {
          status: 403,
          code: 'FORBIDDEN',
          message: 'Manager overview is outside the current role scope.',
          traceId: 'trace-manager-overview-forbidden',
          timestamp: '2026-04-28T15:00:00.000Z',
          path: '/v1/manager/analytics/overview',
        },
      }),
    )

    renderManagerOverviewPage()

    expect(
      screen.getByRole('heading', { name: /overview is outside the current role scope/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/manager overview is outside the current role scope/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /switch role/i })).toBeInTheDocument()
    expect(
      screen.queryByText(/track the latest order flow without leaving the manager landing view/i),
    ).not.toBeInTheDocument()
  })
})
