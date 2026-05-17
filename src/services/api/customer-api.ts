import type { TagDescription } from '@reduxjs/toolkit/query'

import { baseApi } from '@/services/api/base-api'
import type {
  CustomerFeedbackDetail,
  CustomerFeedbackHistoryQuery,
  CustomerFeedbackHistoryResponse,
  CustomerFeedbackSubmitRequest,
  CustomerFeedbackSubmitResponse,
  CustomerFeedbackSummary,
} from '@/contracts/rest/customer-feedback.contract'
import type {
  CustomerActiveOrderHelper,
  CustomerOrderCancelSuccessResponse,
  CustomerOrderDetail,
  CustomerOrderParticipantSection,
  CustomerOrderTimelineEntry,
  CustomerOrderSummary,
  CustomerOrdersListResponse,
  CustomerOrdersQuery,
} from '@/contracts/rest/customer-orders.contract'
import type {
  CustomerProfile,
  CustomerProfileUpdateRequest,
} from '@/contracts/rest/customer-profile.contract'
import type {
  CustomerCartPromoValidationRequest,
  CustomerCartPromoValidationResponse,
} from '@/contracts/rest/customer-cart.contract'

type CustomerProfileWireResponse = {
  id?: string
  userId?: string
  name?: string
  email?: string
  username?: string
  sex?: string | null
  birthDate?: string | null
  province?: string | null
  age?: number | null
  createdAt?: string
  updatedAt?: string
}

type CustomerOrdersListWireResponse = {
  orders?: ReadonlyArray<{
    id?: string
    restaurantId?: string
    restaurantName?: string
    restaurantLogoUrl?: string | null
    tableNumber?: string
    tableSessionId?: string
    participationMode?: 'SHARED_ORDER'
    organizerDisplayName?: string | null
    participantCount?: number | null
    participantSections?: ReadonlyArray<CustomerOrderParticipantSection>
    status?: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'PAID' | 'CANCELLED'
    totalPrice?: number
    itemCount?: number
    createdAt?: string
    fulfilledAt?: string | null
    paidAt?: string | null
    feedbackSubmitted?: boolean
  }>
  pagination?: {
    total?: number
    page?: number
    limit?: number
    totalPages?: number
    hasNext?: boolean
    hasPrevious?: boolean
  }
}

type CustomerOrderDetailWireResponse = {
  id?: string
  restaurantId?: string
  restaurantName?: string
  restaurantLogoUrl?: string | null
  serviceMode?: 'WAITER' | 'SELF_SERVICE'
  tableId?: string
  tableNumber?: string
  tableSessionId?: string
  participationMode?: 'SHARED_ORDER'
  organizerCustomerId?: string
  organizerDisplayName?: string
  attachedCustomerIds?: ReadonlyArray<string>
  status?: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'PAID' | 'CANCELLED'
  totalPrice?: number
  createdAt?: string
  acceptedAt?: string | null
  preparingAt?: string | null
  readyAt?: string | null
  servedAt?: string | null
  paidAt?: string | null
  feedbackSubmitted?: boolean
  participantSections?: ReadonlyArray<CustomerOrderParticipantSection>
  timeline?: ReadonlyArray<{
    status?: string
    timestamp?: string
  }>
}

type CustomerActiveOrderHelperWireResponse = {
  order?: {
    id?: string
    status?: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY'
    serviceMode?: 'WAITER' | 'SELF_SERVICE'
    tableId?: string
    tableSessionId?: string
    participationMode?: 'SHARED_ORDER'
    organizerDisplayName?: string | null
    participantCount?: number | null
    tableNumber?: string
    restaurantId?: string
    restaurantName?: string
    restaurantLogoUrl?: string | null
    totalPrice?: number
    itemCount?: number
    createdAt?: string
  } | null
}

type CustomerOrderCancelWireResponse = {
  id?: string
  status?: 'CANCELLED'
  serviceMode?: 'WAITER' | 'SELF_SERVICE'
  tableId?: string
  tableSessionId?: string
  participationMode?: 'SHARED_ORDER' | 'BROWSE_ONLY'
  tableNumber?: string
  restaurantId?: string
  subtotal?: number
  appliedPromotionId?: string | null
  discountAmount?: number | null
  totalPrice?: number
  createdAt?: string
  cancelled_at?: string
}

