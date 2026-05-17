import { useEffect, useState } from 'react'
import {
  KITCHEN_ENDPOINTS,
  type ServiceMode,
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
import { useAppSelector } from '@/store/store'

const kitchenOrdersRootTag = {
  type: 'KitchenOrders' as const,
  id: 'LIST',
}

const kitchenStatsRootTag = {
  type: 'KitchenStats' as const,
  id: 'CURRENT',
}

const isServiceMode = (value: unknown): value is ServiceMode =>
  value === 'WAITER' || value === 'SELF_SERVICE'

const resolveServiceModeFromOrders = (
  orders: ReadonlyArray<{ serviceMode: ServiceMode }> | undefined,
) => {
  const candidate = orders?.[0]?.serviceMode
  return isServiceMode(candidate) ? candidate : null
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

export function useKitchenServiceModeAuthority(defaultMode: ServiceMode = 'WAITER') {
  const queueMode = useAppSelector((state) =>
    resolveServiceModeFromOrders(
      kitchenApi.endpoints.getKitchenQueue.select(undefined)(state).data?.orders,
    ),
  )
  const preparingMode = useAppSelector((state) =>
    resolveServiceModeFromOrders(
      kitchenApi.endpoints.getKitchenPreparing.select(undefined)(state).data?.orders,
    ),
  )
  const readyMode = useAppSelector((state) =>
    resolveServiceModeFromOrders(
      kitchenApi.endpoints.getKitchenReady.select(undefined)(state).data?.orders,
    ),
  )
  const completedMode = useAppSelector((state) =>
    resolveServiceModeFromOrders(
      kitchenApi.endpoints.getKitchenCompleted.select(undefined)(state).data?.orders,
    ),
  )

  const derivedMode = queueMode ?? preparingMode ?? readyMode ?? completedMode
  const [resolvedMode, setResolvedMode] = useState<ServiceMode>(defaultMode)

  useEffect(() => {
    if (derivedMode && derivedMode !== resolvedMode) {
      setResolvedMode(derivedMode)
    }
  }, [derivedMode, resolvedMode])

  return derivedMode ?? resolvedMode
}

export const {
  useGetKitchenQueueQuery,
  useGetKitchenPreparingQuery,
  useGetKitchenReadyQuery,
  useGetKitchenCompletedQuery,
  useGetKitchenStatsQuery,

  usePrepareOrderMutation,
  useReadyOrderMutation,
} = kitchenApi
