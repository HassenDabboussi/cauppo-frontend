import { skipToken } from '@reduxjs/toolkit/query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ManagerAnalyticsPage } from '@/pages/manager/manager-analytics-page'

const analyticsApiMocks = vi.hoisted(() => ({
  useGetManagerStatsQuery: vi.fn(),
}))

vi.mock('@/services/api/analytics-api', async () => {
  const actual = await vi.importActual('@/services/api/analytics-api')

  return {
    ...actual,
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

const weekStatsFixture = {
  period: 'week',
  startDate: '2026-04-21',
  endDate: '2026-04-27',
  summary: {
    totalRevenue: 8750.25,
    totalOrders: 312,
    averageOrderValue: 28.05,
    peakDay: 'Saturday',
    peakHour: '19:00',
  },
  revenueByDay: [
    { date: '2026-04-21', revenue: 1100.5, ordersCount: 42 },
    { date: '2026-04-22', revenue: 1050.25, ordersCount: 38 },
    { date: '2026-04-23', revenue: 1200, ordersCount: 45 },
    { date: '2026-04-24', revenue: 1450.75, ordersCount: 52 },
    { date: '2026-04-25', revenue: 1750, ordersCount: 58 },
    { date: '2026-04-26', revenue: 1248.75, ordersCount: 42 },
    { date: '2026-04-27', revenue: 950, ordersCount: 35 },
  ],
  ordersByStatus: {
    SERVED: 290,
    CANCELLED: 12,
    READY: 10,
  },
  topItems: [
    {
      menuItemId: 'item-001',
      name: 'Margherita Pizza',
      orderedCount: 85,
      revenue: 1020,
      percentageOfOrders: 27.2,
    },
    {
      menuItemId: 'item-003',
      name: 'Bruschetta',
      orderedCount: 62,
      revenue: 527,
      percentageOfOrders: 19.9,
    },
  ],
  revenueByCategory: [
    { categoryId: 'cat-001', name: 'Main Courses', revenue: 4200.5, percentage: 48 },
    { categoryId: 'cat-002', name: 'Appetizers', revenue: 2100.25, percentage: 24 },
    { categoryId: 'cat-003', name: 'Desserts', revenue: 1400, percentage: 16 },
    { categoryId: 'cat-004', name: 'Beverages', revenue: 1049.5, percentage: 12 },
  ],
  ordersByHour: [
    { hour: '11:00', ordersCount: 15 },
    { hour: '12:00', ordersCount: 38 },
    { hour: '13:00', ordersCount: 42 },
    { hour: '14:00', ordersCount: 25 },
    { hour: '18:00', ordersCount: 35 },
    { hour: '19:00', ordersCount: 58 },
    { hour: '20:00', ordersCount: 52 },
    { hour: '21:00', ordersCount: 47 },
  ],
  freshness: {
    status: 'fresh',
    asOf: '2026-04-28T14:35:00.000Z',
    source: 'replica',
  },
} as const

const monthStatsFixture = {
  ...weekStatsFixture,
  period: 'month',
  startDate: '2026-04-01',
  endDate: '2026-04-30',
  summary: {
    totalRevenue: 19840.4,
    totalOrders: 704,
    averageOrderValue: 28.18,
    peakDay: 'Friday',
    peakHour: '20:00',
  },
  freshness: {
    status: 'stale',
    asOf: '2026-04-28T16:05:00.000Z',
    source: 'rollup',
  },
} as const

const emptyStatsFixture = {
  ...weekStatsFixture,
  summary: {
    totalRevenue: 0,
    totalOrders: 0,
    averageOrderValue: 0,
    peakDay: '',
    peakHour: '',
  },
  revenueByDay: [],
  ordersByStatus: {},
  topItems: [],
  revenueByCategory: [],
  ordersByHour: [],
  freshness: {
    status: 'unavailable',
    asOf: '2026-04-28T16:05:00.000Z',
    source: 'rollup',
  },
} as const

const degradedStatsFixture = {
  ...weekStatsFixture,
  summary: {
    totalRevenue: 5120,
    totalOrders: 144,
    averageOrderValue: 35.56,
    peakDay: 'Thursday',
    peakHour: '',
  },
  revenueByDay: [],
  ordersByStatus: {},
  topItems: [],
  revenueByCategory: [],
  ordersByHour: [],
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

function mockStatsByArgs(
  resolver: (
    args: typeof skipToken | Record<string, string>,
  ) => typeof weekStatsFixture | undefined,
) {
  analyticsApiMocks.useGetManagerStatsQuery.mockImplementation(
    (args: typeof skipToken | Record<string, string>) =>
      createQueryResult({
        data: resolver(args),
      }),
  )
}

function renderManagerAnalyticsPage(initialEntry = '/manager/analytics') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ManagerAnalyticsPage />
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

  mockStatsByArgs((args) => {
    if (args === skipToken) {
      return undefined
    }

    if ('period' in args && args.period === 'month') {
      return monthStatsFixture
    }

    return weekStatsFixture
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

afterAll(() => {
  globalThis.ResizeObserver = originalResizeObserver
  vi.unstubAllGlobals()
})

describe('manager analytics page', () => {
  it('renders the historical analytics route shell with preset tabs, summary cards, and chart sections', () => {
    renderManagerAnalyticsPage()

    expect(screen.getByRole('heading', { name: /^analytics$/i })).toBeInTheDocument()
    expect(screen.getByText(/historical analytics route/i)).toBeInTheDocument()
    expect(screen.getByText('8,750.25 DT')).toBeInTheDocument()
    expect(screen.getByText('312')).toBeInTheDocument()
    expect(screen.getByText('28.05 DT')).toBeInTheDocument()
    expect(screen.getAllByText('19:00').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Revenue trend')).toBeInTheDocument()
    expect(screen.getByText('Orders by status')).toBeInTheDocument()
    expect(screen.getByText('Revenue by category')).toBeInTheDocument()
    expect(screen.getByText('Orders by hour')).toBeInTheDocument()
    expect(screen.getByText('Peak service window')).toBeInTheDocument()
    expect(screen.getByText('Top performing items')).toBeInTheDocument()

    const periodTabs = within(screen.getByRole('tablist')).getAllByRole('tab')

    expect(periodTabs.map((tab) => tab.textContent?.trim())).toMatchInlineSnapshot(`
      [
        "Today",
        "This Week",
        "This Month",
        "This Year",
      ]
    `)

    const topItemsTable = screen.getByRole('table')

    expect(
      within(topItemsTable)
        .getAllByRole('columnheader')
        .map((header) => header.textContent?.trim()),
    ).toMatchInlineSnapshot(`
      [
        "#",
        "Item",
        "Orders",
        "Revenue",
        "Share",
      ]
    `)
  })

  it('switches period presets and redraws the analytics route with the matching dataset', async () => {
    const user = userEvent.setup()

    renderManagerAnalyticsPage()

    expect(screen.getByText('8,750.25 DT')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /this month/i }))

    expect(screen.getByText('19,840.40 DT')).toBeInTheDocument()
    expect(screen.getByText('704')).toBeInTheDocument()
    expect(screen.getAllByText('20:00').length).toBeGreaterThanOrEqual(2)
    expect(analyticsApiMocks.useGetManagerStatsQuery).toHaveBeenLastCalledWith({ period: 'month' })
  })

  it('renders explicit no-data states across the analytics panels when a period has no history', () => {
    mockStatsByArgs((args) => {
      if (args === skipToken) {
        return undefined
      }

      return emptyStatsFixture
    })

    renderManagerAnalyticsPage()

    expect(screen.getAllByText('0.00 DT').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('No revenue history for this period')).toBeInTheDocument()
    expect(screen.getByText('No order-status data yet')).toBeInTheDocument()
    expect(screen.getByText('No category revenue yet')).toBeInTheDocument()
    expect(screen.getAllByText('No peak-hour history yet')).toHaveLength(2)
    expect(screen.getByText('No top-item history yet')).toBeInTheDocument()
    expect(screen.getByText(/analytics unavailable for this range/i)).toBeInTheDocument()
  })

  it('keeps partial analytics gaps explicit when summary totals exist but chart slices are degraded', () => {
    mockStatsByArgs((args) => {
      if (args === skipToken) {
        return undefined
      }

      return degradedStatsFixture
    })

    renderManagerAnalyticsPage()

    expect(screen.getByText('5,120.00 DT')).toBeInTheDocument()
    expect(screen.getByText('144')).toBeInTheDocument()
    expect(screen.getByText('Revenue trend is incomplete')).toBeInTheDocument()
    expect(screen.getByText('Order-status data is incomplete')).toBeInTheDocument()
    expect(screen.getByText('Category revenue is incomplete')).toBeInTheDocument()
    expect(screen.getAllByText('Peak-hour view is incomplete')).toHaveLength(2)
    expect(screen.getByText('Top-item data is incomplete')).toBeInTheDocument()
  })
})