type CustomerFeedbackHistoryWireResponse = {
  feedback?: ReadonlyArray<{
    id?: string
    orderId?: string
    restaurantName?: string
    restaurantLogoUrl?: string | null
    rating?: number
    comment?: string | null
    orderTotal?: number | null
    tableNumber?: string | null
    createdAt?: string
  }>
  pagination?: {
    total?: number
    page?: number
    limit?: number
    totalPages?: number
    hasNext?: boolean
    hasPrevious?: boolean
  }
}

type CustomerFeedbackDetailWireResponse = {
  id?: string
  orderId?: string
  restaurantName?: string
  rating?: number
  comment?: string | null
  createdAt?: string
  order?: {
    tableNumber?: string | null
    totalPrice?: number | null
    itemCount?: number | null
    createdAt?: string | null
  } | null
}

export const isCustomerOrderFeedbackEligible = (
  order: Pick<CustomerOrderDetail, 'status' | 'servedAt' | 'paidAt'>,
) =>
  order.status === 'SERVED' ||
  (order.status === 'PAID' && order.servedAt === null && order.paidAt !== null)

type PaginationState = {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

type CustomerProfileUpdateBody = CustomerProfileUpdateRequest['body']
type CustomerFeedbackSubmitBody = CustomerFeedbackSubmitRequest['body']

export type {
  CustomerActiveOrderHelper,
  CustomerFeedbackDetail,
  CustomerFeedbackHistoryQuery,
  CustomerFeedbackHistoryResponse,
  CustomerFeedbackSubmitRequest,
  CustomerFeedbackSubmitResponse,
  CustomerFeedbackSummary,
  CustomerOrderCancelSuccessResponse,
  CustomerOrderDetail,
  CustomerOrderSummary,
  CustomerOrdersListResponse,
  CustomerOrdersQuery,
  CustomerCartPromoValidationResponse,
  CustomerProfile,
  CustomerProfileUpdateRequest,
}

const customerOrderStatuses = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'PAID',
  'CANCELLED',
] as const satisfies ReadonlyArray<CustomerOrderDetail['status']>

const readString = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback)
const readNullableString = (value: unknown) => (typeof value === 'string' ? value : null)
const readNumber = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback)
const isCustomerOrderStatus = (value: unknown): value is CustomerOrderDetail['status'] =>
  typeof value === 'string' &&
  customerOrderStatuses.includes(value as CustomerOrderDetail['status'])

const normalizePagination = (
  pagination:
    | {
        total?: number
        page?: number
        limit?: number
        totalPages?: number
        hasNext?: boolean
        hasPrevious?: boolean
      }
    | null
    | undefined,
  count: number,
): PaginationState => ({
  total: typeof pagination?.total === 'number' ? pagination.total : count,
  page: typeof pagination?.page === 'number' ? pagination.page : 1,
  limit: typeof pagination?.limit === 'number' ? pagination.limit : Math.max(count, 1),
  totalPages: typeof pagination?.totalPages === 'number' ? pagination.totalPages : 1,
  hasNext: pagination?.hasNext === true,
  hasPrevious: pagination?.hasPrevious === true,
})

const normalizeCustomerProfile = (response: CustomerProfileWireResponse): CustomerProfile => ({
  id: readString(response.id),
  userId: readString(response.userId),
  name: readString(response.name),
  email: readString(response.email),
  username: readString(response.username),
  sex: response.sex === 'MALE' || response.sex === 'FEMALE' ? response.sex : null,
  birthDate: readNullableString(response.birthDate),
  province: readNullableString(response.province),
  age: typeof response.age === 'number' ? response.age : null,
  createdAt: readString(response.createdAt),
  updatedAt: readString(response.updatedAt),
})

