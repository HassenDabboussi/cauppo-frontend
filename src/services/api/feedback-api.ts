import { baseApi } from '@/services/api/base-api'
import {
  FEEDBACK_ENDPOINTS,
  type FeedbackStatus,
  type OwnerFeedbackResponse,
} from '../../../contracts/rest/feedback.contract'

const ownerFeedbackTag = {
  type: 'OwnerFeedback' as const,
  id: 'owner-feedback',
}

const managerFeedbackListTag = {
  type: 'ManagerFeedback' as const,
  id: 'LIST',
}

const managerFeedbackSummaryTag = {
  type: 'ManagerFeedback' as const,
  id: 'SUMMARY',
}

const managerFeedbackBatchEndpoints = {
  archive: '/v1/manager/feedback/batch/archive',
  read: '/v1/manager/feedback/batch/read',
  summary: '/v1/manager/feedback/summary',
} as const

const feedbackStatuses = [
  'SUBMITTED',
  'READ',
  'ARCHIVED',
] as const satisfies ReadonlyArray<FeedbackStatus>
const orderStatuses = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'PAID',
  'CANCELLED',
] as const

type ManagerFeedbackOrderStatus = (typeof orderStatuses)[number]

type ManagerFeedbackListQuery = {
  status?: FeedbackStatus | 'all'
  page?: number
  limit?: number
}

type ManagerFeedbackDetailWire = {
  id?: string
  feedbackId?: string
  customerId?: string
  customerName?: string
  customerEmail?: string
  comment?: string | null
  content?: string | null
  rating?: number
  status?: unknown
  orderId?: string
  createdAt?: string
  readAt?: string | null
  archivedAt?: string | null
  updatedAt?: string | null
  order?: {
    id?: string
    status?: unknown
    tableNumber?: string | null
    totalPrice?: number | null
    createdAt?: string | null
    servedAt?: string | null
    acceptedBy?: {
      id?: string
      name?: string | null
    } | null
    items?: ReadonlyArray<{
      name?: string
      quantity?: number
      itemPrice?: number | null
      extrasPrice?: number | null
      subtotal?: number | null
      extras?: ReadonlyArray<string>
    }>
    itemCount?: number | null
  } | null
}

type ManagerFeedbackListWireItem = ManagerFeedbackDetailWire & {
  orderTotal?: number | null
  tableNumber?: string | null
}

type ManagerFeedbackListWireResponse = {
  items?: ReadonlyArray<ManagerFeedbackListWireItem>
  feedback?: ReadonlyArray<ManagerFeedbackListWireItem>
  pagination?: {
    total?: number
    page?: number
    limit?: number
    totalPages?: number
    hasNext?: boolean
    hasPrevious?: boolean
  }
}

type ManagerFeedbackBatchWireResponse = {
  updated?: number
  archived?: number
  updatedCount?: number
  feedbackIds?: ReadonlyArray<string>
  updatedAt?: string
  archivedAt?: string
  skippedCount?: number
  skippedReason?: string | null
}

type ManagerFeedbackSummaryWireResponse = {
  period?: string
  startDate?: string | null
  endDate?: string | null
  summary?: {
    averageRating?: number
    totalCount?: number
    newCount?: number
    submittedCount?: number
    readCount?: number
    archivedCount?: number
  }
  distribution?: Partial<Record<'1' | '2' | '3' | '4' | '5', number>>
}

export type ManagerFeedbackOrderItem = {
  name: string
  quantity: number
  itemPrice: number | null
  extrasPrice: number | null
  subtotal: number | null
  extras: ReadonlyArray<string>
}

export type ManagerFeedbackOrderContext = {
  id: string
  status: ManagerFeedbackOrderStatus | null
  tableNumber: string | null
  totalPrice: number | null
  createdAt: string | null
  servedAt: string | null
  acceptedBy: {
    id: string | null
    name: string | null
  } | null
  items: ReadonlyArray<ManagerFeedbackOrderItem>
  itemCount: number | null
}

export type ManagerFeedbackListItem = {
  feedbackId: string
  customerId: string | null
  customerName: string | null
  customerEmail: string | null
  orderId: string
  orderTotal: number | null
  tableNumber: string | null
  content: string | null
  rating: number
  status: FeedbackStatus
  createdAt: string
  readAt: string | null
  archivedAt: string | null
  updatedAt: string | null
}

export type ManagerFeedbackDetail = ManagerFeedbackListItem & {
  order: ManagerFeedbackOrderContext | null
}

export type ManagerFeedbackListResponse = {
  items: ReadonlyArray<ManagerFeedbackListItem>
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNext: boolean
    hasPrevious: boolean
  }
}

