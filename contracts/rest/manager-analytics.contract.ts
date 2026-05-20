import type { CanonicalErrorResponse } from './error.contract'

export const MANAGER_ANALYTICS_ENDPOINTS = {
  overview: '/v1/manager/analytics/overview',
  stats: '/v1/manager/analytics/stats',
  live: '/v1/manager/analytics/live',
} as const

export type AnalyticsFreshnessStatus = 'fresh' | 'stale' | 'unavailable'

export type AnalyticsFreshnessSource = 'redis' | 'rollup' | 'replica' | 'websocket'

export type AnalyticsPeriod = 'today' | 'week' | 'month' | 'year'

export type AnalyticsTrendDirection = 'up' | 'down' | 'flat'

export type OrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'PAID'
  | 'CANCELLED'

export interface AnalyticsFreshness {
  status: AnalyticsFreshnessStatus
  asOf: string
  source: AnalyticsFreshnessSource
}

export interface AnalyticsDelta {
  value: number
  percentage: number | null
  direction: AnalyticsTrendDirection
  comparisonLabel: string
}

export interface ManagerAnalyticsOverviewRequest {
  headers: {
    authorization: string
  }
}

export interface ManagerAnalyticsRecentOrder {
  id: string
  tableNumber: string
  totalPrice: number
  status: OrderStatus
  itemCount: number
  createdAt: string
  guestCount?: number
}

export interface ManagerAnalyticsPopularItem {
  menuItemId: string
  name: string
  orderedCount: number
  revenue: number
  percentageOfOrders?: number
  shareOfRevenue?: number
}

export interface ManagerAnalyticsRevenueTrendPoint {
  bucketStart: string
  label: string
  revenue: number
  ordersCount: number
}

export interface ManagerAnalyticsOverviewSuccessResponse {
  date: string
  restaurantId: string
  restaurantName: string
  todayRevenue: number
  todayOrdersCount: number
  todayAverageOrderValue: number
  activeOrdersCount: number
  servedOrdersCount: number
  paidOrdersCount: number
  cancelledOrdersCount: number
  revenueDelta: AnalyticsDelta
  ordersDelta: AnalyticsDelta
  averageOrderValueDelta: AnalyticsDelta
  recentOrders: ReadonlyArray<ManagerAnalyticsRecentOrder>
  popularItems: ReadonlyArray<ManagerAnalyticsPopularItem>
  revenueTrend: ReadonlyArray<ManagerAnalyticsRevenueTrendPoint>
  freshness: AnalyticsFreshness
}

export interface ManagerAnalyticsStatsPeriodQuery {
  period: AnalyticsPeriod
  startDate?: string
  endDate?: string
}

export interface ManagerAnalyticsStatsCustomRangeQuery {
  period?: AnalyticsPeriod
  startDate: string
  endDate: string
}

export interface ManagerAnalyticsStatsRequest {
  headers: {
    authorization: string
  }
  query: ManagerAnalyticsStatsPeriodQuery | ManagerAnalyticsStatsCustomRangeQuery
}

export interface ManagerAnalyticsSummary {
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
  peakDay: string
  peakHour: string
}

export interface ManagerAnalyticsRevenueByDayPoint {
  date: string
  revenue: number
  ordersCount: number
}

export type ManagerAnalyticsOrdersByStatus = Partial<Record<OrderStatus, number>>

export interface ManagerAnalyticsTopItem {
  menuItemId: string
  name: string
  orderedCount: number
  revenue: number
  percentageOfOrders: number
}

export interface ManagerAnalyticsRevenueByCategoryPoint {
  categoryId: string
  name: string
  revenue: number
  percentage: number
}

export interface ManagerAnalyticsOrdersByHourPoint {
  hour: string
  ordersCount: number
}

export interface ManagerAnalyticsPeakHourPoint {
  startHour: string
  endHour: string
  revenue: number
  ordersCount: number
}

export interface ManagerAnalyticsPeakDayPoint {
  date: string
  label: string
  revenue: number
  ordersCount: number
}

