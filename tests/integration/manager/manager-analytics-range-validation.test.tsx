import { skipToken } from '@reduxjs/toolkit/query'
import { cleanup, render, screen } from '@testing-library/react'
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
  ],
  ordersByStatus: {
    SERVED: 290,
    CANCELLED: 12,
  },
  topItems: [
    {
      menuItemId: 'item-001',
      name: 'Margherita Pizza',
      orderedCount: 85,
      revenue: 1020,
      percentageOfOrders: 27.2,
    },
  ],
  revenueByCategory: [
    { categoryId: 'cat-001', name: 'Main Courses', revenue: 4200.5, percentage: 48 },
  ],
  ordersByHour: [{ hour: '19:00', ordersCount: 58 }],
  freshness: {
    status: 'fresh',
    asOf: '2026-04-28T14:35:00.000Z',
    source: 'replica',
  },
} as const

const customRangeStatsFixture = {
  ...weekStatsFixture,
  period: 'custom',
  startDate: '2026-04-01',
  endDate: '2026-04-15',
  summary: {
    totalRevenue: 4210.75,
    totalOrders: 138,
    averageOrderValue: 30.51,
    peakDay: 'Tuesday',
    peakHour: '18:00',
  },
  freshness: {
    status: 'stale',
    asOf: '2026-04-28T15:20:00.000Z',
    source: 'rollup',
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

function mockStatsByArgs() {
  analyticsApiMocks.useGetManagerStatsQuery.mockImplementation(
    (args: typeof skipToken | Record<string, string>) => {
      if (args === skipToken) {
        return createQueryResult()
      }

      if ('startDate' in args && 'endDate' in args) {
        return createQueryResult({ data: customRangeStatsFixture })
      }

      return createQueryResult({ data: weekStatsFixture })
    },
  )
}

function renderManagerAnalyticsPage(initialEntry = '/manager/analytics') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ManagerAnalyticsPage />
    </MemoryRouter>,
  )
}

async function openCustomRange(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole('button', { name: /custom range/i })[0])
}

async function fillDateInput(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
  value: string,
) {
  const input = screen.getByLabelText(label)

  await user.clear(input)
  await user.type(input, value)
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

  mockStatsByArgs()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

afterAll(() => {
  globalThis.ResizeObserver = originalResizeObserver
  vi.unstubAllGlobals()
})

describe('manager analytics custom range validation', () => {
  it('shows field-level validation detail and blocks redraw when the custom range is incomplete', async () => {
    const user = userEvent.setup()

    renderManagerAnalyticsPage()
    await openCustomRange(user)
    await fillDateInput(user, /start date/i, '2026-04-01')
    await user.click(screen.getByRole('button', { name: /apply range/i }))

    expect(screen.getByLabelText(/end date/i)).toHaveAccessibleDescription('Select an end date.')
    expect(screen.getByText(/custom date range is invalid/i)).toBeInTheDocument()
    expect(screen.getByText('Check range')).toBeInTheDocument()
    expect(screen.getByText('Fix dates')).toBeInTheDocument()
    expect(analyticsApiMocks.useGetManagerStatsQuery).toHaveBeenLastCalledWith(skipToken)
  })

  it('rejects reversed custom ranges before chart rendering', async () => {
    const user = userEvent.setup()

    renderManagerAnalyticsPage()
    await openCustomRange(user)
    await fillDateInput(user, /start date/i, '2026-04-30')
    await fillDateInput(user, /end date/i, '2026-04-01')
    await user.click(screen.getByRole('button', { name: /apply range/i }))

    expect(
      screen.getAllByText('Start date must be on or before end date.').length,
    ).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText(/invalid custom date range/i).length).toBeGreaterThanOrEqual(1)
    expect(analyticsApiMocks.useGetManagerStatsQuery).toHaveBeenLastCalledWith(skipToken)
  })

  it('applies a valid custom range and requests analytics for the selected dates', async () => {
    const user = userEvent.setup()

    renderManagerAnalyticsPage()
    await openCustomRange(user)
    await fillDateInput(user, /start date/i, '2026-04-01')
    await fillDateInput(user, /end date/i, '2026-04-15')
    await user.click(screen.getByRole('button', { name: /apply range/i }))

    expect(screen.getByText(/custom range is active/i)).toBeInTheDocument()
    expect(screen.getAllByText('Apr 1, 2026 - Apr 15, 2026').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('4,210.75 DT')).toBeInTheDocument()
    expect(screen.getByText('138')).toBeInTheDocument()
    expect(analyticsApiMocks.useGetManagerStatsQuery).toHaveBeenLastCalledWith({
      startDate: '2026-04-01',
      endDate: '2026-04-15',
    })
  })
})
