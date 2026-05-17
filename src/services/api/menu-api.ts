import type { FetchArgs } from '@reduxjs/toolkit/query'

import {
  MANAGER_MENU_ENDPOINTS,
  type CreateManagerCategoryBody,
  type CreateManagerExtraBody,
  type CreateManagerMenuItemBody,
  type DeleteManagerEntityReceipt,
  type ManagerCategoryItemsListItem,
  type ManagerCategoryItemsResponse,
  type ManagerExtraSummary,
  type ManagerExtrasListResponse,
  type ManagerMenuCategorySummary,
  type ManagerMenuItemDetail,
  type ManagerMenuItemExtra,
  type ManagerMenuResponse,
  type ManagerMenuSummary,
  type ManagerMenuWorkspaceResponse,
  type ReorderManagerCategoriesBody,
  type UpdateManagerCategoryBody,
  type UpdateManagerExtraBody,
  type UpdateManagerMenuItemAvailabilityBody,
  type UpdateManagerMenuItemAvailabilityResponse,
  type UpdateManagerMenuItemBody,
  type UpdateManagerMenuItemImageResponse,
} from '../../../contracts/rest/manager-menu.contract'
import {
  MANAGER_PROMOTION_ENDPOINTS,
  type AddManagerPromotionItemsBody,
  type AddManagerPromotionItemsResponse,
  type CreateManagerPromotionBody,
  type ManagerPromotionActivationResponse,
  type ManagerPromotionDetail,
  type ManagerPromotionListItem,
  type ManagerPromotionsListResponse,
  type ManagerPromotionStats,
  type ManagerPromotionTargetItem,
  type RemoveManagerPromotionItemResponse,
  type UpdateManagerPromotionBody,
  type UpdateManagerPromotionResponse,
} from '../../../contracts/rest/manager-promotion.contract'
import {
  MANAGER_TABLE_ENDPOINTS,
  type CreateManagerTableBody,
  type DeleteManagerTableReceipt,
  type ManagerTableCurrentOrder,
  type ManagerTableDetail,
  type ManagerTableQrDownloadPayload,
  type ManagerTableStats,
  type ManagerTableSummary,
  type ManagerTablesListResponse,
  type RegenerateManagerTableQrResponse,
  type UpdateManagerTableBody,
  type UpdateManagerTableStatusBody,
  type UpdateManagerTableStatusResponse,
} from '../../../contracts/rest/manager-table.contract'
import { buildMenuItemImageFormData } from '@/lib/upload'
import { type ApiError, baseApi } from '@/services/api/base-api'

type ManagerMenuCategoryWire = Partial<ManagerMenuCategorySummary> & { id?: string }
type ManagerMenuSummaryWire = Partial<ManagerMenuSummary>
type ManagerMenuResponseWire = Partial<ManagerMenuResponse> & {
  id?: string
  name?: string
  restaurantId?: string
  categories?: ReadonlyArray<ManagerMenuCategoryWire>
  summary?: ManagerMenuSummaryWire
  updatedAt?: string
}
type ManagerCategoryItemsListItemWire = Partial<ManagerCategoryItemsListItem> & {
  id?: string
  name?: string
}
type ManagerCategoryItemsWire = Partial<ManagerCategoryItemsResponse> & {
  categoryId?: string
  categoryName?: string
  items?: ReadonlyArray<ManagerCategoryItemsListItemWire>
}
type ManagerMenuItemExtraWire = Partial<ManagerMenuItemExtra> & { id?: string; name?: string }
type ManagerMenuItemDetailWire = Partial<ManagerMenuItemDetail> & {
  id?: string
  categoryId?: string
  categoryName?: string
  name?: string
  extras?: ReadonlyArray<ManagerMenuItemExtraWire>
}
type ManagerExtraSummaryWire = Partial<ManagerExtraSummary> & {
  id?: string
  name?: string
  linkedItemCount?: number
  linkedItemsCount?: number
}
type ManagerExtrasListWire = Partial<ManagerExtrasListResponse> & {
  extras?: ReadonlyArray<ManagerExtraSummaryWire>
}
type ManagerTableSummaryWire = Partial<ManagerTableSummary> & {
  id?: string
  number?: string
}
type ManagerTablesListSummaryWire = Partial<ManagerTablesListResponse['summary']>
type ManagerTablesListWire = Partial<ManagerTablesListResponse> & {
  tables?: ReadonlyArray<ManagerTableSummaryWire>
  summary?: ManagerTablesListSummaryWire
}
type ManagerTableCurrentOrderWire = Partial<ManagerTableCurrentOrder> & { id?: string }
type ManagerTableStatsWire = Partial<ManagerTableStats>
type ManagerTableDetailWire = Partial<ManagerTableDetail> & {
  id?: string
  number?: string
  currentOrder?: ManagerTableCurrentOrderWire | null
  stats?: ManagerTableStatsWire | null
}
type UpdateManagerTableStatusResponseWire = Partial<UpdateManagerTableStatusResponse> & {
  id?: string
  number?: string
}
type DeleteManagerTableReceiptWire = Partial<DeleteManagerTableReceipt> & {
  id?: string
  number?: string
}
type RegenerateManagerTableQrResponseWire = Partial<RegenerateManagerTableQrResponse> & {
  id?: string
  number?: string
}
type ManagerTableQrDownloadPayloadWire = {
  blob?: Blob
  contentDisposition?: string | null
  contentType?: string | null
}