export interface ManagerAnalyticsExtraRevenuePoint {
  extraId: string
  name: string
  revenue: number
  percentage: number
  quantity: number
}

export interface ManagerAnalyticsStatsSuccessResponse {
  period: AnalyticsPeriod
  startDate: string
  endDate: string
  summary: ManagerAnalyticsSummary
  revenueByDay: ReadonlyArray<ManagerAnalyticsRevenueByDayPoint>
  ordersByStatus: ManagerAnalyticsOrdersByStatus
  topItems: ReadonlyArray<ManagerAnalyticsTopItem>
  topRevenueItems: ReadonlyArray<ManagerAnalyticsTopItem>
  revenueByCategory: ReadonlyArray<ManagerAnalyticsRevenueByCategoryPoint>
  ordersByHour: ReadonlyArray<ManagerAnalyticsOrdersByHourPoint>
  peakHours: ReadonlyArray<ManagerAnalyticsPeakHourPoint>
  peakDays: ReadonlyArray<ManagerAnalyticsPeakDayPoint>
  extrasRevenue: ReadonlyArray<ManagerAnalyticsExtraRevenuePoint>
  freshness: AnalyticsFreshness
}

export interface ManagerAnalyticsLiveUpdatePayload {
  todayRevenue: number
  todayOrdersCount: number
  todayAverageOrderValue: number
  activeOrdersCount: number
  servedOrdersCount: number
  paidOrdersCount: number
  cancelledOrdersCount: number
  revenueDelta?: AnalyticsDelta
  ordersDelta?: AnalyticsDelta
  averageOrderValueDelta?: AnalyticsDelta
  revenueTrend?: ReadonlyArray<ManagerAnalyticsRevenueTrendPoint>
  lastOrder?: ManagerAnalyticsRecentOrder
}

export interface ManagerAnalyticsPopularItemsPayload {
  popularItems: ReadonlyArray<ManagerAnalyticsPopularItem>
}

export interface ManagerAnalyticsOrderStatusChangedPayload {
  orderId: string
  tableNumber: string
  previousStatus: string
  newStatus: ManagerAnalyticsRecentOrder['status']
  activeOrdersCount: number
  servedOrdersCount: number
  paidOrdersCount: number
  cancelledOrdersCount: number
}

export interface ManagerAnalyticsLiveStatusPayload {
  state: 'healthy' | 'degraded'
  code:
    | 'LIVE_STREAM_ACTIVE'
    | 'REST_SNAPSHOT_ONLY'
    | 'REDIS_UNAVAILABLE'
    | 'CONSUMER_UNAVAILABLE'
  message: string
}

export type ManagerAnalyticsLiveMessage =
  | {
      type: 'analytics.live_update'
      timestamp: string
      data: ManagerAnalyticsLiveUpdatePayload
    }
  | {
      type: 'analytics.popular_items'
      timestamp: string
      data: ManagerAnalyticsPopularItemsPayload
    }
  | {
      type: 'order.status_changed'
      timestamp: string
      data: ManagerAnalyticsOrderStatusChangedPayload
    }
  | {
      type: 'analytics.live_status'
      timestamp: string
      data: ManagerAnalyticsLiveStatusPayload
    }

export type ManagerAnalyticsErrorResponse = CanonicalErrorResponse

export const CONTRACT_NOTES = [
  'Sprint 32 freezes manager analytics around two surfaces: a live overview and a historical stats endpoint, both with explicit freshness and no placeholder chart arrays in non-empty seeded scenarios.',
  'Manager overview now includes yesterday deltas, paid and cancelled counters, and an intraday revenueTrend so the overview route can fully power the intended dashboard cards and chart.',
  'Manager stats now includes topRevenueItems, peakHours, peakDays, and extrasRevenue in addition to the Sprint 7 dimensions, because the attached manager analytics UI and the SRS both require those read models.',
  'Manager live WebSocket messages are part of the public contract surface for Sprint 32 and must carry the same operational counters as the overview snapshot.',
].join(' ')
