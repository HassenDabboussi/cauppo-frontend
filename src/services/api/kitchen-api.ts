import {
  KITCHEN_ENDPOINTS,
  type KitchenQueueResponse,
  type KitchenPreparingResponse,
  type KitchenReadyResponse,
  type KitchenCompletedResponse,
  type KitchenStatsResponse,
  type KitchenPrepareOrderResponse,
  type KitchenReadyOrderResponse,
} from '../../../contracts/rest/kitchen.contract'
import { baseApi } from '@/services/api/base-api'
import { playSuccessChime } from '@/lib/sound-utils'

const kitchenOrdersRootTag = {
  type: 'KitchenOrders' as const,
  id: 'LIST',
}

const kitchenStatsRootTag = {
  type: 'KitchenStats' as const,
  id: 'CURRENT',
}

export const kitchenApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getKitchenQueue: builder.query<KitchenQueueResponse, void>({
      query: () => ({
        url: KITCHEN_ENDPOINTS.queue,
      }),
      providesTags: [{ type: 'KitchenOrders', id: 'QUEUE' }],
    }),

    getKitchenPreparing: builder.query<KitchenPreparingResponse, void>({
      query: () => ({
        url: KITCHEN_ENDPOINTS.preparing,
      }),
      providesTags: [{ type: 'KitchenOrders', id: 'PREPARING' }],
    }),

    getKitchenReady: builder.query<KitchenReadyResponse, void>({
      query: () => ({
        url: KITCHEN_ENDPOINTS.ready,
      }),
      providesTags: [{ type: 'KitchenOrders', id: 'READY' }],
    }),

    getKitchenCompleted: builder.query<KitchenCompletedResponse, void>({
      query: () => ({
        url: KITCHEN_ENDPOINTS.completed,
      }),
      providesTags: [{ type: 'KitchenOrders', id: 'COMPLETED' }],
    }),

    getKitchenStats: builder.query<KitchenStatsResponse, void>({
      query: () => ({
        url: KITCHEN_ENDPOINTS.stats,
      }),
      providesTags: [kitchenStatsRootTag],
    }),

    prepareOrder: builder.mutation<KitchenPrepareOrderResponse, string>({
      query: (orderId) => ({
        url: KITCHEN_ENDPOINTS.prepare(orderId),
        method: 'POST',
        body: {},
      }),
      invalidatesTags: (_result, _error, _orderId) => [
        { type: 'KitchenOrders', id: 'QUEUE' },
        { type: 'KitchenOrders', id: 'PREPARING' },
        kitchenStatsRootTag,
      ],
    }),

    readyOrder: builder.mutation<KitchenReadyOrderResponse, string>({
      query: (orderId) => ({
        url: KITCHEN_ENDPOINTS.readyAction(orderId),
        method: 'POST',
        body: {},
      }),
      onQueryStarted: async (_orderId, { queryFulfilled }) => {
        try {
          await queryFulfilled
          playSuccessChime()
        } catch {
          // ignore errors
        }
      },
      invalidatesTags: (_result, _error, _orderId) => [
        { type: 'KitchenOrders', id: 'PREPARING' },
        { type: 'KitchenOrders', id: 'READY' },
        kitchenStatsRootTag,
      ],
    }),
  }),
})

export const {
  useGetKitchenQueueQuery,
  useGetKitchenPreparingQuery,
  useGetKitchenReadyQuery,
  useGetKitchenCompletedQuery,
  useGetKitchenStatsQuery,
  usePrepareOrderMutation,
  useReadyOrderMutation,
} = kitchenApi