const normalizeCustomerOrderSummary = (
  response: NonNullable<CustomerOrdersListWireResponse['orders']>[number],
): CustomerOrderSummary => ({
  id: readString(response.id),
  restaurantId: readString(response.restaurantId),
  restaurantName: readString(response.restaurantName),
  restaurantLogoUrl: readNullableString(response.restaurantLogoUrl),
  tableNumber: readString(response.tableNumber),
  tableSessionId: readString(response.tableSessionId),
  participationMode: 'SHARED_ORDER',
  organizerDisplayName: readNullableString(response.organizerDisplayName),
  participantCount: readNumber(response.participantCount, 1),
  participantSections: response.participantSections,
  status: response.status ?? 'PENDING',
  totalPrice: readNumber(response.totalPrice),
  itemCount: readNumber(response.itemCount),
  createdAt: readString(response.createdAt),
  fulfilledAt: readNullableString(response.fulfilledAt),
  paidAt: readNullableString(response.paidAt),
  feedbackSubmitted: response.feedbackSubmitted === true,
})

const normalizeCustomerOrderDetail = (
  response: CustomerOrderDetailWireResponse,
): CustomerOrderDetail => ({
  id: readString(response.id),
  restaurantId: readString(response.restaurantId),
  restaurantName: readString(response.restaurantName),
  restaurantLogoUrl: readNullableString(response.restaurantLogoUrl),
  serviceMode: response.serviceMode ?? 'WAITER',
  tableId: readString(response.tableId),
  tableNumber: readString(response.tableNumber),
  tableSessionId: readString(response.tableSessionId),
  participationMode: 'SHARED_ORDER',
  status: response.status ?? 'PENDING',
  organizerCustomerId: readString(response.organizerCustomerId),
  organizerDisplayName: readString(response.organizerDisplayName),
  attachedCustomerIds: response.attachedCustomerIds ?? [],
  participantSections: response.participantSections ?? [],
  totalPrice: readNumber(response.totalPrice),
  createdAt: readString(response.createdAt),
  acceptedAt: readNullableString(response.acceptedAt),
  preparingAt: readNullableString(response.preparingAt),
  readyAt: readNullableString(response.readyAt),
  servedAt: readNullableString(response.servedAt),
  paidAt: readNullableString(response.paidAt),
  feedbackSubmitted: response.feedbackSubmitted === true,
  timeline: (response.timeline ?? []).reduce<CustomerOrderTimelineEntry[]>((timeline, item) => {
    if (isCustomerOrderStatus(item.status) && typeof item.timestamp === 'string') {
      timeline.push({
        status: item.status,
        timestamp: item.timestamp,
      })
    }

    return timeline
  }, []),
})

const normalizeCustomerActiveOrder = (
  response: CustomerActiveOrderHelperWireResponse,
): CustomerActiveOrderHelper => ({
  order: response.order
    ? {
        id: readString(response.order.id),
        status: response.order.status ?? 'PENDING',
        serviceMode: response.order.serviceMode ?? 'WAITER',
        tableId: readString(response.order.tableId),
        tableSessionId: readString(response.order.tableSessionId),
        participationMode: 'SHARED_ORDER',
        organizerDisplayName: readNullableString(response.order.organizerDisplayName),
        participantCount:
          typeof response.order.participantCount === 'number'
            ? response.order.participantCount
            : null,
        tableNumber: readString(response.order.tableNumber),
        restaurantId: readString(response.order.restaurantId),
        restaurantName: readString(response.order.restaurantName),
        restaurantLogoUrl: readNullableString(response.order.restaurantLogoUrl),
        totalPrice: readNumber(response.order.totalPrice),
        itemCount: readNumber(response.order.itemCount),
        createdAt: readString(response.order.createdAt),
      }
    : null,
})