type ManagerPromotionListItemWire = Partial<ManagerPromotionListItem> & {
  id?: string
  name?: string
}
type ManagerPromotionsListResponseWire = Partial<ManagerPromotionsListResponse> & {
  promotions?: ReadonlyArray<ManagerPromotionListItemWire>
  pagination?: Partial<ManagerPromotionsListResponse['pagination']>
  summary?: Partial<ManagerPromotionsListResponse['summary']>
}
type ManagerPromotionTargetItemWire = Partial<ManagerPromotionTargetItem> & {
  id?: string
  name?: string
  originalPrice?: number
}
type ManagerPromotionStatsWire = Partial<ManagerPromotionStats>
type ManagerPromotionDetailWire = Partial<ManagerPromotionDetail> & {
  id?: string
  name?: string
  items?: ReadonlyArray<ManagerPromotionTargetItemWire>
  stats?: ManagerPromotionStatsWire
}
type UpdateManagerPromotionResponseWire = Partial<UpdateManagerPromotionResponse> & {
  id?: string
  name?: string
}
type ManagerPromotionActivationResponseWire = Partial<ManagerPromotionActivationResponse> & {
  id?: string
  activatedAt?: string
  deactivatedAt?: string
}
type AddManagerPromotionItemsResponseWire = Partial<AddManagerPromotionItemsResponse> & {
  added?: ReadonlyArray<{
    id?: string
    name?: string
  }>
}
type RemoveManagerPromotionItemResponseWire = Partial<RemoveManagerPromotionItemResponse>

export type ManagerPromotionsWorkspaceResponse = ManagerPromotionsListResponse & {
  details: ReadonlyArray<ManagerPromotionDetail>
}

const managerMenuWorkspaceTag = { type: 'Menu' as const, id: 'MANAGER_WORKSPACE' }
const managerPromotionsWorkspaceTag = { type: 'Menu' as const, id: 'MANAGER_PROMOTIONS_WORKSPACE' }
const managerTablesWorkspaceTag = { type: 'Table' as const, id: 'MANAGER_TABLES_WORKSPACE' }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
const readString = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback)
const readNullableString = (value: unknown) => (typeof value === 'string' ? value : null)
const readNumber = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback
const readNullableNumber = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
const readBoolean = (value: unknown, fallback = false) =>
  typeof value === 'boolean' ? value : fallback

const normalizeManagerMenuCategory = (
  category: ManagerMenuCategoryWire,
): ManagerMenuCategorySummary => ({
  id: readString(category.id),
  name: readString(category.name, 'Untitled category'),
  sortOrder: readNumber(category.sortOrder, 0),
  itemCount: readNumber(category.itemCount, 0),
  availableCount: readNumber(category.availableCount, 0),
  createdAt: typeof category.createdAt === 'string' ? category.createdAt : undefined,
  updatedAt: readNullableString(category.updatedAt),
})

const normalizeManagerMenuSummary = (summary?: ManagerMenuSummaryWire): ManagerMenuSummary => ({
  totalItems: readNumber(summary?.totalItems, 0),
  availableItems: readNumber(summary?.availableItems, 0),
  unavailableItems: readNumber(summary?.unavailableItems, 0),
  totalExtras: readNumber(summary?.totalExtras, 0),
})

const normalizeManagerMenuResponse = (response: ManagerMenuResponseWire): ManagerMenuResponse => ({
  id: readString(response.id),
  name: readString(response.name, 'Menu'),
  restaurantId: readString(response.restaurantId),
  categories: Array.isArray(response.categories)
    ? response.categories.map(normalizeManagerMenuCategory)
    : [],
  summary: normalizeManagerMenuSummary(response.summary),
  updatedAt: readString(response.updatedAt),
})

const normalizeManagerCategoryItemListItem = (
  item: ManagerCategoryItemsListItemWire,
): ManagerCategoryItemsListItem => ({
  id: readString(item.id),
  name: readString(item.name, 'Untitled item'),
  description: readString(item.description),
  price: readNumber(item.price, 0),
  imageUrl: readNullableString(item.imageUrl),
  isAvailable: readBoolean(item.isAvailable, true),
  extrasCount: readNumber(item.extrasCount, 0),
  createdAt: readString(item.createdAt),
  updatedAt: readNullableString(item.updatedAt),
})

const normalizeManagerCategoryItems = (
  response: ManagerCategoryItemsWire,
): ManagerCategoryItemsResponse => ({
  categoryId: readString(response.categoryId),
  categoryName: readString(response.categoryName, 'Unknown category'),
  items: Array.isArray(response.items)
    ? response.items.map(normalizeManagerCategoryItemListItem)
    : [],
  total: readNumber(response.total, Array.isArray(response.items) ? response.items.length : 0),
})

const normalizeManagerMenuItemExtra = (extra: ManagerMenuItemExtraWire): ManagerMenuItemExtra => ({
  id: readString(extra.id),
  name: readString(extra.name, 'Unknown extra'),
  price: readNumber(extra.price, 0),
})

const normalizeManagerMenuItemDetail = (
  response: ManagerMenuItemDetailWire,
): ManagerMenuItemDetail => ({
  id: readString(response.id),
  categoryId: readString(response.categoryId),
  categoryName: readString(response.categoryName, 'Unknown category'),
  name: readString(response.name, 'Untitled item'),
  description: readString(response.description),
  price: readNumber(response.price, 0),
  imageUrl: readNullableString(response.imageUrl),
  isAvailable: readBoolean(response.isAvailable, true),
  extras: Array.isArray(response.extras) ? response.extras.map(normalizeManagerMenuItemExtra) : [],
  createdAt: readString(response.createdAt),
  updatedAt: readNullableString(response.updatedAt),
})

