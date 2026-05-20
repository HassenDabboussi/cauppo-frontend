import type { CanonicalErrorResponse } from './error.contract'
import type {
  AnalyticsFreshness,
  AnalyticsPeriod,
  ManagerAnalyticsExtraRevenuePoint,
  ManagerAnalyticsOrdersByHourPoint,
  ManagerAnalyticsOrdersByStatus,
  ManagerAnalyticsPeakDayPoint,
  ManagerAnalyticsPeakHourPoint,
  ManagerAnalyticsRevenueByCategoryPoint,
  ManagerAnalyticsRevenueByDayPoint,
  ManagerAnalyticsStatsCustomRangeQuery,
  ManagerAnalyticsStatsPeriodQuery,
  ManagerAnalyticsSummary,
  ManagerAnalyticsTopItem,
} from './manager-analytics.contract'

export const OWNER_ANALYTICS_ENDPOINTS = {
  feedbackGlobal: '/v1/owner/analytics/feedback/global',
  overview: '/v1/owner/analytics/overview',
  stats: '/v1/owner/analytics/stats',
  byRestaurant: '/v1/owner/analytics/by-restaurant',
  restaurantAnalytics: (restaurantId: string) => `/v1/owner/restaurants/${restaurantId}/analytics`,
} as const

export interface OwnerAnalyticsContractHeaders {
  authorization: string
}

export interface OwnerAnalyticsScopeMetadata {
  organizationId: string
  organizationName: string
}

export interface OwnerAnalyticsOverviewAggregateRequest {
  headers: OwnerAnalyticsContractHeaders
  query?: {
    restaurantId?: never
  }
}

export interface OwnerAnalyticsOverviewFilteredRequest {
  headers: OwnerAnalyticsContractHeaders
  query: {
    restaurantId: string
  }
}

export type OwnerAnalyticsOverviewRequest =
  | OwnerAnalyticsOverviewAggregateRequest
  | OwnerAnalyticsOverviewFilteredRequest

export interface OwnerAnalyticsRevenueTrendPoint {
  date: string
  revenue: number
  restaurantId?: string
  restaurantName?: string
}

export interface OwnerAnalyticsRecentActivityEntry {
  activityId: string
  restaurantId: string
  restaurantName: string
  type: 'order_created' | 'order_paid' | 'feedback_received' | 'staff_changed'
  description: string
  occurredAt: string
}

export interface OwnerAnalyticsOverviewAggregateMetrics {
  todayRevenue: number
  todayOrdersCount: number
  todayAverageOrderValue: number
  activeOrdersCount: number
  servedOrdersCount: number
  totalStaff: number
  activeStaffCount: number
  averageRating: number
  revenueTrend: ReadonlyArray<OwnerAnalyticsRevenueTrendPoint>
}

export interface OwnerAnalyticsOverviewRestaurantComparisonRow {
  restaurantId: string
  name: string
  todayRevenue: number
  todayOrdersCount: number
  todayAverageOrderValue: number
  activeOrdersCount: number
  activeStaffCount: number
  averageRating: number
}

export interface OwnerAnalyticsOverviewContractResponse extends OwnerAnalyticsScopeMetadata {
  date: string
  totalRestaurants: number
  activeRestaurants: number
  aggregated: OwnerAnalyticsOverviewAggregateMetrics
  byRestaurant: ReadonlyArray<OwnerAnalyticsOverviewRestaurantComparisonRow>
  recentActivity: ReadonlyArray<OwnerAnalyticsRecentActivityEntry>
  freshness: AnalyticsFreshness
}

type OwnerAnalyticsStatsBaseQuery =
  | ManagerAnalyticsStatsPeriodQuery
  | ManagerAnalyticsStatsCustomRangeQuery

export interface OwnerAnalyticsStatsAggregateRequest {
  headers: OwnerAnalyticsContractHeaders
  query: OwnerAnalyticsStatsBaseQuery & {
    restaurantId?: never
  }
}

export interface OwnerAnalyticsStatsFilteredRequest {
  headers: OwnerAnalyticsContractHeaders
  query: OwnerAnalyticsStatsBaseQuery & {
    restaurantId: string
  }
}

export type OwnerAnalyticsStatsRequest =
  | OwnerAnalyticsStatsAggregateRequest
  | OwnerAnalyticsStatsFilteredRequest

export interface OwnerAnalyticsStatsAggregateMetrics {
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
  activeRestaurants: number
  averageRating: number
}

export interface OwnerAnalyticsStatsPerformanceHighlightEntry {
  restaurantId: string
  name: string
  revenue: number
  growth: number
  averageRating?: number
}

export interface OwnerAnalyticsStatsPerformanceHighlights {
  topPerformer?: OwnerAnalyticsStatsPerformanceHighlightEntry
  bottomPerformer?: OwnerAnalyticsStatsPerformanceHighlightEntry
}

export interface OwnerAnalyticsStatsRestaurantComparisonRow {
  restaurantId: string
  name: string
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
  activeStaffCount: number
  averageRating: number
}

