import type { CanonicalErrorResponse } from "./error.contract";
import type {
  AnalyticsFreshness,
  AnalyticsPeriod,
  ManagerAnalyticsOverviewSuccessResponse,
  ManagerAnalyticsStatsCustomRangeQuery,
  ManagerAnalyticsStatsPeriodQuery,
  ManagerAnalyticsStatsSuccessResponse,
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
  servedOrdersCount: number;
  totalStaff: number;
  revenueTrend: ReadonlyArray<OwnerAnalyticsRevenueTrendPoint>;
}

export interface OwnerAnalyticsOverviewRestaurantRow {
  restaurantId: string;
  name: string;
  todayRevenue: number;
  todayOrdersCount: number;
  activeOrdersCount: number;
  averageRating?: number;
}

export interface OwnerAnalyticsOverviewAggregateResponse {
  date: string;
  organizationId: string;
  organizationName: string;
  totalRestaurants: number;
  activeRestaurants: number;
  aggregated: OwnerAnalyticsOverviewAggregateMetrics;
  byRestaurant: ReadonlyArray<OwnerAnalyticsOverviewRestaurantRow>;
  freshness: AnalyticsFreshness;
}

export type OwnerAnalyticsOverviewFilteredResponse =
  ManagerAnalyticsOverviewSuccessResponse;

export type OwnerAnalyticsOverviewSuccessResponse =
  | OwnerAnalyticsOverviewAggregateResponse
  | OwnerAnalyticsOverviewFilteredResponse;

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
  totalDiscounts: number;
  promotionsRedeemed: number;
}

export interface OwnerAnalyticsPerformer {
  restaurantId: string;
  name: string;
  revenue: number;
  growth: number;
}

export interface OwnerAnalyticsPerformanceHighlights {
  topPerformer: OwnerAnalyticsPerformer;
  bottomPerformer: OwnerAnalyticsPerformer;
}

export interface OwnerAnalyticsRestaurantStatsRow {
  restaurantId: string;
  name: string;
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
}

export interface OwnerAnalyticsStatTrends {
  revenueChange: number;
  ordersChange: number;
  avgOrderChange: number;
}

export interface OwnerAnalyticsStatsAggregateResponse {
  period: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  organizationId: string;
  aggregated: OwnerAnalyticsAggregatedStats;
  performanceHighlights: OwnerAnalyticsPerformanceHighlights;
  revenueTrend: ReadonlyArray<OwnerAnalyticsRevenueTrendPoint>;
  byRestaurant: ReadonlyArray<OwnerAnalyticsRestaurantStatsRow>;
  trends: OwnerAnalyticsStatTrends;
  freshness: AnalyticsFreshness;
}

export type OwnerAnalyticsStatsFilteredResponse =
  ManagerAnalyticsStatsSuccessResponse;

export type OwnerAnalyticsStatsSuccessResponse =
  | OwnerAnalyticsStatsAggregateResponse
  | OwnerAnalyticsStatsFilteredResponse;

export type OwnerAnalyticsErrorResponse = CanonicalErrorResponse;

export const CONTRACT_NOTES = [
  "docs/api-contracts.md v0.5.1 explicitly documents the aggregate owner overview branch only; the filtered overview branch remains a Sprint 8 consumer expectation, so this contract maps that filtered branch to the documented single-restaurant manager overview slice rather than inventing new field names.",
  "Owner stats is a documented discriminated union: the aggregate branch uses aggregated, performanceHighlights, byRestaurant, and trends, while the filtered branch follows the manager analytics stats structure when restaurantId is supplied.",
  "Sprint 8 task wording uses shorthand such as kpis, revenue, and orders, but the canonical API field names remain aggregated, todayRevenue or totalRevenue, and todayOrdersCount or totalOrders depending on the endpoint.",
].join(" ");