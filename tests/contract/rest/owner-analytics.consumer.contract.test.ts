import type {
  OwnerAnalyticsErrorResponse,
  OwnerAnalyticsOverviewAggregateResponse,
  OwnerAnalyticsOverviewFilteredResponse,
  OwnerAnalyticsStatsAggregateResponse,
  OwnerAnalyticsStatsFilteredResponse,
  OwnerAnalyticsStatsSuccessResponse,
} from '@/contracts/rest/owner-analytics.contract'
import { describe, expect, it } from 'vitest'

const aggregateOverview = {
  date: '2025-11-26',
  organizationId: 'org-001',
  organizationName: 'Delicious Foods Group',
  totalRestaurants: 3,
  activeRestaurants: 3,
  aggregated: {
    todayRevenue: 4850.5,
    todayOrdersCount: 178,
    todayAverageOrderValue: 27.25,
    activeOrdersCount: 18,
    servedOrdersCount: 160,
    totalStaff: 45,
    revenueTrend: [
      {
        date: '2025-11-26',
        revenue: 4400,
      },
    ],
  },
  byRestaurant: [
    {
      restaurantId: '770e8400-e29b-41d4-a716-446655440002',
      name: 'Spizzala',
      todayRevenue: 1850.5,
      todayOrdersCount: 65,
      activeOrdersCount: 6,
      averageRating: 4.8,
    },
  ],
  freshness: {
    status: 'fresh',
    asOf: '2025-11-26T14:35:00Z',
    source: 'rollup',
  },
} satisfies OwnerAnalyticsOverviewAggregateResponse

const filteredOverview = {
  date: '2025-11-26',
  restaurantId: '770e8400-e29b-41d4-a716-446655440002',
  restaurantName: 'Spizzala',
  todayRevenue: 1850.5,
  todayOrdersCount: 65,
  todayAverageOrderValue: 28.47,
  activeOrdersCount: 6,
  servedOrdersCount: 59,
  recentOrders: [
    {
      id: 'ord-051',
      tableNumber: 'Table 8',
      totalPrice: 43,
      status: 'READY',
      itemCount: 4,
      createdAt: '2025-11-26T14:32:00Z',
    },
  ],
  popularItems: [
    {
      menuItemId: 'item-011',
      name: 'Seafood Pasta',
      orderedCount: 14,
      revenue: 280,
    },
  ],
  freshness: {
    status: 'stale',
    asOf: '2025-11-26T14:35:00Z',
    source: 'rollup',
  },
} satisfies OwnerAnalyticsOverviewFilteredResponse

const aggregateStats = {
  period: 'week',
  startDate: '2025-11-20',
  endDate: '2025-11-26',
  organizationId: 'org-001',
  aggregated: {
    totalRevenue: 28500,
    totalOrders: 985,
    averageOrderValue: 28.93,
    totalDiscounts: 1250,
    promotionsRedeemed: 45,
  },
  performanceHighlights: {
    topPerformer: {
      restaurantId: '770e8400-e29b-41d4-a716-446655440002',
      name: 'Spizzala',
      revenue: 10500,
      growth: 12.5,
    },
    bottomPerformer: {
      restaurantId: '770e8400-e29b-41d4-a716-446655440004',
      name: 'The Grill House',
      revenue: 8500,
      growth: -2.1,
    },
  },
  revenueTrend: [
    {
      date: '2025-11-26',
      revenue: 4400,
    },
  ],
  byRestaurant: [
    {
      restaurantId: '770e8400-e29b-41d4-a716-446655440002',
      name: 'Spizzala',
      totalRevenue: 10500,
      totalOrders: 365,
      averageOrderValue: 28.77,
    },
  ],
  trends: {
    revenueChange: 12.5,
    ordersChange: 8.3,
    avgOrderChange: 3.8,
  },
  freshness: {
    status: 'fresh',
    asOf: '2025-11-26T14:35:00Z',
    source: 'rollup',
  },
} satisfies OwnerAnalyticsStatsAggregateResponse

