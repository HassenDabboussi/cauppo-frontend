import {
  CASHIER_ENDPOINTS,
  type CashierQueueOrder,
  type CashierOrdersQuery,
  type CashierOrdersResponse,
  type CashierPayOrderRequest,
  type CashierPayOrderResponse,
  type CashierSummaryResponse,
  type CashierTicketResponse,
} from '../../../contracts/rest/cashier.contract'
import { baseApi } from '@/services/api/base-api'

export const cashierOrdersRootTag = {
  type: 'CashierOrders' as const,
  id: 'LIST',
}

export const cashierSummaryRootTag = {
  type: 'CashierSummary' as const,
  id: 'CURRENT',
}

export const getCashierOrderTag = (orderId: string) => ({
  type: 'CashierOrders' as const,
  id: orderId,
})

type CashierPayOrderMutationArgs = {
  orderId: string
  queueOrder?: CashierQueueOrder
} & CashierPayOrderRequest

const createPaidHistoryOrder = (
  queueOrder: CashierQueueOrder,
  response: CashierPayOrderResponse,
): CashierQueueOrder => ({
  ...queueOrder,
  status: response.status,
  paidAt: response.paid_at,
})

const updateSummaryAfterSettlement = (
  summary: CashierSummaryResponse,
  queueOrder: CashierQueueOrder,
): CashierSummaryResponse => {
  const collectedToday = summary.collectedToday + 1
  const totalRevenue = summary.totalRevenue + queueOrder.totalPrice

  return {
    awaitingPayment: Math.max(summary.awaitingPayment - 1, 0),
    collectedToday,
    totalRevenue,
    averageOrderValue: collectedToday > 0 ? Number((totalRevenue / collectedToday).toFixed(2)) : 0,
  }
}

const cashierDashboardQueryOptions = {
  pollingInterval: 30_000,
  refetchOnFocus: true,
  refetchOnMountOrArgChange: true,
} as const

const cashierPaidOrdersQueryOptions = {
  refetchOnFocus: true,
  refetchOnMountOrArgChange: true,
} as const

export const cashierApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCashierOrders: builder.query<CashierOrdersResponse, CashierOrdersQuery | undefined>({
      query: (params) => ({
        url: CASHIER_ENDPOINTS.collection,
        params: params?.status ? { status: params.status } : undefined,
      }),
      providesTags: (result) => [
        cashierOrdersRootTag,
        ...(result?.orders ?? []).map((order) => getCashierOrderTag(order.id)),
      ],
    }),

    getCashierOrderTicket: builder.query<CashierTicketResponse, string>({
      query: (orderId) => CASHIER_ENDPOINTS.byId(orderId),
      providesTags: (_result, _error, orderId) => [getCashierOrderTag(orderId)],
    }),

    getCashierSummary: builder.query<CashierSummaryResponse, void>({
      query: () => CASHIER_ENDPOINTS.summary,
      providesTags: () => [cashierSummaryRootTag],
    }),

    payCashierOrder: builder.mutation<CashierPayOrderResponse, CashierPayOrderMutationArgs>({
      query: ({ orderId, body }) => ({
        url: CASHIER_ENDPOINTS.pay(orderId),
        method: 'POST',
        body,
      }),
      onQueryStarted: async ({ orderId, queueOrder }, { dispatch, queryFulfilled }) => {
        if (!queueOrder) {
          return
        }

        try {
          const { data } = await queryFulfilled
          const paidOrder = createPaidHistoryOrder(queueOrder, data)

          dispatch(
            cashierApi.util.updateQueryData('getCashierOrders', undefined, (draft) => ({
              ...draft,
              count: Math.max(draft.count - 1, 0),
              orders: draft.orders.filter((order) => order.id !== orderId),
            })),
          )

          dispatch(
            cashierApi.util.updateQueryData('getCashierOrders', { status: 'PAID' }, (draft) => ({
              ...draft,
              count: draft.orders.some((order) => order.id === orderId)
                ? draft.count
                : draft.count + 1,
              orders: [paidOrder, ...draft.orders.filter((order) => order.id !== orderId)],
            })),
          )

          dispatch(
            cashierApi.util.updateQueryData('getCashierSummary', undefined, (draft) =>
              updateSummaryAfterSettlement(draft, queueOrder),
            ),
          )

          dispatch(
            cashierApi.util.updateQueryData('getCashierOrderTicket', orderId, (draft) => ({
              ...draft,
              status: data.status,
            })),
          )
        } catch {
          // Tag invalidation remains the fallback convergence path on failed settlements.
        }
      },
      invalidatesTags: (_result, _error, { orderId }) => [
        cashierOrdersRootTag,
        cashierSummaryRootTag,
        getCashierOrderTag(orderId),
      ],
    }),
  }),
})

export const {
  useGetCashierOrdersQuery,
  useGetCashierOrderTicketQuery,
  useGetCashierSummaryQuery,
  usePayCashierOrderMutation,
} = cashierApi

export const useCashierDashboardOrdersQuery = () =>
  useGetCashierOrdersQuery(undefined, cashierDashboardQueryOptions)

export const useCashierDashboardSummaryQuery = () =>
  useGetCashierSummaryQuery(undefined, cashierDashboardQueryOptions)

export const useCashierPaidOrdersQuery = () =>
  useGetCashierOrdersQuery({ status: 'PAID' }, cashierPaidOrdersQueryOptions)
