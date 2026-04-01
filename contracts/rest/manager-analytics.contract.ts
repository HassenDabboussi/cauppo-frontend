import type { CanonicalErrorResponse } from "./error.contract";

export type AnalyticsFreshnessStatus = "fresh" | "stale" | "unavailable";

export type AnalyticsPeriod = "today" | "week" | "month" | "year";

export type OrderStatus =
  | "PENDING"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "SERVED"
  | "PAID"
  | "CANCELLED";

export interface AnalyticsFreshness {
  status: AnalyticsFreshnessStatus;
  asOf: string;
  source: string;
}

export interface ManagerAnalyticsOverviewRequest {
  headers: {
    authorization: string;
  };
}

export interface ManagerAnalyticsRecentOrder {
  id: string;
  tableNumber: string;
  totalPrice: number;
  status: OrderStatus;
  itemCount: number;
  createdAt: string;
}

export interface ManagerAnalyticsPopularItem {
  menuItemId: string;
  name: string;
  orderedCount: number;
  revenue: number;
}

export interface ManagerAnalyticsOverviewSuccessResponse {
  date: string;
  restaurantId: string;
  restaurantName: string;
  todayRevenue: number;
  todayOrdersCount: number;
  todayAverageOrderValue: number;
  activeOrdersCount: number;
  servedOrdersCount: number;
  recentOrders: ReadonlyArray<ManagerAnalyticsRecentOrder>;
  popularItems: ReadonlyArray<ManagerAnalyticsPopularItem>;
  freshness: AnalyticsFreshness;
}

export interface ManagerAnalyticsStatsPeriodQuery {
  period: AnalyticsPeriod;
  startDate?: string;
  endDate?: string;
}

export interface ManagerAnalyticsStatsCustomRangeQuery {
  period?: AnalyticsPeriod;
  startDate: string;
  endDate: string;
}

export interface ManagerAnalyticsStatsRequest {
  headers: {
    authorization: string;
  };
  query:
    | ManagerAnalyticsStatsPeriodQuery
    | ManagerAnalyticsStatsCustomRangeQuery;
}

export interface ManagerAnalyticsSummary {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  peakDay: string;
  peakHour: string;
}

export interface ManagerAnalyticsRevenueByDayPoint {
  date: string;
  revenue: number;
  ordersCount: number;
}

export type ManagerAnalyticsOrdersByStatus = Partial<Record<OrderStatus, number>>;

export interface ManagerAnalyticsTopItem {
  menuItemId: string;
  name: string;
  orderedCount: number;
  revenue: number;
  percentageOfOrders: number;
}

export interface ManagerAnalyticsRevenueByCategoryPoint {
  categoryId: string;
  name: string;
  revenue: number;
  percentage: number;
}

export interface ManagerAnalyticsOrdersByHourPoint {
  hour: string;
  ordersCount: number;
}

export interface ManagerAnalyticsStatsSuccessResponse {
  period: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  summary: ManagerAnalyticsSummary;
  revenueByDay: ReadonlyArray<ManagerAnalyticsRevenueByDayPoint>;
  ordersByStatus: ManagerAnalyticsOrdersByStatus;
  topItems: ReadonlyArray<ManagerAnalyticsTopItem>;
  revenueByCategory: ReadonlyArray<ManagerAnalyticsRevenueByCategoryPoint>;
  ordersByHour: ReadonlyArray<ManagerAnalyticsOrdersByHourPoint>;
  freshness: AnalyticsFreshness;
}

export type ManagerAnalyticsErrorResponse = CanonicalErrorResponse;

export const CONTRACT_NOTES = [
  "Manager overview and stats contracts follow docs/api-contracts.md v0.5.1 field names exactly, including recentOrders, popularItems, summary, topItems, ordersByHour, and freshness.",
  "The API examples only show freshness.status as fresh, but Sprint 8 consumer handling and degraded-state requirements require the contract to admit stale and unavailable freshness states as well.",
  "Manager stats supports either a named period or a custom date range where startDate and endDate override period.",
].join(" ");