const normalizeCustomerOrderCancel = (
  response: CustomerOrderCancelWireResponse,
): CustomerOrderCancelSuccessResponse => ({
  id: readString(response.id),
  status: 'CANCELLED',
  cancelledAt: readString(response.cancelled_at),
  serviceMode: response.serviceMode ?? 'WAITER',
  tableId: readString(response.tableId),
  tableSessionId: readString(response.tableSessionId),
  participationMode: response.participationMode ?? 'BROWSE_ONLY',
  tableNumber: readString(response.tableNumber),
  restaurantId: readString(response.restaurantId),
  subtotal: readNumber(response.subtotal),
  appliedPromotionId: readNullableString(response.appliedPromotionId),
  discountAmount: typeof response.discountAmount === 'number' ? response.discountAmount : null,
  totalPrice: readNumber(response.totalPrice),
  createdAt: readString(response.createdAt),
})

const normalizeCustomerFeedbackSummary = (
  response: NonNullable<CustomerFeedbackHistoryWireResponse['feedback']>[number],
): CustomerFeedbackSummary => ({
  id: readString(response.id),
  orderId: readString(response.orderId),
  restaurantName: readString(response.restaurantName),
  restaurantLogoUrl: readNullableString(response.restaurantLogoUrl),
  rating: readNumber(response.rating),
  comment: readNullableString(response.comment),
  orderTotal: typeof response.orderTotal === 'number' ? response.orderTotal : null,
  tableNumber: readNullableString(response.tableNumber),
  createdAt: readString(response.createdAt),
})

const normalizeCustomerFeedbackDetail = (
  response: CustomerFeedbackDetailWireResponse,
): CustomerFeedbackDetail => ({
  id: readString(response.id),
  orderId: readString(response.orderId),
  restaurantName: readString(response.restaurantName),
  rating: readNumber(response.rating),
  comment: readNullableString(response.comment),
  createdAt: readString(response.createdAt),
  order: response.order
    ? {
        tableNumber: readNullableString(response.order.tableNumber),
        totalPrice:
          typeof response.order.totalPrice === 'number' ? response.order.totalPrice : null,
        itemCount: typeof response.order.itemCount === 'number' ? response.order.itemCount : null,
        createdAt: readNullableString(response.order.createdAt),
      }
    : null,
})

export const customerProfileTag = { type: 'CustomerProfile' as const, id: 'SELF' }
export const customerOrdersRootTag = { type: 'CustomerOrders' as const, id: 'LIST' }
export const customerFeedbackRootTag = { type: 'CustomerFeedback' as const, id: 'LIST' }

export const createCustomerRealtimeRefreshTags = (
  orderId?: string | null,
): Array<TagDescription<'CustomerOrders'>> => {
  const tags: Array<TagDescription<'CustomerOrders'>> = [customerOrdersRootTag]

  if (typeof orderId === 'string' && orderId.trim().length > 0) {
    tags.push({ type: 'CustomerOrders', id: orderId })
  }

  return tags
}