const normalizeManagerExtraSummary = (response: ManagerExtraSummaryWire): ManagerExtraSummary => ({
  id: readString(response.id),
  name: readString(response.name, 'Untitled extra'),
  price: readNumber(response.price, 0),
  linkedItemsCount: readNumber(response.linkedItemsCount ?? response.linkedItemCount, 0),
  createdAt: readString(response.createdAt),
  updatedAt: readNullableString(response.updatedAt),
})

const normalizeManagerExtrasList = (
  response: ManagerExtrasListWire,
): ManagerExtrasListResponse => ({
  extras: Array.isArray(response.extras) ? response.extras.map(normalizeManagerExtraSummary) : [],
  total: readNumber(response.total, Array.isArray(response.extras) ? response.extras.length : 0),
})

const normalizeManagerTableSummary = (response: ManagerTableSummaryWire): ManagerTableSummary => ({
  id: readString(response.id),
  number: readString(response.number, 'Untitled table'),
  capacity: readNumber(response.capacity, 0),
  location: readNullableString(response.location),
  isActive: readBoolean(response.isActive, true),
  qrCodeUrl: readNullableString(response.qrCodeUrl),
  currentOrderId: readNullableString(response.currentOrderId),
  createdAt: readString(response.createdAt),
})

const normalizeManagerTablesList = (response: ManagerTablesListWire): ManagerTablesListResponse => {
  const tables = Array.isArray(response.tables)
    ? response.tables.map(normalizeManagerTableSummary)
    : []
  const activeCount = tables.filter((table) => table.isActive).length
  const inactiveCount = tables.length - activeCount
  const occupiedCount = tables.filter((table) => Boolean(table.currentOrderId)).length

  return {
    tables,
    summary: {
      total: readNumber(response.summary?.total, tables.length),
      active: readNumber(response.summary?.active, activeCount),
      inactive: readNumber(response.summary?.inactive, inactiveCount),
      occupied: readNumber(response.summary?.occupied, occupiedCount),
    },
  }
}

const normalizeManagerTableCurrentOrder = (
  response: ManagerTableCurrentOrderWire | null | undefined,
): ManagerTableCurrentOrder | null => {
  if (!response) {
    return null
  }

  return {
    id: readString(response.id),
    customerName: readString(response.customerName),
    status: readString(response.status),
    totalPrice: readNumber(response.totalPrice, 0),
    createdAt: readString(response.createdAt),
  }
}

const normalizeManagerTableStats = (
  response: ManagerTableStatsWire | null | undefined,
): ManagerTableStats | null => {
  if (!response) {
    return null
  }

  return {
    ordersToday: readNumber(response.ordersToday, 0),
    ordersThisWeek: readNumber(response.ordersThisWeek, 0),
    revenueToday: readNumber(response.revenueToday, 0),
  }
}

const normalizeManagerTableDetail = (response: ManagerTableDetailWire): ManagerTableDetail => ({
  ...normalizeManagerTableSummary(response),
  currentOrder: normalizeManagerTableCurrentOrder(response.currentOrder),
  stats: normalizeManagerTableStats(response.stats),
  updatedAt: readNullableString(response.updatedAt),
})

const normalizeManagerTableStatusResponse = (
  response: UpdateManagerTableStatusResponseWire,
): UpdateManagerTableStatusResponse => ({
  id: readString(response.id),
  number: readString(response.number, 'Untitled table'),
  isActive: readBoolean(response.isActive, true),
  updatedAt: readString(response.updatedAt),
})

const normalizeDeleteManagerTableReceipt = (
  response: DeleteManagerTableReceiptWire,
): DeleteManagerTableReceipt => ({
  id: readString(response.id),
  number: readString(response.number, 'Untitled table'),
  deletedAt: readString(response.deletedAt),
})

const normalizeRegenerateManagerTableQrResponse = (
  response: RegenerateManagerTableQrResponseWire,
): RegenerateManagerTableQrResponse => ({
  id: readString(response.id),
  number: readString(response.number, 'Untitled table'),
  qrCodeUrl: readNullableString(response.qrCodeUrl),
  regeneratedAt: readString(response.regeneratedAt),
})

const normalizeManagerTableQrDownloadPayload = (
  response: ManagerTableQrDownloadPayloadWire,
): ManagerTableQrDownloadPayload => ({
  blob: response.blob instanceof Blob ? response.blob : new Blob(),
  contentDisposition:
    typeof response.contentDisposition === 'string' ? response.contentDisposition : null,
  contentType: typeof response.contentType === 'string' ? response.contentType : null,
})