export interface OwnerAnalyticsStatsTrends {
  revenueChange: number
  ordersChange: number
  avgOrderChange: number
}

export interface OwnerAnalyticsStatsAggregateContractResponse extends OwnerAnalyticsScopeMetadata {
  period: AnalyticsPeriod
  startDate: string
  endDate: string
  aggregated: OwnerAnalyticsStatsAggregateMetrics
  performanceHighlights?: OwnerAnalyticsStatsPerformanceHighlights
  revenueTrend: ReadonlyArray<OwnerAnalyticsRevenueTrendPoint>
  byRestaurant: ReadonlyArray<OwnerAnalyticsStatsRestaurantComparisonRow>
  trends?: OwnerAnalyticsStatsTrends
  freshness: AnalyticsFreshness
}

export interface OwnerAnalyticsStatsRestaurantContractResponse {
  period: AnalyticsPeriod
  startDate: string
  endDate: string
  restaurantId: string
  restaurantName: string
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

export type OwnerAnalyticsStatsContractResponse =
  | OwnerAnalyticsStatsAggregateContractResponse
  | OwnerAnalyticsStatsRestaurantContractResponse

export function isAggregateOwnerAnalyticsStatsContractResponse(
  value: OwnerAnalyticsStatsContractResponse,
): value is OwnerAnalyticsStatsAggregateContractResponse {
  return 'aggregated' in value
}

export function isAggregateOwnerStats(
  value: OwnerAnalyticsStatsContractResponse,
): value is OwnerAnalyticsStatsAggregateContractResponse {
  return 'aggregated' in value
}

export interface OwnerAnalyticsFeedbackGlobalRequest {
  headers: OwnerAnalyticsContractHeaders
}

export type OwnerAnalyticsRatingBucket = '1' | '2' | '3' | '4' | '5'

export type OwnerAnalyticsRestaurantTrend = 'UP' | 'DOWN' | 'STABLE'

export type OwnerAnalyticsRatingDistribution = Readonly<Record<OwnerAnalyticsRatingBucket, number>>

export interface OwnerAnalyticsFeedbackRestaurantRanking {
  restaurantId: string
  name: string
  rating: number
  trend: OwnerAnalyticsRestaurantTrend
}

export interface OwnerAnalyticsFeedbackGlobalContractResponse extends OwnerAnalyticsScopeMetadata {
  averageRating: number
  totalReviews: number
  ratingDistribution: OwnerAnalyticsRatingDistribution
  restaurantRankings: ReadonlyArray<OwnerAnalyticsFeedbackRestaurantRanking>
  freshness: AnalyticsFreshness
}

export type OwnerAnalyticsOverviewResponse = OwnerAnalyticsOverviewContractResponse

export type OwnerAnalyticsStatsResponse = OwnerAnalyticsStatsContractResponse

export type OwnerAnalyticsFeedbackGlobalResponse = OwnerAnalyticsFeedbackGlobalContractResponse

export interface OwnerAnalyticsReadContractBundle {
  overview: OwnerAnalyticsOverviewResponse
  stats: OwnerAnalyticsStatsResponse
  feedbackGlobal: OwnerAnalyticsFeedbackGlobalResponse
}

export type OwnerAnalyticsErrorResponse = CanonicalErrorResponse

export type OwnerAnalyticsFeedbackGlobalErrorResponse = CanonicalErrorResponse

export const OWNER_ANALYTICS_EMPTY_SEMANTICS = {
  error: 'All non-2xx responses must use the shared canonical error envelope.',
  feedbackGlobal:
    'HTTP 200 with averageRating = 0, totalReviews = 0, ratingDistribution buckets 1-5 present with zero values, restaurantRankings = [], and freshness.status = unavailable when no feedback exists for the owner organization.',
  overview:
    'HTTP 200 with aggregated numeric fields present, byRestaurant = [], recentActivity = [], and freshness.status = unavailable when the owner organization has no analytics data yet.',
  stats:
    'HTTP 200 with aggregate or restaurant-level numeric fields present, chart arrays = [], and freshness.status = unavailable when the requested period has no analytics data.',
} as const

export const CONTRACT_NOTES = [
  'Sprint 32 freezes owner analytics around a canonical REST-only surface with overview, aggregate stats, by-restaurant aliasing, and restaurant drill-down aliases that preserve SRS compatibility.',
  'Owner overview now requires activeStaffCount and recentActivity because both are called for by the SRS owner workspace and are necessary to close the remaining manager-owner issue set.',
  'Owner restaurant drill-down mirrors the manager stats contract, including topRevenueItems, peakHours, peakDays, and extrasRevenue, but remains read-only and ownership-scoped.',
  'The legacy query-param restaurantId filter can remain as a compatibility path, but the canonical contract surface must also expose /v1/owner/analytics/by-restaurant and /v1/owner/restaurants/:id/analytics.',
].join(' ')