export const customerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCustomerProfile: builder.query<CustomerProfile, void>({
      query: () => '/v1/customer/profile',
      transformResponse: (response: CustomerProfileWireResponse) =>
        normalizeCustomerProfile(response),
      providesTags: [customerProfileTag],
    }),
    updateCustomerProfile: builder.mutation<CustomerProfile, CustomerProfileUpdateBody>({
      query: (body) => ({
        url: '/v1/customer/profile',
        method: 'PUT',
        body,
      }),
      transformResponse: (response: CustomerProfileWireResponse) =>
        normalizeCustomerProfile(response),
      invalidatesTags: [customerProfileTag],
    }),
    getCustomerOrders: builder.query<CustomerOrdersListResponse, CustomerOrdersQuery | undefined>({
      query: (query) => ({
        url: '/v1/customer/orders',
        params: query,
      }),
      transformResponse: (response: CustomerOrdersListWireResponse) => {
        const orders = (response.orders ?? []).map(normalizeCustomerOrderSummary)

        return {
          orders,
          pagination: normalizePagination(response.pagination, orders.length),
        }
      },
      providesTags: (result) => [
        customerOrdersRootTag,
        ...(result?.orders ?? []).map((order) => ({
          type: 'CustomerOrders' as const,
          id: order.id,
        })),
      ],
    }),
    getCustomerOrderDetail: builder.query<CustomerOrderDetail, string>({
      query: (orderId) => `/v1/customer/orders/${orderId}`,
      transformResponse: (response: CustomerOrderDetailWireResponse) =>
        normalizeCustomerOrderDetail(response),
      providesTags: (_result, _error, orderId) => [
        { type: 'CustomerOrders' as const, id: orderId },
      ],
    }),
    getCustomerActiveOrder: builder.query<
      CustomerActiveOrderHelper,
      { tableId?: string } | undefined
    >({
      query: (query) =>
        query
          ? {
              url: '/v1/customer/orders/active',
              params: query,
            }
          : '/v1/customer/orders/active',
      transformResponse: (response: CustomerActiveOrderHelperWireResponse) =>
        normalizeCustomerActiveOrder(response),
      providesTags: (result) => [
        customerOrdersRootTag,
        ...(result?.order ? [{ type: 'CustomerOrders' as const, id: result.order.id }] : []),
      ],
    }),
    validateCustomerPromo: builder.mutation<
      CustomerCartPromoValidationResponse,
      CustomerCartPromoValidationRequest['body'] & { tableSessionId: string }
    >({
      query: ({ tableSessionId, ...body }) => ({
        url: `/v1/customer/table-sessions/${tableSessionId}/shared-cart/validate-promo`,
        method: 'POST',
        body,
      }),
    }),
    cancelCustomerOrder: builder.mutation<CustomerOrderCancelSuccessResponse, string>({
      query: (orderId) => ({
        url: `/v1/orders/${orderId}/cancel`,
        method: 'POST',
        body: {},
      }),
      transformResponse: (response: CustomerOrderCancelWireResponse) =>
        normalizeCustomerOrderCancel(response),
      invalidatesTags: (_result, _error, orderId) => [
        customerOrdersRootTag,
        { type: 'CustomerOrders' as const, id: orderId },
      ],
    }),
    getCustomerFeedbackHistory: builder.query<
      CustomerFeedbackHistoryResponse,
      CustomerFeedbackHistoryQuery | undefined
    >({
      query: (query) => ({
        url: '/v1/customer/feedback',
        params: query,
      }),
      transformResponse: (response: CustomerFeedbackHistoryWireResponse) => {
        const feedback = (response.feedback ?? []).map(normalizeCustomerFeedbackSummary)

        return {
          feedback,
          pagination: normalizePagination(response.pagination, feedback.length),
        }
      },
      providesTags: (result) => [
        customerFeedbackRootTag,
        ...(result?.feedback ?? []).map((item) => ({
          type: 'CustomerFeedback' as const,
          id: item.id,
        })),
      ],
    }),
    getCustomerFeedbackDetail: builder.query<CustomerFeedbackDetail, string>({
      query: (feedbackId) => `/v1/feedback/${feedbackId}`,
      transformResponse: (response: CustomerFeedbackDetailWireResponse) =>
        normalizeCustomerFeedbackDetail(response),
      providesTags: (_result, _error, feedbackId) => [
        { type: 'CustomerFeedback' as const, id: feedbackId },
      ],
    }),
    submitCustomerFeedback: builder.mutation<
      CustomerFeedbackSubmitResponse,
      CustomerFeedbackSubmitBody
    >({
      query: (body) => ({
        url: '/v1/feedback',
        method: 'POST',
        body,
      }),
      transformResponse: (response: CustomerFeedbackSubmitResponse) => ({
        ...response,
        comment: typeof response.comment === 'string' ? response.comment : null,
      }),
      invalidatesTags: (_result, _error, { orderId }) => [
        customerFeedbackRootTag,
        customerOrdersRootTag,
        { type: 'CustomerOrders' as const, id: orderId },
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  useCancelCustomerOrderMutation,
  useGetCustomerActiveOrderQuery,
  useGetCustomerFeedbackDetailQuery,
  useGetCustomerFeedbackHistoryQuery,
  useGetCustomerOrderDetailQuery,
  useGetCustomerOrdersQuery,
  useGetCustomerProfileQuery,
  useSubmitCustomerFeedbackMutation,
  useUpdateCustomerProfileMutation,
  useValidateCustomerPromoMutation,
} = customerApi