const normalizeManagerPromotionListItem = (
  response: ManagerPromotionListItemWire,
): ManagerPromotionListItem => ({
  id: readString(response.id),
  name: readString(response.name, 'Untitled promotion'),
  description: readString(response.description),
  discountType: readString(
    response.discountType,
    'PERCENTAGE',
  ) as ManagerPromotionListItem['discountType'],
  discountValue: readNumber(response.discountValue, 0),
  startDate: readString(response.startDate),
  endDate: readString(response.endDate),
  isActive: readBoolean(response.isActive, false),
  promoCode: readNullableString(response.promoCode),
  applicationType: readString(
    response.applicationType,
    'AUTOMATIC',
  ) as ManagerPromotionListItem['applicationType'],
  scope: readString(response.scope, 'ORDER') as ManagerPromotionListItem['scope'],
  maxUses: readNullableNumber(response.maxUses),
  maxUsesPerCustomer: readNullableNumber(response.maxUsesPerCustomer),
  minOrderAmount: readNullableNumber(response.minOrderAmount),
  currentUses: readNumber(response.currentUses, 0),
  itemCount: readNumber(response.itemCount, 0),
  status: readString(
    response.status,
    response.isActive ? 'active' : 'inactive',
  ) as ManagerPromotionListItem['status'],
  createdAt: readString(response.createdAt),
})

const normalizeManagerPromotionsList = (
  response: ManagerPromotionsListResponseWire,
): ManagerPromotionsListResponse => {
  const promotions = Array.isArray(response.promotions)
    ? response.promotions.map(normalizeManagerPromotionListItem)
    : []

  return {
    promotions,
    pagination: {
      total: readNumber(response.pagination?.total, promotions.length),
      page: readNumber(response.pagination?.page, 1),
      limit: readNumber(response.pagination?.limit, promotions.length || 1),
      totalPages: readNumber(response.pagination?.totalPages, promotions.length > 0 ? 1 : 0),
      hasNext: readBoolean(response.pagination?.hasNext, false),
      hasPrevious: readBoolean(response.pagination?.hasPrevious, false),
    },
    summary: {
      activeCount: readNumber(
        response.summary?.activeCount,
        promotions.filter((promotion) => promotion.isActive).length,
      ),
      scheduledCount: readNumber(
        response.summary?.scheduledCount,
        promotions.filter((promotion) => promotion.status === 'scheduled').length,
      ),
      expiredCount: readNumber(
        response.summary?.expiredCount,
        promotions.filter((promotion) => promotion.status === 'expired').length,
      ),
      totalRedeemedThisMonth: readNumber(
        response.summary?.totalRedeemedThisMonth,
        promotions.reduce((total, promotion) => total + promotion.currentUses, 0),
      ),
    },
  }
}

const normalizeManagerPromotionTargetItem = (
  response: ManagerPromotionTargetItemWire,
): ManagerPromotionTargetItem => ({
  id: readString(response.id),
  name: readString(response.name, 'Unknown menu item'),
  price: readNumber(response.price ?? response.originalPrice, 0),
  promotionalPrice: readNullableNumber(response.promotionalPrice),
})

const normalizeManagerPromotionStats = (
  response?: ManagerPromotionStatsWire,
): ManagerPromotionStats => ({
  totalUses: readNumber(response?.totalUses, 0),
  totalDiscountGiven: readNumber(response?.totalDiscountGiven, 0),
  usesThisWeek: readNumber(response?.usesThisWeek, 0),
  usesThisMonth: readNumber(response?.usesThisMonth, 0),
})

const normalizeManagerPromotionDetail = (
  response: ManagerPromotionDetailWire,
): ManagerPromotionDetail => ({
  id: readString(response.id),
  name: readString(response.name, 'Untitled promotion'),
  description: readString(response.description),
  discountType: readString(
    response.discountType,
    'PERCENTAGE',
  ) as ManagerPromotionDetail['discountType'],
  discountValue: readNumber(response.discountValue, 0),
  startDate: readString(response.startDate),
  endDate: readString(response.endDate),
  isActive: readBoolean(response.isActive, false),
  promoCode: readNullableString(response.promoCode),
  applicationType: readString(
    response.applicationType,
    'AUTOMATIC',
  ) as ManagerPromotionDetail['applicationType'],
  scope: readString(response.scope, 'ORDER') as ManagerPromotionDetail['scope'],
  maxUses: readNullableNumber(response.maxUses),
  maxUsesPerCustomer: readNullableNumber(response.maxUsesPerCustomer),
  minOrderAmount: readNullableNumber(response.minOrderAmount),
  currentUses: readNumber(response.currentUses, 0),
  items: Array.isArray(response.items)
    ? response.items.map(normalizeManagerPromotionTargetItem)
    : [],
  stats: normalizeManagerPromotionStats(response.stats),
  createdAt: readString(response.createdAt),
  updatedAt: readNullableString(response.updatedAt),
})

const normalizeUpdateManagerPromotionResponse = (
  response: UpdateManagerPromotionResponseWire,
): UpdateManagerPromotionResponse => ({
  id: readString(response.id),
  name: readString(response.name, 'Untitled promotion'),
  description: readString(response.description),
  discountValue: readNumber(response.discountValue, 0),
  endDate: readString(response.endDate),
  updatedAt: readString(response.updatedAt),
})

const normalizeManagerPromotionActivationResponse = (
  response: ManagerPromotionActivationResponseWire,
): ManagerPromotionActivationResponse => ({
  id: readString(response.id),
  isActive: readBoolean(response.isActive, false),
  changedAt: readString(response.activatedAt ?? response.deactivatedAt ?? response.changedAt),
})

const normalizeAddManagerPromotionItemsResponse = (
  response: AddManagerPromotionItemsResponseWire,
): AddManagerPromotionItemsResponse => ({
  added: Array.isArray(response.added)
    ? response.added.map((item) => ({
        id: readString(item.id),
        name: readString(item.name, 'Unknown menu item'),
      }))
    : [],
  promotionId: readString(response.promotionId),
  totalItems: readNumber(response.totalItems, 0),
})

