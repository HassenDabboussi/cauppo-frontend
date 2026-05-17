import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ManagerOverviewPage } from '@/pages/manager/manager-overview-page'
import { OwnerAnalyticsPage } from '@/pages/owner/owner-analytics-page'
import { OwnerFeedbackPage } from '@/pages/owner/owner-feedback-page'

const analyticsApiMocks = vi.hoisted(() => ({
  useGetManagerOverviewQuery: vi.fn(),
  useGetManagerStatsQuery: vi.fn(),
  useGetOwnerFeedbackGlobalQuery: vi.fn(),
  useGetOwnerOverviewQuery: vi.fn(),
  useGetOwnerStatsQuery: vi.fn(),
}))

const feedbackApiMocks = vi.hoisted(() => ({
  useGetOwnerFeedbackQuery: vi.fn(),
}))

vi.mock('@/services/api/analytics-api', async () => {
  const actual = await vi.importActual('@/services/api/analytics-api')

  return {
    ...actual,
    useGetManagerOverviewQuery: analyticsApiMocks.useGetManagerOverviewQuery,
    useGetManagerStatsQuery: analyticsApiMocks.useGetManagerStatsQuery,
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

type QueryResult<T> = {
  data?: T
  error?: unknown
  isError: boolean
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

const liveGateDisabledError = {
  status: 403,
  code: 'FORBIDDEN',
  message: 'Active-role public ingress is proof-only and disabled for this runtime',
  traceId: 'trace-lane-b-disabled',
  timestamp: '2026-04-24T12:30:00.000Z',
}

function createQueryResult<T>(overrides: Partial<QueryResult<T>> = {}): QueryResult<T> {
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

function renderRoute(element: React.ReactNode, initialEntry: string) {
  return render(<MemoryRouter initialEntries={[initialEntry]}>{element}</MemoryRouter>)
}

describe('lane B REST route stop behavior', () => {
  beforeEach(() => {
    analyticsApiMocks.useGetManagerOverviewQuery.mockReturnValue(
      createQueryResult({
        error: {
          ...liveGateDisabledError,
          path: '/v1/manager/analytics/overview',
        },
      }),
    )
    analyticsApiMocks.useGetManagerStatsQuery.mockReturnValue(
      createQueryResult({
        error: {
          ...liveGateDisabledError,
          path: '/v1/manager/analytics/stats',
        },
      }),
    )
    analyticsApiMocks.useGetOwnerOverviewQuery.mockReturnValue(
      createQueryResult({
        error: {
          ...liveGateDisabledError,
          path: '/v1/owner/analytics/overview',
        },
      }),
    )
    analyticsApiMocks.useGetOwnerStatsQuery.mockReturnValue(
      createQueryResult({
        error: {
          ...liveGateDisabledError,
          path: '/v1/owner/analytics/stats',
        },
      }),
    )
    analyticsApiMocks.useGetOwnerFeedbackGlobalQuery.mockReturnValue(
      createQueryResult({
        error: {
          ...liveGateDisabledError,
          path: '/v1/owner/analytics/feedback/global',
        },
      }),
    )
    feedbackApiMocks.useGetOwnerFeedbackQuery.mockReturnValue(
      createQueryResult({
        error: {
          ...liveGateDisabledError,
          path: '/v1/owner/feedback',
        },
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('stops manager analytics in place when the live gate is disabled or rolled back', () => {
    renderRoute(<ManagerOverviewPage />, '/manager/overview')

    expect(screen.getByRole('heading', { name: /manager analytics paused/i })).toBeInTheDocument()
    expect(
      screen.getByText(/manager analytics stays on the approved lane b rest path/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/will not fall back to legacy-only rest traffic/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /refresh/i })).not.toBeInTheDocument()
  })

  it('stops owner analytics in place and preserves owner rest-only scope', () => {
    renderRoute(<OwnerAnalyticsPage />, '/owner/analytics')

    expect(screen.getByRole('heading', { name: /owner analytics paused/i })).toBeInTheDocument()
    expect(
      screen.getByText(/owner analytics remains a rest-only lane b surface/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/will not fall back to legacy-only rest traffic/i)).toBeInTheDocument()
    expect(
      screen.queryByText(/compare performance across every restaurant/i),
    ).not.toBeInTheDocument()
  })

  it('stops owner feedback in place and preserves read-only scope', () => {
    renderRoute(<OwnerFeedbackPage />, '/owner/feedback')

    expect(screen.getByRole('heading', { name: /owner feedback paused/i })).toBeInTheDocument()
    expect(
      screen.getByText(/owner feedback remains read-only and aggregate-first/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/will not fall back to legacy-only rest traffic/i)).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: /organization feedback/i }),
    ).not.toBeInTheDocument()
  })
})