export type ManagerFeedbackSummaryResponse = {
  period: string
  startDate: string | null
  endDate: string | null
  summary: {
    averageRating: number
    totalCount: number
    newCount: number
    readCount: number
    archivedCount: number
  }
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>
}

export type ManagerFeedbackBatchMutationResponse = {
  updatedCount: number
  feedbackIds: ReadonlyArray<string>
  processedAt: string | null
  skippedCount: number
  skippedReason: string | null
}

type ManagerFeedbackBatchMutationBody = {
  feedbackIds: ReadonlyArray<string>
}

const isFeedbackStatus = (value: unknown): value is FeedbackStatus =>
  typeof value === 'string' && feedbackStatuses.includes(value as FeedbackStatus)

const isManagerFeedbackOrderStatus = (value: unknown): value is ManagerFeedbackOrderStatus =>
  typeof value === 'string' && orderStatuses.includes(value as ManagerFeedbackOrderStatus)

const readString = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback)

const readNullableString = (value: unknown) => (typeof value === 'string' ? value : null)

const readNumber = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback)

const normalizeManagerFeedbackStatus = (value: unknown): FeedbackStatus =>
  isFeedbackStatus(value) ? value : 'SUBMITTED'

const normalizeManagerFeedbackOrderStatus = (value: unknown): ManagerFeedbackOrderStatus | null =>
  isManagerFeedbackOrderStatus(value) ? value : null

const normalizeManagerFeedbackItem = (
  response: ManagerFeedbackListWireItem,
): ManagerFeedbackListItem => ({
  feedbackId: readString(response.feedbackId ?? response.id),
  customerId: readNullableString(response.customerId),
  customerName: readNullableString(response.customerName),
  customerEmail: readNullableString(response.customerEmail),
  orderId: readString(response.orderId ?? response.order?.id),
  orderTotal:
    typeof response.orderTotal === 'number'
      ? response.orderTotal
      : typeof response.order?.totalPrice === 'number'
        ? response.order.totalPrice
        : null,
  tableNumber:
    typeof response.tableNumber === 'string'
      ? response.tableNumber
      : typeof response.order?.tableNumber === 'string'
        ? response.order.tableNumber
        : null,
  content:
    typeof response.content === 'string'
      ? response.content
      : typeof response.comment === 'string'
        ? response.comment
        : null,
  rating: readNumber(response.rating, 0),
  status: normalizeManagerFeedbackStatus(response.status),
  createdAt: readString(response.createdAt),
  readAt: readNullableString(response.readAt),
  archivedAt: readNullableString(response.archivedAt),
  updatedAt: readNullableString(response.updatedAt),
})

const normalizeManagerFeedbackOrderItem = (
  response: NonNullable<NonNullable<ManagerFeedbackDetailWire['order']>['items']>[number],
): ManagerFeedbackOrderItem => ({
  name: readString(response.name, 'Unknown item'),
  quantity: readNumber(response.quantity, 1),
  itemPrice: typeof response.itemPrice === 'number' ? response.itemPrice : null,
  extrasPrice: typeof response.extrasPrice === 'number' ? response.extrasPrice : null,
  subtotal: typeof response.subtotal === 'number' ? response.subtotal : null,
  extras: Array.isArray(response.extras)
    ? response.extras.filter((value): value is string => typeof value === 'string')
    : [],
})

const deriveItemCount = (items: ReadonlyArray<ManagerFeedbackOrderItem>) =>
  items.reduce((total, item) => total + item.quantity, 0)

const normalizeManagerFeedbackDetail = (
  response: ManagerFeedbackDetailWire,
): ManagerFeedbackDetail => {
  const normalizedItems = Array.isArray(response.order?.items)
    ? response.order.items.map(normalizeManagerFeedbackOrderItem)
    : []
  const acceptedById = readNullableString(response.order?.acceptedBy?.id)
  const acceptedByName = readNullableString(response.order?.acceptedBy?.name)

  return {
    ...normalizeManagerFeedbackItem(response),
    order: response.order
      ? {
          id: readString(response.order.id ?? response.orderId),
          status: normalizeManagerFeedbackOrderStatus(response.order.status),
          tableNumber: readNullableString(response.order.tableNumber),
          totalPrice:
            typeof response.order.totalPrice === 'number' ? response.order.totalPrice : null,
          createdAt: readNullableString(response.order.createdAt),
          servedAt: readNullableString(response.order.servedAt),
          acceptedBy:
            acceptedById || acceptedByName
              ? {
                  id: acceptedById,
                  name: acceptedByName,
                }
              : null,
          items: normalizedItems,
          itemCount:
            typeof response.order.itemCount === 'number'
              ? response.order.itemCount
              : normalizedItems.length > 0
                ? deriveItemCount(normalizedItems)
                : null,
        }
      : null,
  }
}