const normalizeRemoveManagerPromotionItemResponse = (
  response: RemoveManagerPromotionItemResponseWire,
): RemoveManagerPromotionItemResponse => ({
  promotionId: readString(response.promotionId),
  itemId: readString(response.itemId),
  removedAt: readString(response.removedAt),
})

const normalizeDeleteReceipt = (response: unknown): DeleteManagerEntityReceipt => {
  const record = isRecord(response) ? response : {}
  return {
    id: readString(record.id),
    name: readString(record.name),
    deletedAt: readString(record.deletedAt),
  }
}

const normalizeAvailabilityResponse = (
  response: unknown,
): UpdateManagerMenuItemAvailabilityResponse => {
  const record = isRecord(response) ? response : {}
  return {
    id: readString(record.id),
    name: readString(record.name),
    isAvailable: readBoolean(record.isAvailable, true),
    updatedAt: readString(record.updatedAt),
  }
}

const normalizeImageResponse = (response: unknown): UpdateManagerMenuItemImageResponse => {
  const record = isRecord(response) ? response : {}
  return {
    id: readString(record.id),
    name: readString(record.name),
    imageUrl: readNullableString(record.imageUrl),
    updatedAt: readString(record.updatedAt),
  }
}

type QueryResult<TData> = { data: TData } | { error: ApiError }
const hasQueryError = <TData>(result: QueryResult<TData>): result is { error: ApiError } =>
  'error' in result
const hasQueryData = <TData>(result: QueryResult<TData>): result is { data: TData } =>
  'data' in result

const runQuery = async <TWire, TData>(
  request: string | FetchArgs,
  baseQuery: (arg: string | FetchArgs) => unknown,
  normalize: (response: TWire) => TData,
): Promise<QueryResult<TData>> => {
  const result = (await baseQuery(request)) as { data?: unknown; error?: ApiError }
  if (result.error) {
    return { error: result.error }
  }
  return { data: normalize(result.data as TWire) }
}