const filteredStats = {
  period: 'month',
  startDate: '2025-11-01',
  endDate: '2025-11-26',
  summary: {
    totalRevenue: 15420,
    totalOrders: 514,
    averageOrderValue: 30,
    peakDay: 'Saturday',
    peakHour: '20:00',
  },
  revenueByDay: [
    {
      date: '2025-11-26',
      revenue: 860,
      ordersCount: 29,
    },
  ],
  ordersByStatus: {
    READY: 8,
    SERVED: 480,
    CANCELLED: 12,
  },
  topItems: [
    {
      menuItemId: 'item-003',
      name: 'Margherita Pizza',
      orderedCount: 96,
      revenue: 1152,
      percentageOfOrders: 18.7,
    },
  ],
  revenueByCategory: [
    {
      categoryId: 'cat-001',
      name: 'Main Courses',
      revenue: 7020,
      percentage: 45.5,
    },
  ],
  ordersByHour: [
    {
      hour: '20:00',
      ordersCount: 61,
    },
  ],
  freshness: {
    status: 'unavailable',
    asOf: '2025-11-26T14:35:00Z',
    source: 'replica',
  },
} satisfies OwnerAnalyticsStatsFilteredResponse

const forbiddenError = {
  error: {
    code: 'FORBIDDEN',
    message: 'User is not an owner',
  },
  traceId: 'trace-owner-403-001',
  timestamp: '2026-03-31T11:00:00Z',
  path: '/v1/owner/analytics/stats',
} satisfies OwnerAnalyticsErrorResponse

const expectCanonicalErrorEnvelope = (
  fixture: OwnerAnalyticsErrorResponse,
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

const isAggregateStats = (
  stats: OwnerAnalyticsStatsSuccessResponse,
): stats is OwnerAnalyticsStatsAggregateResponse => 'aggregated' in stats

describe('GET /v1/owner/analytics/overview', () => {
  it('accepts the aggregate overview branch', () => {
    expect(aggregateOverview).toMatchObject({
      aggregated: {
        todayRevenue: 4850.5,
        todayOrdersCount: 178,
        todayAverageOrderValue: 27.25,
        activeOrdersCount: 18,
        servedOrdersCount: 160,
        totalStaff: 45,
        revenueTrend: [
          {
            date: expect.any(String),
            revenue: expect.any(Number),
          },
        ],
      },
      byRestaurant: [
        {
          restaurantId: expect.any(String),
          name: 'Spizzala',
        },
      ],
      freshness: {
        status: 'fresh',
        asOf: expect.any(String),
        source: 'rollup',
      },
    })
  })

  it('accepts the filtered overview branch as a single-restaurant slice', () => {
    expect(filteredOverview).toMatchObject({
      restaurantId: expect.any(String),
      restaurantName: 'Spizzala',
      todayRevenue: 1850.5,
      recentOrders: [
        {
          id: expect.any(String),
        },
      ],
      popularItems: [
        {
          menuItemId: expect.any(String),
        },
      ],
      freshness: {
        status: 'stale',
        asOf: expect.any(String),
        source: 'rollup',
      },
    })
  })
})

describe('GET /v1/owner/analytics/stats', () => {
  it('accepts the aggregate stats branch with performance highlights and trends', () => {
    expect(aggregateStats).toMatchObject({
      aggregated: {
        totalRevenue: 28500,
        totalOrders: 985,
        averageOrderValue: 28.93,
      },
      performanceHighlights: {
        topPerformer: {
          restaurantId: expect.any(String),
        },
        bottomPerformer: {
          restaurantId: expect.any(String),
        },
      },
      trends: {
        revenueChange: 12.5,
        ordersChange: 8.3,
        avgOrderChange: 3.8,
      },
      byRestaurant: [
        {
          restaurantId: expect.any(String),
        },
      ],
      freshness: {
        status: 'fresh',
        asOf: expect.any(String),
        source: 'rollup',
      },
    })
  })

  it('accepts the filtered stats branch and excludes aggregate-only fields', () => {
    expect(filteredStats).toMatchObject({
      topItems: [
        {
          menuItemId: expect.any(String),
        },
      ],
      ordersByHour: [
        {
          hour: expect.any(String),
        },
      ],
      summary: {
        peakHour: '20:00',
      },
      ordersByStatus: {
        SERVED: 480,
      },
      freshness: {
        status: 'unavailable',
        asOf: expect.any(String),
        source: 'replica',
      },
    })

    expect(Object.hasOwn(filteredStats, 'performanceHighlights')).toBe(false)
  })

  it('discriminates aggregate stats with the consumer-side type guard', () => {
    expect(isAggregateStats(aggregateStats)).toBe(true)
    expect(isAggregateStats(filteredStats)).toBe(false)
  })
})

describe('owner analytics error envelopes', () => {
  it('accepts forbidden payloads in the canonical error envelope', () => {
    expectCanonicalErrorEnvelope(
      forbiddenError,
      'FORBIDDEN',
      '/v1/owner/analytics/stats',
    )
  })
})