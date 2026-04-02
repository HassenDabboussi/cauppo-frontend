import type { CanonicalErrorResponse } from "./error.contract";
import type {
  AnalyticsFreshness,
  AnalyticsPeriod,
  ManagerAnalyticsOrdersByHourPoint,
  ManagerAnalyticsStatsCustomRangeQuery,
  ManagerAnalyticsStatsPeriodQuery,
  ManagerAnalyticsSummary,
  ManagerAnalyticsTopItem,
} from "./manager-analytics.contract";

export interface OwnerAnalyticsOverviewAggregateRequest {
  headers: {
    authorization: string;
  };
  query?: {
    restaurantId?: never;
  };
}

export interface OwnerAnalyticsOverviewFilteredRequest {
  headers: {
    authorization: string;
  };
  query: {
    restaurantId: string;
  };
}

export type OwnerAnalyticsOverviewRequest =
  | OwnerAnalyticsOverviewAggregateRequest
  | OwnerAnalyticsOverviewFilteredRequest;

export interface OwnerAnalyticsRevenueTrendPoint {
  date: string;
  revenue: number;
}

export interface OwnerAnalyticsOverviewAggregateMetrics {
  todayRevenue: number;
  todayOrdersCount: number;
  todayAverageOrderValue: number;
  activeOrdersCount: number;
}

export interface OwnerAnalyticsOverviewRestaurantRow {
  restaurantId: string;
  name: string;
  todayRevenue: number;
  todayOrdersCount: number;
  todayAverageOrderValue: number;
  activeOrdersCount: number;
}

export interface OwnerAnalyticsOverviewSuccessResponse
  extends OwnerAnalyticsOverviewAggregateMetrics {
  date?: string;
  freshness?: AnalyticsFreshness;
  organizationId?: string;
  organizationName?: string;
  restaurantStats: ReadonlyArray<OwnerAnalyticsOverviewRestaurantRow>;
}

type OwnerAnalyticsStatsBaseQuery =
  | ManagerAnalyticsStatsPeriodQuery
  | ManagerAnalyticsStatsCustomRangeQuery;

export interface OwnerAnalyticsStatsAggregateRequest {
  headers: {
    authorization: string;
  };
  query: OwnerAnalyticsStatsBaseQuery & {
    restaurantId?: never;
  };
}

export interface OwnerAnalyticsStatsFilteredRequest {
  headers: {
    authorization: string;
  };
  query: OwnerAnalyticsStatsBaseQuery & {
    restaurantId: string;
  };
}

export type OwnerAnalyticsStatsRequest =
  | OwnerAnalyticsStatsAggregateRequest
  | OwnerAnalyticsStatsFilteredRequest;

export interface OwnerAnalyticsAggregatedStats {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  totalStaff: number;
  revenueTrend: ReadonlyArray<OwnerAnalyticsRevenueTrendPoint>;
}

export interface OwnerAnalyticsPerformanceHighlight {
  restaurantId: string;
  name: string;
  totalRevenue: number;
  growthRate?: number;
}

export interface OwnerAnalyticsRestaurantBreakdownRow {
  restaurantId: string;
  name: string;
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
}

export type OwnerAnalyticsSummary = ManagerAnalyticsSummary;

export interface OwnerAnalyticsOrdersByStatus {
  SERVED: number;
  CANCELLED: number;
}

export interface OwnerAggregateStats {
  period: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  organizationId?: string;
  aggregated: OwnerAnalyticsAggregatedStats;
  performanceHighlights?: ReadonlyArray<OwnerAnalyticsPerformanceHighlight>;
  restaurantBreakdown: ReadonlyArray<OwnerAnalyticsRestaurantBreakdownRow>;
  summary: OwnerAnalyticsSummary;
  freshness: AnalyticsFreshness;
}

export interface OwnerRestaurantStats {
  restaurantId: string;
  name: string;
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  topItems: ReadonlyArray<ManagerAnalyticsTopItem>;
  ordersByHour: ReadonlyArray<ManagerAnalyticsOrdersByHourPoint>;
  ordersByStatus: OwnerAnalyticsOrdersByStatus;
  summary: OwnerAnalyticsSummary;
  freshness: AnalyticsFreshness;
}

export type OwnerAnalyticsStatsSuccessResponse = OwnerAggregateStats | OwnerRestaurantStats;

export function isAggregateOwnerStats(
  value: OwnerAnalyticsStatsSuccessResponse,
): value is OwnerAggregateStats {
  return "aggregated" in value;
}

export type OwnerAnalyticsErrorResponse = CanonicalErrorResponse;

export const CONTRACT_NOTES = [
  "Sprint 8 owner analytics consumes a structural discriminated union and must branch on the presence of the aggregated key instead of a synthetic scope field.",
  "Overview consumers only rely on todayRevenue, todayOrdersCount, todayAverageOrderValue, activeOrdersCount, and restaurantStats for the portfolio summary surface.",
  "Restaurant detail analytics reuses the manager-style detailed branch for top items, hourly orders, and summary fields while owner aggregate analytics adds restaurantBreakdown and optional performanceHighlights.",
].join(" ");