export const menuApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    managerMenuWorkspace: builder.query<ManagerMenuWorkspaceResponse, void>({
      async queryFn(_arg, _api, _extraOptions, baseQuery) {
        const managerMenuResult = await runQuery<ManagerMenuResponseWire, ManagerMenuResponse>(
          MANAGER_MENU_ENDPOINTS.workspace,
          baseQuery,
          normalizeManagerMenuResponse,
        )
        if (hasQueryError(managerMenuResult)) {
          return { error: managerMenuResult.error }
        }

        const categoryItemsRequests = managerMenuResult.data.categories.map((category) =>
          runQuery<ManagerCategoryItemsWire, ManagerCategoryItemsResponse>(
            MANAGER_MENU_ENDPOINTS.categoryItems(category.id),
            baseQuery,
            normalizeManagerCategoryItems,
          ),
        )

        const [extrasResult, categoryItemsResults] = await Promise.all([
          runQuery<ManagerExtrasListWire, ManagerExtrasListResponse>(
            MANAGER_MENU_ENDPOINTS.extras,
            baseQuery,
            normalizeManagerExtrasList,
          ),
          Promise.all(categoryItemsRequests),
        ])

        if (hasQueryError(extrasResult)) {
          return { error: extrasResult.error }
        }

        const categoryItemsError = categoryItemsResults.find(hasQueryError)
        if (categoryItemsError) {
          return { error: categoryItemsError.error }
        }

        const itemSummaries = categoryItemsResults
          .filter(hasQueryData)
          .flatMap((result) => result.data.items)
        const itemDetailResults = await Promise.all(
          itemSummaries.map((item) =>
            runQuery<ManagerMenuItemDetailWire, ManagerMenuItemDetail>(
              MANAGER_MENU_ENDPOINTS.itemById(item.id),
              baseQuery,
              normalizeManagerMenuItemDetail,
            ),
          ),
        )

        const itemDetailError = itemDetailResults.find(hasQueryError)
        if (itemDetailError) {
          return { error: itemDetailError.error }
        }

        return {
          data: {
            ...managerMenuResult.data,
            items: itemDetailResults.filter(hasQueryData).map((result) => result.data),
            extras: extrasResult.data.extras,
          },
        }
      },
      providesTags: (result) => [
        managerMenuWorkspaceTag,
        ...(result?.categories.map((category) => ({
          type: 'Menu' as const,
          id: `CATEGORY:${category.id}`,
        })) ?? []),
        ...(result?.items.map((item) => ({ type: 'Menu' as const, id: `ITEM:${item.id}` })) ?? []),
        ...(result?.extras.map((extra) => ({ type: 'Menu' as const, id: `EXTRA:${extra.id}` })) ??
          []),
      ],
    }),
    createManagerCategory: builder.mutation<ManagerMenuCategorySummary, CreateManagerCategoryBody>({
      query: (body) => ({ body, method: 'POST', url: MANAGER_MENU_ENDPOINTS.categories }),
      transformResponse: (response: ManagerMenuCategoryWire) =>
        normalizeManagerMenuCategory(response),
      invalidatesTags: ['Menu'],
    }),
    updateManagerCategory: builder.mutation<
      ManagerMenuCategorySummary,
      { categoryId: string; body: UpdateManagerCategoryBody }
    >({
      query: ({ body, categoryId }) => ({
        body,
        method: 'PUT',
        url: MANAGER_MENU_ENDPOINTS.categoryById(categoryId),
      }),
      transformResponse: (response: ManagerMenuCategoryWire) =>
        normalizeManagerMenuCategory(response),
      invalidatesTags: ['Menu'],
    }),
    deleteManagerCategory: builder.mutation<void, { categoryId: string }>({
      query: ({ categoryId }) => ({
        method: 'DELETE',
        url: MANAGER_MENU_ENDPOINTS.categoryById(categoryId),
      }),
      invalidatesTags: ['Menu'],
    }),
    reorderManagerCategories: builder.mutation<
      { categories: ReadonlyArray<ManagerMenuCategorySummary>; updatedAt: string },
      ReorderManagerCategoriesBody
    >({
      query: (body) => ({ body, method: 'PATCH', url: MANAGER_MENU_ENDPOINTS.reorderCategories }),
      transformResponse: (response: {
        categories?: ReadonlyArray<ManagerMenuCategoryWire>
        updatedAt?: string
      }) => ({
        categories: Array.isArray(response.categories)
          ? response.categories.map(normalizeManagerMenuCategory)
          : [],
        updatedAt: readString(response.updatedAt),
      }),
      invalidatesTags: ['Menu'],
    }),
    createManagerMenuItem: builder.mutation<ManagerMenuItemDetail, CreateManagerMenuItemBody>({
      query: (body) => ({ body, method: 'POST', url: MANAGER_MENU_ENDPOINTS.items }),
      transformResponse: (response: ManagerMenuItemDetailWire) =>
        normalizeManagerMenuItemDetail(response),
      invalidatesTags: ['Menu'],
    }),
    updateManagerMenuItem: builder.mutation<
      ManagerMenuItemDetail,
      { itemId: string; body: UpdateManagerMenuItemBody }
    >({
      query: ({ body, itemId }) => ({
        body,
        method: 'PUT',
        url: MANAGER_MENU_ENDPOINTS.itemById(itemId),
      }),
      transformResponse: (response: ManagerMenuItemDetailWire) =>
        normalizeManagerMenuItemDetail(response),
      invalidatesTags: ['Menu'],
    }),
    deleteManagerMenuItem: builder.mutation<DeleteManagerEntityReceipt, { itemId: string }>({
      query: ({ itemId }) => ({ method: 'DELETE', url: MANAGER_MENU_ENDPOINTS.itemById(itemId) }),
      transformResponse: normalizeDeleteReceipt,
      invalidatesTags: ['Menu'],
    }),
    updateManagerMenuItemAvailability: builder.mutation<
      UpdateManagerMenuItemAvailabilityResponse,
      { itemId: string; body: UpdateManagerMenuItemAvailabilityBody }
    >({
      query: ({ body, itemId }) => ({
        body,
        method: 'PATCH',
        url: MANAGER_MENU_ENDPOINTS.itemAvailability(itemId),
      }),
      transformResponse: normalizeAvailabilityResponse,
      invalidatesTags: ['Menu'],
    }),
    uploadManagerMenuItemImage: builder.mutation<
      UpdateManagerMenuItemImageResponse,
      { itemId: string; file: File }
    >({
      query: ({ file, itemId }) => ({
        body: buildMenuItemImageFormData(file),
        method: 'POST',
        url: MANAGER_MENU_ENDPOINTS.itemImage(itemId),
      }),
      transformResponse: normalizeImageResponse,
      invalidatesTags: ['Menu'],
    }),
    deleteManagerMenuItemImage: builder.mutation<
      UpdateManagerMenuItemImageResponse,
      { itemId: string }
    >({
      query: ({ itemId }) => ({ method: 'DELETE', url: MANAGER_MENU_ENDPOINTS.itemImage(itemId) }),
      transformResponse: normalizeImageResponse,
      invalidatesTags: ['Menu'],
    }),
    createManagerExtra: builder.mutation<ManagerExtraSummary, CreateManagerExtraBody>({
      query: (body) => ({ body, method: 'POST', url: MANAGER_MENU_ENDPOINTS.extras }),
      transformResponse: (response: ManagerExtraSummaryWire) =>
        normalizeManagerExtraSummary(response),
      invalidatesTags: ['Menu'],
    }),
    updateManagerExtra: builder.mutation<
      ManagerExtraSummary,
      { extraId: string; body: UpdateManagerExtraBody }
    >({
      query: ({ body, extraId }) => ({
        body,
        method: 'PUT',
        url: MANAGER_MENU_ENDPOINTS.extraById(extraId),
      }),
      transformResponse: (response: ManagerExtraSummaryWire) =>
        normalizeManagerExtraSummary(response),
      invalidatesTags: ['Menu'],
    }),
    deleteManagerExtra: builder.mutation<DeleteManagerEntityReceipt, { extraId: string }>({
      query: ({ extraId }) => ({
        method: 'DELETE',
        url: MANAGER_MENU_ENDPOINTS.extraById(extraId),
      }),
      transformResponse: normalizeDeleteReceipt,
      invalidatesTags: ['Menu'],
    }),
    managerPromotionsWorkspace: builder.query<ManagerPromotionsWorkspaceResponse, void>({
      async queryFn(_arg, _api, _extraOptions, baseQuery) {
        const listResult = await runQuery<
          ManagerPromotionsListResponseWire,
          ManagerPromotionsListResponse
        >(
          {
            params: { limit: 50, page: 1, sortBy: 'createdAt', sortOrder: 'desc' },
            url: MANAGER_PROMOTION_ENDPOINTS.promotions,
          },
          baseQuery,
          normalizeManagerPromotionsList,
        )
        if (hasQueryError(listResult)) {
          return { error: listResult.error }
        }

        const detailResults = await Promise.all(
          listResult.data.promotions.map((promotion) =>
            runQuery<ManagerPromotionDetailWire, ManagerPromotionDetail>(
              MANAGER_PROMOTION_ENDPOINTS.promotionById(promotion.id),
              baseQuery,
              normalizeManagerPromotionDetail,
            ),
          ),
        )
        const detailError = detailResults.find(hasQueryError)
        if (detailError) {
          return { error: detailError.error }
        }

        return {
          data: {
            ...listResult.data,
            details: detailResults.filter(hasQueryData).map((result) => result.data),
          },
        }
      },
      providesTags: (result) => [
        managerPromotionsWorkspaceTag,
        ...(result?.promotions.map((promotion) => ({
          type: 'Menu' as const,
          id: `PROMOTION:${promotion.id}`,
        })) ?? []),
      ],
    }),
    createManagerPromotion: builder.mutation<ManagerPromotionDetail, CreateManagerPromotionBody>({
      query: (body) => ({ body, method: 'POST', url: MANAGER_PROMOTION_ENDPOINTS.promotions }),
      transformResponse: (response: ManagerPromotionDetailWire) =>
        normalizeManagerPromotionDetail(response),
      invalidatesTags: [managerPromotionsWorkspaceTag],
    }),
    updateManagerPromotion: builder.mutation<
      UpdateManagerPromotionResponse,
      { promotionId: string; body: UpdateManagerPromotionBody }
    >({
      query: ({ body, promotionId }) => ({
        body,
        method: 'PUT',
        url: MANAGER_PROMOTION_ENDPOINTS.promotionById(promotionId),
      }),
      transformResponse: (response: UpdateManagerPromotionResponseWire) =>
        normalizeUpdateManagerPromotionResponse(response),
      invalidatesTags: (_result, _error, { promotionId }) => [
        managerPromotionsWorkspaceTag,
        { type: 'Menu' as const, id: `PROMOTION:${promotionId}` },
      ],
    }),
    deleteManagerPromotion: builder.mutation<DeleteManagerEntityReceipt, { promotionId: string }>({
      query: ({ promotionId }) => ({
        method: 'DELETE',
        url: MANAGER_PROMOTION_ENDPOINTS.promotionById(promotionId),
      }),
      transformResponse: normalizeDeleteReceipt,
      invalidatesTags: (_result, _error, { promotionId }) => [
        managerPromotionsWorkspaceTag,
        { type: 'Menu' as const, id: `PROMOTION:${promotionId}` },
      ],
    }),
    activateManagerPromotion: builder.mutation<
      ManagerPromotionActivationResponse,
      { promotionId: string }
    >({
      query: ({ promotionId }) => ({
        method: 'POST',
        url: MANAGER_PROMOTION_ENDPOINTS.activatePromotion(promotionId),
      }),
      transformResponse: (response: ManagerPromotionActivationResponseWire) =>
        normalizeManagerPromotionActivationResponse(response),
      invalidatesTags: (_result, _error, { promotionId }) => [
        managerPromotionsWorkspaceTag,
        { type: 'Menu' as const, id: `PROMOTION:${promotionId}` },
      ],
    }),
    deactivateManagerPromotion: builder.mutation<
      ManagerPromotionActivationResponse,
      { promotionId: string }
    >({
      query: ({ promotionId }) => ({
        method: 'POST',
        url: MANAGER_PROMOTION_ENDPOINTS.deactivatePromotion(promotionId),
      }),
      transformResponse: (response: ManagerPromotionActivationResponseWire) =>
        normalizeManagerPromotionActivationResponse(response),
      invalidatesTags: (_result, _error, { promotionId }) => [
        managerPromotionsWorkspaceTag,
        { type: 'Menu' as const, id: `PROMOTION:${promotionId}` },
      ],
    }),
    addManagerPromotionItems: builder.mutation<
      AddManagerPromotionItemsResponse,
      { promotionId: string; body: AddManagerPromotionItemsBody }
    >({
      query: ({ body, promotionId }) => ({
        body,
        method: 'POST',
        url: MANAGER_PROMOTION_ENDPOINTS.promotionItems(promotionId),
      }),
      transformResponse: (response: AddManagerPromotionItemsResponseWire) =>
        normalizeAddManagerPromotionItemsResponse(response),
      invalidatesTags: (_result, _error, { promotionId }) => [
        managerPromotionsWorkspaceTag,
        { type: 'Menu' as const, id: `PROMOTION:${promotionId}` },
      ],
    }),
    removeManagerPromotionItem: builder.mutation<
      RemoveManagerPromotionItemResponse,
      { promotionId: string; itemId: string }
    >({
      query: ({ itemId, promotionId }) => ({
        method: 'DELETE',
        url: MANAGER_PROMOTION_ENDPOINTS.promotionItemById(promotionId, itemId),
      }),
      transformResponse: (response: RemoveManagerPromotionItemResponseWire) =>
        normalizeRemoveManagerPromotionItemResponse(response),
      invalidatesTags: (_result, _error, { promotionId }) => [
        managerPromotionsWorkspaceTag,
        { type: 'Menu' as const, id: `PROMOTION:${promotionId}` },
      ],
    }),
    managerTablesWorkspace: builder.query<ManagerTablesListResponse, void>({
      query: () => MANAGER_TABLE_ENDPOINTS.tables,
      transformResponse: (response: ManagerTablesListWire) => normalizeManagerTablesList(response),
      providesTags: (result) => [
        managerTablesWorkspaceTag,
        ...(result?.tables.map((table) => ({ type: 'Table' as const, id: table.id })) ?? []),
      ],
    }),
    createManagerTable: builder.mutation<ManagerTableSummary, CreateManagerTableBody>({
      query: (body) => ({ body, method: 'POST', url: MANAGER_TABLE_ENDPOINTS.tables }),
      transformResponse: (response: ManagerTableSummaryWire) =>
        normalizeManagerTableSummary(response),
      invalidatesTags: [managerTablesWorkspaceTag],
    }),
    updateManagerTable: builder.mutation<
      ManagerTableSummary,
      { tableId: string; body: UpdateManagerTableBody }
    >({
      query: ({ body, tableId }) => ({
        body,
        method: 'PUT',
        url: MANAGER_TABLE_ENDPOINTS.tableById(tableId),
      }),
      transformResponse: (response: ManagerTableSummaryWire) =>
        normalizeManagerTableSummary(response),
      invalidatesTags: (_result, _error, { tableId }) => [
        managerTablesWorkspaceTag,
        { type: 'Table' as const, id: tableId },
      ],
    }),
    deleteManagerTable: builder.mutation<DeleteManagerTableReceipt, { tableId: string }>({
      query: ({ tableId }) => ({
        method: 'DELETE',
        url: MANAGER_TABLE_ENDPOINTS.tableById(tableId),
      }),
      transformResponse: (response: DeleteManagerTableReceiptWire) =>
        normalizeDeleteManagerTableReceipt(response),
      invalidatesTags: (_result, _error, { tableId }) => [
        managerTablesWorkspaceTag,
        { type: 'Table' as const, id: tableId },
      ],
    }),
    updateManagerTableStatus: builder.mutation<
      UpdateManagerTableStatusResponse,
      { tableId: string; body: UpdateManagerTableStatusBody }
    >({
      query: ({ body, tableId }) => ({
        body,
        method: 'PATCH',
        url: MANAGER_TABLE_ENDPOINTS.tableStatus(tableId),
      }),
      transformResponse: (response: UpdateManagerTableStatusResponseWire) =>
        normalizeManagerTableStatusResponse(response),
      invalidatesTags: (_result, _error, { tableId }) => [
        managerTablesWorkspaceTag,
        { type: 'Table' as const, id: tableId },
      ],
    }),
    regenerateManagerTableQr: builder.mutation<
      RegenerateManagerTableQrResponse,
      { tableId: string }
    >({
      query: ({ tableId }) => ({
        method: 'POST',
        url: MANAGER_TABLE_ENDPOINTS.regenerateQr(tableId),
      }),
      transformResponse: (response: RegenerateManagerTableQrResponseWire) =>
        normalizeRegenerateManagerTableQrResponse(response),
      invalidatesTags: (_result, _error, { tableId }) => [
        managerTablesWorkspaceTag,
        { type: 'Table' as const, id: tableId },
      ],
    }),
    downloadManagerTableQr: builder.mutation<
      ManagerTableQrDownloadPayload,
      { tableId: string; format: string; size: string }
    >({
      query: ({ format, size, tableId }) => ({
        url: MANAGER_TABLE_ENDPOINTS.qrCode(tableId),
        params: { format, size },
        responseHandler: async (response) => ({
          blob: await response.blob(),
          contentDisposition: response.headers.get('content-disposition'),
          contentType: response.headers.get('content-type'),
        }),
      }),
      transformResponse: (response: ManagerTableQrDownloadPayloadWire) =>
        normalizeManagerTableQrDownloadPayload(response),
    }),
  }),
  overrideExisting: false,
})

