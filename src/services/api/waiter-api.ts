import {
  WAITER_ORDERS_ENDPOINTS,
  type CreateWaiterOrderRequest,
  type CreateWaiterOrderResponse,
  type WaiterAcceptOrderResponse,
  type WaiterOrderDetailResponse,
  type WaiterOrdersQuery,
  type WaiterOrdersResponse,
  type WaiterServeOrderResponse,
  type WaiterStatsResponse,
} from '../../../contracts/rest/waiter-orders.contract'
import { baseApi } from '@/services/api/base-api'

const waiterOrdersRootTag = {
  type: 'WaiterOrders' as const,
  id: 'LIST',
}

const waiterStatsRootTag = {
  type: 'WaiterStats' as const,
  id: 'CURRENT',
}

export const waiterOrderTags = [waiterOrdersRootTag, waiterStatsRootTag] as const

export const waiterApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getWaiterOrders: builder.query<WaiterOrdersResponse, WaiterOrdersQuery>({
      query: (params = {}) => {
        const searchParams = new URLSearchParams()
        if (params.tab) {
          searchParams.set('tab', params.tab)
        }
        if (params.status) {
          searchParams.set('status', params.status)
        }
        if (params.since) {
          searchParams.set('since', params.since)
        }
        const queryString = searchParams.toString()
        return {
          url: `${WAITER_ORDERS_ENDPOINTS.collection}${queryString ? `?${queryString}` : ''}`,
        }
      },
      providesTags: [waiterOrdersRootTag],
    }),

    getWaiterStats: builder.query<WaiterStatsResponse, void>({
      query: () => ({
        url: WAITER_ORDERS_ENDPOINTS.stats,
      }),
      providesTags: [waiterStatsRootTag],
    }),

    acceptOrder: builder.mutation<WaiterAcceptOrderResponse, string>({
      query: (orderId) => ({
        url: WAITER_ORDERS_ENDPOINTS.accept(orderId),
        method: 'POST',
        body: {},
      }),
      invalidatesTags: (_result, _error, _orderId) => [waiterOrdersRootTag, waiterStatsRootTag],
    }),

    serveOrder: builder.mutation<WaiterServeOrderResponse, string>({
      query: (orderId) => ({
        url: WAITER_ORDERS_ENDPOINTS.serve(orderId),
        method: 'POST',
        body: {},
      }),
      invalidatesTags: (_result, _error, _orderId) => [waiterOrdersRootTag, waiterStatsRootTag],
    }),

    createWaiterOrder: builder.mutation<CreateWaiterOrderResponse, CreateWaiterOrderRequest>({
      query: (body) => ({
        url: WAITER_ORDERS_ENDPOINTS.collection,
        method: 'POST',
        body,
      }),
      invalidatesTags: [waiterOrdersRootTag, waiterStatsRootTag],
    }),

    getWaiterOrderDetail: builder.query<WaiterOrderDetailResponse, string>({
      query: (orderId) => ({
        url: `${WAITER_ORDERS_ENDPOINTS.collection}/${encodeURIComponent(orderId)}`,
      }),
      providesTags: (_result, _error, orderId) => [{ type: 'WaiterOrders', id: orderId }],
    }),
  }),
})

export const {
  useGetWaiterOrdersQuery,
  useGetWaiterStatsQuery,
  useAcceptOrderMutation,
  useServeOrderMutation,
  useCreateWaiterOrderMutation,
  useGetWaiterOrderDetailQuery,
} = waiterApi
