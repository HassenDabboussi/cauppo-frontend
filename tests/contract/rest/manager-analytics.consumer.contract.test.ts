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
  revenueTrend: [
    {
      bucketStart: '2025-11-26T14:00:00Z',
      label: '2 PM',
      revenue: 240.5,
      ordersCount: 9,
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
  topRevenueItems: [
    {
      menuItemId: 'item-002',
      name: 'Seafood Platter',
      orderedCount: 40,
      revenue: 1880,
      percentageOfOrders: 12.8,
    },
  ],
  ordersByHour: [
    {
      hour: '19:00',
      ordersCount: 58,
    },
  ],
  peakHours: [
    {
      startHour: '18:00',
      endHour: '20:00',
      revenue: 2240,
      ordersCount: 74,
    },
  ],
  peakDays: [
    {
      date: '2025-11-23',
      label: 'Saturday',
      revenue: 1940,
      ordersCount: 71,
    },
  ],
  extrasRevenue: [
    {
      extraId: 'extra-001',
      name: 'Extra Cheese',
      revenue: 220,
      percentage: 18.4,
      quantity: 31,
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
  it('accepts the overview success payload with sprint 32 live KPI deltas and intraday trend', () => {
    expect(overviewSuccess).toMatchObject({
      todayRevenue: 1250.5,
      todayOrdersCount: 45,
      todayAverageOrderValue: 27.79,
      activeOrdersCount: 5,
      servedOrdersCount: 40,
      paidOrdersCount: 39,
      cancelledOrdersCount: 2,
      revenueDelta: {
        direction: 'up',
      },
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
      revenueTrend: [
        {
          bucketStart: expect.any(String),
          label: expect.any(String),
        },
      ],
      freshness: {
        status: 'fresh',
        asOf: expect.any(String),
        source: 'redis',
      },
    })
  })
})

describe('GET /v1/manager/analytics/stats', () => {
  it('accepts the stats success payload with the full sprint 32 chart family', () => {
    expect(statsSuccess).toMatchObject({
      period: 'week',
      topItems: [
        {
          menuItemId: expect.any(String),
          percentageOfOrders: expect.any(Number),
        },
      ],
      topRevenueItems: [
        {
          menuItemId: expect.any(String),
          revenue: expect.any(Number),
        },
      ],
      summary: {
        peakHour: expect.any(String),
      },
      peakHours: [
        {
          startHour: expect.any(String),
          endHour: expect.any(String),
        },
      ],
      peakDays: [
        {
          date: expect.any(String),
          label: expect.any(String),
        },
      ],
      extrasRevenue: [
        {
          extraId: expect.any(String),
          quantity: expect.any(Number),
        },
      ],
      freshness: {
        status: 'stale',
        asOf: expect.any(String),
        source: 'replica',
      },
    })

    expect(typeof statsSuccess.summary.peakHour).toBe('string')
    for (const point of statsSuccess.ordersByHour) {
      expect(typeof point.hour).toBe('string')
    }
  })
})

describe('manager analytics error envelopes', () => {
  it('accepts forbidden payloads in the canonical error envelope', () => {
    expectCanonicalErrorEnvelope(forbiddenError, 'FORBIDDEN', '/v1/manager/analytics/overview')
  })
})