const normalizeManagerFeedbackListResponse = (
  response: ManagerFeedbackListWireResponse,
): ManagerFeedbackListResponse => {
  const items = Array.isArray(response.items)
    ? response.items.map(normalizeManagerFeedbackItem)
    : Array.isArray(response.feedback)
      ? response.feedback.map(normalizeManagerFeedbackItem)
      : []

  return {
    items,
    pagination: {
      total:
        typeof response.pagination?.total === 'number' ? response.pagination.total : items.length,
      page: typeof response.pagination?.page === 'number' ? response.pagination.page : 1,
      limit:
        typeof response.pagination?.limit === 'number'
          ? response.pagination.limit
          : items.length || 20,
      totalPages:
        typeof response.pagination?.totalPages === 'number'
          ? response.pagination.totalPages
          : items.length > 0
            ? 1
            : 0,
      hasNext: response.pagination?.hasNext === true,
      hasPrevious: response.pagination?.hasPrevious === true,
    },
  }
}

const emptyDistribution: ManagerFeedbackSummaryResponse['distribution'] = {
  '1': 0,
  '2': 0,
  '3': 0,
  '4': 0,
  '5': 0,
}

const normalizeManagerFeedbackSummaryResponse = (
  response: ManagerFeedbackSummaryWireResponse,
): ManagerFeedbackSummaryResponse => ({
  period: readString(response.period, 'all'),
  startDate: readNullableString(response.startDate),
  endDate: readNullableString(response.endDate),
  summary: {
    averageRating: readNumber(response.summary?.averageRating, 0),
    totalCount: readNumber(response.summary?.totalCount, 0),
    newCount:
      typeof response.summary?.newCount === 'number'
        ? response.summary.newCount
        : readNumber(response.summary?.submittedCount, 0),
    readCount: readNumber(response.summary?.readCount, 0),
    archivedCount: readNumber(response.summary?.archivedCount, 0),
  },
  distribution: {
    '1': readNumber(response.distribution?.['1'], emptyDistribution['1']),
    '2': readNumber(response.distribution?.['2'], emptyDistribution['2']),
    '3': readNumber(response.distribution?.['3'], emptyDistribution['3']),
    '4': readNumber(response.distribution?.['4'], emptyDistribution['4']),
    '5': readNumber(response.distribution?.['5'], emptyDistribution['5']),
  },
})

const normalizeManagerFeedbackBatchResponse = (
  response: ManagerFeedbackBatchWireResponse,
): ManagerFeedbackBatchMutationResponse => ({
  updatedCount:
    typeof response.updatedCount === 'number'
      ? response.updatedCount
      : typeof response.updated === 'number'
        ? response.updated
        : typeof response.archived === 'number'
          ? response.archived
          : 0,
  feedbackIds: Array.isArray(response.feedbackIds)
    ? response.feedbackIds.filter((value): value is string => typeof value === 'string')
    : [],
  processedAt:
    typeof response.updatedAt === 'string'
      ? response.updatedAt
      : typeof response.archivedAt === 'string'
        ? response.archivedAt
        : null,
  skippedCount: readNumber(response.skippedCount, 0),
  skippedReason: readNullableString(response.skippedReason),
})

const toManagerFeedbackListParams = (query?: ManagerFeedbackListQuery | undefined) => {
  if (!query) {
    return undefined
  }

  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === 'all') {
      continue
    }

    params.set(key, String(value))
  }

  return params
}

const getManagerFeedbackItemTag = (feedbackId: string) => ({
  type: 'ManagerFeedback' as const,
  id: `ITEM:${feedbackId}`,
})

