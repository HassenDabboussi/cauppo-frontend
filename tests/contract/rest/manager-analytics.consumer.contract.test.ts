import type {
  ManagerAnalyticsErrorResponse,
  ManagerAnalyticsOverviewSuccessResponse,
  ManagerAnalyticsStatsSuccessResponse,
} from '@/contracts/rest/manager-analytics.contract'
import { describe, expect, it } from 'vitest'

const overviewSuccess = {
  date: '2025-11-26',
  restaurantId: '770e8400-e29b-41d4-a716-446655440002',
  restaurantName: 'Spizzala',
  todayRevenue: 1250.5,
  todayOrdersCount: 45,
  todayAverageOrderValue: 27.79,
  activeOrdersCount: 5,
  servedOrdersCount: 40,
  recentOrders: [
    {
      id: 'ord-045',
      tableNumber: 'Table 7',
      totalPrice: 32.5,
      status: 'SERVED',
      itemCount: 3,
      createdAt: '2025-11-26T14:30:00Z',
    },
  ],
  popularItems: [
    {
      menuItemId: 'item-001',
      name: 'Margherita Pizza',
      orderedCount: 12,
      revenue: 144,
    },
  ],
  freshness: {
    status: 'fresh',
    asOf: '2025-11-26T14:35:00Z',
    source: 'redis',
  },
} satisfies ManagerAnalyticsOverviewSuccessResponse

const statsSuccess = {
  period: 'week',
  startDate: '2025-11-19',
  endDate: '2025-11-26',
  summary: {
    totalRevenue: 8750.25,
    totalOrders: 312,
    averageOrderValue: 28.05,
    peakDay: 'Saturday',
    peakHour: '19:00',
  },
  revenueByDay: [
    {
      date: '2025-11-19',
      revenue: 1100.5,
      ordersCount: 42,
    },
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
    {
      categoryId: 'cat-001',
      name: 'Main Courses',
      revenue: 4200.5,
      percentage: 48,
    },
  ],
  ordersByHour: [
    {
      hour: '19:00',
      ordersCount: 58,
    },
  ],
  freshness: {
    status: 'stale',
    asOf: '2025-11-26T14:35:00Z',
    source: 'replica',
  },
} satisfies ManagerAnalyticsStatsSuccessResponse

const forbiddenError = {
  error: {
    code: 'FORBIDDEN',
    message: 'User is not a manager',
  },
  traceId: 'trace-manager-403-001',
  timestamp: '2026-03-31T10:30:00Z',
  path: '/v1/manager/analytics/overview',
} satisfies ManagerAnalyticsErrorResponse

const expectCanonicalErrorEnvelope = (
  fixture: ManagerAnalyticsErrorResponse,
  expectedCode: string,
  expectedPath: string,
) => {
  expect(fixture).toMatchObject({
    error: {
      code: expectedCode,
      message: expect.any(String),
    },
    traceId: expect.any(String),
    timestamp: expect.any(String),
    path: expectedPath,
  })
}

describe('GET /v1/manager/analytics/overview', () => {
  it('accepts the overview success payload without undocumented delta fields', () => {
    expect(overviewSuccess).toMatchObject({
      todayRevenue: 1250.5,
      todayOrdersCount: 45,
      todayAverageOrderValue: 27.79,
      activeOrdersCount: 5,
      servedOrdersCount: 40,
      recentOrders: [
        {
          id: expect.any(String),
          status: 'SERVED',
        },
      ],
      popularItems: [
        {
          menuItemId: expect.any(String),
          name: 'Margherita Pizza',
        },
      ],
      freshness: {
        status: 'fresh',
        asOf: expect.any(String),
        source: 'redis',
      },
    })

    expect(Object.hasOwn(overviewSuccess, 'delta')).toBe(false)
    expect(Object.hasOwn(overviewSuccess, 'priorPeriod')).toBe(false)
  })
})

describe('GET /v1/manager/analytics/stats', () => {
  it('accepts the stats success payload with string-based hour fields and freshness', () => {
    expect(statsSuccess).toMatchObject({
      period: 'week',
      topItems: [
        {
          menuItemId: expect.any(String),
          percentageOfOrders: expect.any(Number),
        },
      ],
      summary: {
        peakHour: expect.any(String),
      },
      freshness: {
        status: 'stale',
        asOf: expect.any(String),
        source: 'replica',
      },
    })

    expect(typeof statsSuccess.summary.peakHour).toBe('string')
    statsSuccess.ordersByHour.forEach((point) => {
      expect(typeof point.hour).toBe('string')
    })
  })
})

describe('manager analytics error envelopes', () => {
  it('accepts forbidden payloads in the canonical error envelope', () => {
    expectCanonicalErrorEnvelope(
      forbiddenError,
      'FORBIDDEN',
      '/v1/manager/analytics/overview',
    )
  })
})