import type { CanonicalErrorResponse } from './error.contract'
import type {
  AnalyticsFreshness,
  AnalyticsPeriod,
  ManagerAnalyticsOrdersByHourPoint,
  ManagerAnalyticsOrdersByStatus,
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
} as const

export interface OwnerAnalyticsContractHeaders {
  authorization: string
}

export interface OwnerAnalyticsScopeMetadata {
  organizationId: string
  organizationName?: string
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
}

export interface OwnerAnalyticsOverviewAggregateMetrics {
  todayRevenue: number
  todayOrdersCount: number
  todayAverageOrderValue: number
  activeOrdersCount: number
}

export interface OwnerAnalyticsOverviewRestaurantRow {
  restaurantId: string
  name: string
  todayRevenue: number
  todayOrdersCount: number
  todayAverageOrderValue: number
  activeOrdersCount: number
}

export interface OwnerAnalyticsOverviewSuccessResponse
  extends OwnerAnalyticsOverviewAggregateMetrics {
  date?: string
  freshness?: AnalyticsFreshness
  organizationId?: string
  organizationName?: string
  restaurantStats: ReadonlyArray<OwnerAnalyticsOverviewRestaurantRow>
}

export interface OwnerAnalyticsOverviewContractAggregateKpis {
  todayRevenue: number
  todayOrdersCount: number
  todayAverageOrderValue: number
  activeOrdersCount: number
  servedOrdersCount: number
  totalStaff: number
  revenueTrend: ReadonlyArray<OwnerAnalyticsRevenueTrendPoint>
}

export interface OwnerAnalyticsOverviewRestaurantComparisonRow {
  restaurantId: string
  name: string
  todayRevenue: number
  todayOrdersCount: number
  activeOrdersCount: number
  averageRating?: number
}

export interface OwnerAnalyticsOverviewContractResponse extends OwnerAnalyticsScopeMetadata {
  date: string
  totalRestaurants: number
  activeRestaurants: number
  aggregated: OwnerAnalyticsOverviewContractAggregateKpis
  byRestaurant: ReadonlyArray<OwnerAnalyticsOverviewRestaurantComparisonRow>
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

export interface OwnerAnalyticsAggregatedStats {
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
  totalStaff: number
  revenueTrend: ReadonlyArray<OwnerAnalyticsRevenueTrendPoint>
}

export interface OwnerAnalyticsPerformanceHighlight {
  restaurantId: string
  name: string
  totalRevenue: number
  growthRate?: number
}

export interface OwnerAnalyticsRestaurantBreakdownRow {
  restaurantId: string
  name: string
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
}

export type OwnerAnalyticsSummary = ManagerAnalyticsSummary

export interface OwnerAnalyticsOrdersByStatus {
  SERVED: number
  CANCELLED: number
}

export interface OwnerAggregateStats {
  period: AnalyticsPeriod
  startDate: string
  endDate: string
  organizationId?: string
  aggregated: OwnerAnalyticsAggregatedStats
  performanceHighlights?: ReadonlyArray<OwnerAnalyticsPerformanceHighlight>
  restaurantBreakdown: ReadonlyArray<OwnerAnalyticsRestaurantBreakdownRow>
  summary: OwnerAnalyticsSummary
  freshness: AnalyticsFreshness
}

export interface OwnerRestaurantStats {
  restaurantId: string
  name: string
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
  topItems: ReadonlyArray<ManagerAnalyticsTopItem>
  ordersByHour: ReadonlyArray<ManagerAnalyticsOrdersByHourPoint>
  ordersByStatus: OwnerAnalyticsOrdersByStatus
  summary: OwnerAnalyticsSummary
  freshness: AnalyticsFreshness
}

export type OwnerAnalyticsStatsSuccessResponse = OwnerAggregateStats | OwnerRestaurantStats

export interface OwnerAnalyticsStatsAggregateMetrics {
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
  totalDiscounts?: number
  promotionsRedeemed?: number
}

export interface OwnerAnalyticsStatsPerformanceHighlightEntry {
  restaurantId: string
  name: string
  revenue: number
  growth: number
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
  restaurantName?: string
  summary: OwnerAnalyticsSummary
  revenueByDay: ReadonlyArray<ManagerAnalyticsRevenueByDayPoint>
  ordersByStatus: ManagerAnalyticsOrdersByStatus
  topItems: ReadonlyArray<ManagerAnalyticsTopItem>
  revenueByCategory: ReadonlyArray<ManagerAnalyticsRevenueByCategoryPoint>
  ordersByHour: ReadonlyArray<ManagerAnalyticsOrdersByHourPoint>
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
  value: OwnerAnalyticsStatsSuccessResponse,
): value is OwnerAggregateStats {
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

export interface OwnerAnalyticsFeedbackGlobalContractResponse
  extends OwnerAnalyticsScopeMetadata {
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
    'HTTP 200 with aggregated numeric fields present, byRestaurant = [], and freshness.status = unavailable when the owner organization has no analytics data yet.',
  stats:
    'HTTP 200 with aggregate or restaurant-level numeric fields present, chart arrays = [], and freshness.status = unavailable when the requested period has no analytics data.',
} as const

export const CONTRACT_NOTES = [
  'Sprint 10 CDC baseline exports are OwnerAnalyticsReadContractBundle, OwnerAnalyticsOverviewResponse, OwnerAnalyticsStatsResponse, and OwnerAnalyticsFeedbackGlobalResponse. They match the producer-facing owner analytics payload family used for cross-service verification.',
  'OwnerAnalyticsOverviewSuccessResponse and OwnerAnalyticsStatsSuccessResponse remain as legacy UI-facing typings for the pre-Task 1.5 owner overview screen and should not be used as the Sprint 10 CDC source of truth.',
  'Feedback-global inherits the shared freshness contract even though the seed docs example omits freshness, because Sprint 10 explicitly requires freshness cues across overview, stats, and feedback surfaces.',
  'Empty analytics states are still HTTP 200 success payloads with zero-valued numeric aggregates, empty arrays, and freshness.status = unavailable; only auth, authorization, validation, and not-found cases should use CanonicalErrorResponse.',
].join(' ')