export const feedbackApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getManagerFeedbackList: builder.query<
      ManagerFeedbackListResponse,
      ManagerFeedbackListQuery | undefined
    >({
      query: (query) => ({
        url: FEEDBACK_ENDPOINTS.managerList,
        params: toManagerFeedbackListParams(query),
      }),
      transformResponse: (response: ManagerFeedbackListWireResponse) =>
        normalizeManagerFeedbackListResponse(response),
      providesTags: (result) => [
        managerFeedbackListTag,
        ...(result?.items ?? []).map((item) => getManagerFeedbackItemTag(item.feedbackId)),
      ],
    }),
    getManagerFeedbackDetail: builder.query<ManagerFeedbackDetail, string>({
      query: (feedbackId) => FEEDBACK_ENDPOINTS.managerDetail(feedbackId),
      transformResponse: (response: ManagerFeedbackDetailWire) =>
        normalizeManagerFeedbackDetail(response),
      providesTags: (_result, _error, feedbackId) => [getManagerFeedbackItemTag(feedbackId)],
    }),
    getManagerFeedbackSummary: builder.query<
      ManagerFeedbackSummaryResponse,
      { period?: string } | undefined
    >({
      query: (query) => ({
        url: managerFeedbackBatchEndpoints.summary,
        params:
          query?.period && query.period !== 'all'
            ? new URLSearchParams({ period: query.period })
            : undefined,
      }),
      transformResponse: (response: ManagerFeedbackSummaryWireResponse) =>
        normalizeManagerFeedbackSummaryResponse(response),
      providesTags: () => [managerFeedbackSummaryTag],
    }),
    markManagerFeedbackRead: builder.mutation<ManagerFeedbackDetail, string>({
      query: (feedbackId) => ({
        url: FEEDBACK_ENDPOINTS.managerMarkRead(feedbackId),
        method: 'PATCH',
      }),
      transformResponse: (response: ManagerFeedbackDetailWire) =>
        normalizeManagerFeedbackDetail(response),
      invalidatesTags: (_result, _error, feedbackId) => [
        managerFeedbackListTag,
        managerFeedbackSummaryTag,
        getManagerFeedbackItemTag(feedbackId),
      ],
    }),
    archiveManagerFeedback: builder.mutation<ManagerFeedbackDetail, string>({
      query: (feedbackId) => ({
        url: FEEDBACK_ENDPOINTS.managerArchive(feedbackId),
        method: 'PATCH',
      }),
      transformResponse: (response: ManagerFeedbackDetailWire) =>
        normalizeManagerFeedbackDetail(response),
      invalidatesTags: (_result, _error, feedbackId) => [
        managerFeedbackListTag,
        managerFeedbackSummaryTag,
        getManagerFeedbackItemTag(feedbackId),
      ],
    }),
    unarchiveManagerFeedback: builder.mutation<ManagerFeedbackDetail, string>({
      query: (feedbackId) => ({
        url: FEEDBACK_ENDPOINTS.managerUnarchive(feedbackId),
        method: 'PATCH',
      }),
      transformResponse: (response: ManagerFeedbackDetailWire) =>
        normalizeManagerFeedbackDetail(response),
      invalidatesTags: (_result, _error, feedbackId) => [
        managerFeedbackListTag,
        managerFeedbackSummaryTag,
        getManagerFeedbackItemTag(feedbackId),
      ],
    }),
    batchMarkManagerFeedbackRead: builder.mutation<
      ManagerFeedbackBatchMutationResponse,
      ManagerFeedbackBatchMutationBody
    >({
      query: (body) => ({
        url: managerFeedbackBatchEndpoints.read,
        method: 'POST',
        body,
      }),
      transformResponse: (response: ManagerFeedbackBatchWireResponse) =>
        normalizeManagerFeedbackBatchResponse(response),
      invalidatesTags: (_result, _error, arg) => [
        managerFeedbackListTag,
        managerFeedbackSummaryTag,
        ...arg.feedbackIds.map((feedbackId) => getManagerFeedbackItemTag(feedbackId)),
      ],
    }),
    batchArchiveManagerFeedback: builder.mutation<
      ManagerFeedbackBatchMutationResponse,
      ManagerFeedbackBatchMutationBody
    >({
      query: (body) => ({
        url: managerFeedbackBatchEndpoints.archive,
        method: 'POST',
        body,
      }),
      transformResponse: (response: ManagerFeedbackBatchWireResponse) =>
        normalizeManagerFeedbackBatchResponse(response),
      invalidatesTags: (_result, _error, arg) => [
        managerFeedbackListTag,
        managerFeedbackSummaryTag,
        ...arg.feedbackIds.map((feedbackId) => getManagerFeedbackItemTag(feedbackId)),
      ],
    }),
    getOwnerFeedback: builder.query<OwnerFeedbackResponse, void>({
      query: () => FEEDBACK_ENDPOINTS.ownerList,
      providesTags: () => [ownerFeedbackTag],
    }),
  }),
  overrideExisting: false,
})

export const {
  useArchiveManagerFeedbackMutation,
  useBatchArchiveManagerFeedbackMutation,
  useBatchMarkManagerFeedbackReadMutation,
  useGetManagerFeedbackDetailQuery,
  useGetManagerFeedbackListQuery,
  useGetManagerFeedbackSummaryQuery,
  useGetOwnerFeedbackQuery,
  useMarkManagerFeedbackReadMutation,
  useUnarchiveManagerFeedbackMutation,
} = feedbackApi
