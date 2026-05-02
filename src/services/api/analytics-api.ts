import type {
  ManagerAnalyticsOverviewRequest,
  ManagerAnalyticsOverviewSuccessResponse,
  ManagerAnalyticsStatsRequest,
  ManagerAnalyticsStatsSuccessResponse,
} from '../../../contracts/rest/manager-analytics.contract'
import type {
  OwnerAnalyticsFeedbackGlobalResponse,
  OwnerAnalyticsOverviewRequest,
  OwnerAnalyticsOverviewResponse,
  OwnerAnalyticsStatsRequest,
  OwnerAnalyticsStatsResponse,
} from '../../../contracts/rest/owner-analytics.contract'
import { baseApi } from '@/services/api/base-api'
import { OWNER_ANALYTICS_ENDPOINTS } from '../../../contracts/rest/owner-analytics.contract'

type SerializableParamValue = boolean | number | string | undefined

type ManagerStatsArgs = ManagerAnalyticsStatsRequest['query']
type OwnerOverviewArgs = OwnerAnalyticsOverviewRequest['query'] | undefined
type OwnerStatsArgs = OwnerAnalyticsStatsRequest['query']

export const managerOverviewTag = {
  type: 'ManagerAnalytics' as const,
  id: 'overview',
}

const getOwnerOverviewTag = (params: OwnerOverviewArgs) => ({
  type: 'OwnerAnalytics' as const,
  id: `overview:${serializeParams(params ?? undefined)}`,
})

const getOwnerStatsTag = (params: OwnerStatsArgs) => ({
  type: 'OwnerAnalytics' as const,
  id: `stats:${serializeParams(params)}`,
})

const ownerFeedbackGlobalTag = {
  type: 'OwnerAnalytics' as const,
  id: 'feedback-global',
}

const serializeParams = (params: object | undefined) => {
  if (!params) {
    return 'default'
  }

  const pairs = Object.entries(params as Record<string, SerializableParamValue>)
    .filter(([, value]) => value !== undefined)
    .sort(([left], [right]) => left.localeCompare(right))

  if (pairs.length === 0) {
    return 'default'
  }

  return pairs.map(([key, value]) => `${key}=${String(value)}`).join('&')
}

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getManagerOverview: builder.query<ManagerAnalyticsOverviewSuccessResponse, void>({
      query: () => '/v1/manager/analytics/overview',
      providesTags: () => [managerOverviewTag],
    }),
    getManagerStats: builder.query<ManagerAnalyticsStatsSuccessResponse, ManagerStatsArgs>({
      query: (params) => ({
        url: '/v1/manager/analytics/stats',
        params,
      }),
      providesTags: (_result, _error, params) => [
        { type: 'ManagerAnalytics', id: serializeParams(params) },
      ],
    }),
    getOwnerOverviewContract: builder.query<OwnerAnalyticsOverviewResponse, OwnerOverviewArgs>({
      query: (params) => ({
        url: OWNER_ANALYTICS_ENDPOINTS.overview,
        ...(params ? { params } : {}),
      }),
      providesTags: (_result, _error, params) => [getOwnerOverviewTag(params)],
    }),
    getOwnerOverview: builder.query<OwnerAnalyticsOverviewResponse, OwnerOverviewArgs>({
      query: (params) => ({
        url: OWNER_ANALYTICS_ENDPOINTS.overview,
        ...(params ? { params } : {}),
      }),
      providesTags: (_result, _error, params) => [getOwnerOverviewTag(params)],
    }),
    getOwnerStatsContract: builder.query<OwnerAnalyticsStatsResponse, OwnerStatsArgs>({
      query: (params) => ({
        url: OWNER_ANALYTICS_ENDPOINTS.stats,
        params,
      }),
      providesTags: (_result, _error, params) => [getOwnerStatsTag(params)],
    }),
    getOwnerStats: builder.query<OwnerAnalyticsStatsResponse, OwnerStatsArgs>({
      query: (params) => ({
        url: OWNER_ANALYTICS_ENDPOINTS.stats,
        params,
      }),
      providesTags: (_result, _error, params) => [getOwnerStatsTag(params)],
    }),
    getOwnerFeedbackGlobal: builder.query<OwnerAnalyticsFeedbackGlobalResponse, void>({
      query: () => OWNER_ANALYTICS_ENDPOINTS.feedbackGlobal,
      providesTags: () => [ownerFeedbackGlobalTag],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetManagerOverviewQuery,
  useGetManagerStatsQuery,
  useGetOwnerFeedbackGlobalQuery,
  useGetOwnerOverviewContractQuery,
  useGetOwnerOverviewQuery,
  useGetOwnerStatsContractQuery,
  useGetOwnerStatsQuery,
} = analyticsApi
