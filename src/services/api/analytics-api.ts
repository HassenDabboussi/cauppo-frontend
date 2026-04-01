import type {
  ManagerAnalyticsOverviewRequest,
  ManagerAnalyticsOverviewSuccessResponse,
  ManagerAnalyticsStatsRequest,
  ManagerAnalyticsStatsSuccessResponse,
} from '@/contracts/rest/manager-analytics.contract'
import type {
  OwnerAnalyticsOverviewRequest,
  OwnerAnalyticsOverviewSuccessResponse,
  OwnerAnalyticsStatsRequest,
  OwnerAnalyticsStatsSuccessResponse,
} from '@/contracts/rest/owner-analytics.contract'
import { baseApi } from '@/services/api/base-api'

type SerializableParamValue = boolean | number | string | undefined

type ManagerStatsArgs = ManagerAnalyticsStatsRequest['query']
type OwnerOverviewArgs = OwnerAnalyticsOverviewRequest['query'] | void
type OwnerStatsArgs = OwnerAnalyticsStatsRequest['query']

const serializeParams = (
  params: object | undefined,
) => {
  if (!params) {
    return 'default'
  }

  const pairs = Object.entries(
    params as Record<string, SerializableParamValue>,
  )
    .filter(([, value]) => value !== undefined)
    .sort(([left], [right]) => left.localeCompare(right))

  if (pairs.length === 0) {
    return 'default'
  }

  return pairs
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&')
}

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getManagerOverview: builder.query<
      ManagerAnalyticsOverviewSuccessResponse,
      void
    >({
      query: () => '/v1/manager/analytics/overview',
      providesTags: ['ManagerAnalytics'],
    }),
    getManagerStats: builder.query<
      ManagerAnalyticsStatsSuccessResponse,
      ManagerStatsArgs
    >({
      query: (params) => ({
        url: '/v1/manager/analytics/stats',
        params,
      }),
      providesTags: (_result, _error, params) => [
        { type: 'ManagerAnalytics', id: serializeParams(params) },
      ],
    }),
    getOwnerOverview: builder.query<
      OwnerAnalyticsOverviewSuccessResponse,
      OwnerOverviewArgs
    >({
      query: (params) => ({
        url: '/v1/owner/analytics/overview',
        ...(params ? { params } : {}),
      }),
      providesTags: (_result, _error, params) => [
        { type: 'OwnerAnalytics', id: serializeParams(params ?? undefined) },
      ],
    }),
    getOwnerStats: builder.query<
      OwnerAnalyticsStatsSuccessResponse,
      OwnerStatsArgs
    >({
      query: (params) => ({
        url: '/v1/owner/analytics/stats',
        params,
      }),
      providesTags: (_result, _error, params) => [
        { type: 'OwnerAnalytics', id: serializeParams(params) },
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetManagerOverviewQuery,
  useGetManagerStatsQuery,
  useGetOwnerOverviewQuery,
  useGetOwnerStatsQuery,
} = analyticsApi