export const {
  useActivateManagerPromotionMutation,
  useAddManagerPromotionItemsMutation,
  useCreateManagerTableMutation,
  useCreateManagerCategoryMutation,
  useCreateManagerExtraMutation,
  useCreateManagerMenuItemMutation,
  useCreateManagerPromotionMutation,
  useDeactivateManagerPromotionMutation,
  useDeleteManagerTableMutation,
  useDeleteManagerCategoryMutation,
  useDeleteManagerExtraMutation,
  useDeleteManagerMenuItemImageMutation,
  useDeleteManagerMenuItemMutation,
  useDeleteManagerPromotionMutation,
  useDownloadManagerTableQrMutation,
  useManagerMenuWorkspaceQuery,
  useManagerPromotionsWorkspaceQuery,
  useManagerTablesWorkspaceQuery,
  useRemoveManagerPromotionItemMutation,
  useReorderManagerCategoriesMutation,
  useRegenerateManagerTableQrMutation,
  useUpdateManagerTableMutation,
  useUpdateManagerTableStatusMutation,
  useUpdateManagerCategoryMutation,
  useUpdateManagerExtraMutation,
  useUpdateManagerMenuItemAvailabilityMutation,
  useUpdateManagerMenuItemMutation,
  useUpdateManagerPromotionMutation,
  useUploadManagerMenuItemImageMutation,
} = menuApi
