import { baseApi } from '@/services/api/base-api'
import {
  OWNER_ENDPOINTS,
  type OwnerBillingCycle,
  type OwnerCancelOrganizationTransferResponse,
  type OwnerCancelInvitationResponse,
  type OwnerCreateOrganizationTransferBody,
  type OwnerCreateRestaurantManagerBody,
  type OwnerCreateRestaurantManagerReceipt,
  type OwnerDeleteRestaurantManagerResponse,
  type OwnerDeleteRestaurantResponse,
  type OwnerInvitationListQuery,
  type OwnerInvitationListResponse,
  type OwnerInvitationRole,
  type OwnerInvitationStatus,
  type OwnerManagerInvitation,
  type OwnerManagerStatus,
  type OwnerOrganization,
  type OwnerOrganizationTransferInitiatedBy,
  type OwnerOrganizationTransferReceipt,
  type OwnerOrganizationTransferResponse,
  type OwnerOrganizationTransferState,
  type OwnerOrganizationTransferStatus,
  type OwnerOrganizationTransferTargetUser,
  type OwnerOrganizationUpdateBody,
  type OwnerOrganizationUpdateResponse,
  type OwnerPaymentMethodType,
  type OwnerPaymentStatus,
  type OwnerRestaurantDetail,
  type OwnerRestaurantEditableFields,
  type OwnerRestaurantListQuery,
  type OwnerRestaurantListResponse,
  type OwnerRestaurantManager,
  type OwnerRestaurantManagerSummary,
  type OwnerRestaurantManagersQuery,
  type OwnerRestaurantManagersResponse,
  type OwnerRestaurantPagination,
  type OwnerRestaurantPartialSaveWarning,
  type OwnerRestaurantStats,
  type OwnerRestaurantSubscriptionResponse,
  type OwnerRestaurantSummary,
  type OwnerRestaurantUpdateResponse,
  type OwnerSubscriptionDetail,
  type OwnerSubscriptionPaymentHistoryItem,
  type OwnerSubscriptionPlan,
  type OwnerSubscriptionPortfolioPaymentSummary,
  type OwnerSubscriptionPortfolioResponse,
  type OwnerSubscriptionPortfolioRestaurant,
  type OwnerSubscriptionPortfolioRestaurantSubscription,
  type OwnerSubscriptionStatus,
  type OwnerUpdateRestaurantManagerBody,
  type OwnerUpdateRestaurantManagerResponse,
  type OwnerVisibleOrganizationTransferStatus,
} from '../../../contracts/rest/owner.contract'

const DEFAULT_LIST_LIMIT = 20

type OwnerRestaurantListWireItem = Partial<OwnerRestaurantSummary> & {
  id: string
  name: string
  isActive: boolean
  createdAt: string
}

type OwnerRestaurantListWireResponse =
  | OwnerRestaurantListResponse
  | {
      restaurants: ReadonlyArray<OwnerRestaurantListWireItem>
      total: number
    }

type OwnerRestaurantDetailWireResponse = Partial<OwnerRestaurantDetail> & {
  id: string
  organizationId: string
  name: string
  isActive: boolean
  updatedAt: string
  createdAt?: string
}

type OwnerCancelInvitationWireResponse = Partial<OwnerCancelInvitationResponse> & {
  invitationId?: string
  id?: string
  status?: OwnerInvitationStatus
  cancelledAt?: string
}

type OwnerRestaurantUpdateDetailedWireResponse = OwnerRestaurantDetailWireResponse & {
  warnings?: ReadonlyArray<Partial<OwnerRestaurantPartialSaveWarning>>
}

type OwnerRestaurantUpdateMinimalWireResponse = {
  id: string
  organizationId: string
  name: string
  isActive: boolean
  updatedAt: string
}

type OwnerRestaurantUpdateWireResponse =
  | OwnerRestaurantUpdateDetailedWireResponse
  | OwnerRestaurantUpdateMinimalWireResponse

type OwnerManagerWireItem = Partial<OwnerRestaurantManager> & {
  id?: string
  roleId?: string | null
  userId?: string | null
  name?: string
  email?: string
  status?: OwnerManagerStatus | 'PENDING'
  restaurantId?: string
  contextId?: string
  isActive?: boolean
  createdAt?: string
  updatedAt?: string
  lastLoginAt?: string | null
}

type OwnerManagerListWireResponse = {
  managers?: ReadonlyArray<OwnerManagerWireItem>
  items?: ReadonlyArray<OwnerManagerWireItem>
  pagination?: OwnerRestaurantPagination
  total?: number
  page?: number
  limit?: number
}

type OwnerManagerCreateReceiptWireResponse = Partial<OwnerCreateRestaurantManagerReceipt> & {
  id: string
  email: string
  name: string
  createdAt: string
  updatedAt: string
}

type OwnerManagerUpdateWireResponse = Partial<OwnerUpdateRestaurantManagerResponse> & {
  id: string
  email: string
  name: string
  createdAt: string
  updatedAt: string
}

type OwnerManagerDeleteWireResponse = OwnerDeleteRestaurantManagerResponse | null

type OwnerDeleteRestaurantWireResponse = Partial<OwnerDeleteRestaurantResponse> & {
  id: string
  name: string
  isActive: boolean
  message?: string
}

type OwnerInvitationWireItem = Partial<OwnerManagerInvitation> & {
  invitationId?: string
  id?: string
  email?: string
  name?: string
  role?: OwnerInvitationRole
  contextId?: string
  status?: OwnerInvitationStatus
  expiresAt?: string
  createdAt?: string
}

type OwnerInvitationListWireResponse = {
  invitations: ReadonlyArray<OwnerInvitationWireItem>
  pagination?: OwnerRestaurantPagination
  total?: number
  page?: number
  limit?: number
}

type OwnerSubscriptionPortfolioWireItem = {
  restaurantId?: string
  restaurantName?: string
  subscription?: Partial<OwnerSubscriptionPortfolioRestaurantSubscription>
  latestPayment?: Partial<OwnerSubscriptionPortfolioPaymentSummary> | null
}

type OwnerSubscriptionPortfolioWireResponse = {
  organizationId?: string
  organizationName?: string
  restaurants?: ReadonlyArray<OwnerSubscriptionPortfolioWireItem>
}

type OwnerSubscriptionPlanWireResponse = Partial<OwnerSubscriptionPlan>

type OwnerSubscriptionDetailWireResponse = Partial<OwnerSubscriptionDetail> & {
  id?: string
  restaurantId?: string
  plan?: OwnerSubscriptionPlanWireResponse
}

type OwnerSubscriptionPaymentHistoryWireItem = Partial<OwnerSubscriptionPaymentHistoryItem> & {
  id?: string
  restaurantId?: string
}

type OwnerRestaurantSubscriptionWireResponse = {
  restaurant?: {
    id?: string
    name?: string
  }
  subscription?: OwnerSubscriptionDetailWireResponse
  paymentHistory?: ReadonlyArray<OwnerSubscriptionPaymentHistoryWireItem>
}

type OwnerOrganizationTransferTargetUserWireResponse = Partial<OwnerOrganizationTransferTargetUser>

type OwnerOrganizationTransferReceiptWireResponse = Partial<OwnerOrganizationTransferReceipt> & {
  transferId?: string
  status?: OwnerOrganizationTransferStatus
  organizationId?: string
  organizationName?: string
  targetUser?: OwnerOrganizationTransferTargetUserWireResponse | null
  initiatedBy?: Partial<OwnerOrganizationTransferInitiatedBy>
  expiresAt?: string
  createdAt?: string
}

type OwnerOrganizationTransferStateWireResponse = Partial<OwnerOrganizationTransferState> & {
  transferId?: string
  status?: OwnerOrganizationTransferStatus | OwnerVisibleOrganizationTransferStatus
  targetEmail?: string
  targetUser?: OwnerOrganizationTransferTargetUserWireResponse | null
  expiresAt?: string
  createdAt?: string
  cancelledAt?: string | null
  expiredAt?: string | null
}

type OwnerOrganizationTransferReadWireResponse = {
  transfer?: OwnerOrganizationTransferStateWireResponse | null
}

type OwnerCancelOrganizationTransferWireResponse =
  Partial<OwnerCancelOrganizationTransferResponse> & {
    transferId?: string
    status?: OwnerOrganizationTransferStatus | OwnerVisibleOrganizationTransferStatus
    cancelledAt?: string
  }

const currentOrganizationTag = {
  type: 'OwnerOrganization' as const,
  id: 'CURRENT',
}

const currentOrganizationTransferTag = {
  type: 'OwnerOrganization' as const,
  id: 'TRANSFER',
}

const ownerInvitationRoles = [
  'CUSTOMER',
  'WAITER',
  'CHEF',
  'CASHIER',
  'MANAGER',
  'OWNER',
] as const satisfies ReadonlyArray<OwnerInvitationRole>

const ownerInvitationStatuses = [
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'CANCELLED',
  'EXPIRED',
] as const satisfies ReadonlyArray<OwnerInvitationStatus>

const ownerManagerStatuses = [
  'ACTIVE',
  'INACTIVE',
] as const satisfies ReadonlyArray<OwnerManagerStatus>

const ownerSubscriptionStatuses = [
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELLED',
] as const satisfies ReadonlyArray<OwnerSubscriptionStatus>

const ownerOrganizationTransferStatuses = [
  'PENDING',
  'COMPLETED',
  'DECLINED',
  'CANCELLED',
  'EXPIRED',
] as const satisfies ReadonlyArray<OwnerOrganizationTransferStatus>

const ownerVisibleOrganizationTransferStatuses = [
  'PENDING',
  'CANCELLED',
  'EXPIRED',
] as const satisfies ReadonlyArray<OwnerVisibleOrganizationTransferStatus>

const ownerPaymentStatuses = [
  'PENDING',
  'SUCCEEDED',
  'FAILED',
  'REFUNDED',
] as const satisfies ReadonlyArray<OwnerPaymentStatus>

const ownerBillingCycles = ['MONTHLY', 'YEARLY'] as const satisfies ReadonlyArray<OwnerBillingCycle>

const ownerPaymentMethodTypes = ['CARD'] as const satisfies ReadonlyArray<OwnerPaymentMethodType>

const serializeRestaurantListQuery = (query?: OwnerRestaurantListQuery) => {
  if (!query) {
    return 'default'
  }

  const entries = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .sort(([left], [right]) => left.localeCompare(right))

  if (entries.length === 0) {
    return 'default'
  }

  return entries.map(([key, value]) => `${key}=${String(value)}`).join('&')
}

const getRestaurantListTag = (query?: OwnerRestaurantListQuery) => ({
  type: 'OwnerRestaurant' as const,
  id: `LIST:${serializeRestaurantListQuery(query)}`,
})

const normalizeOwnerDeleteRestaurantResponse = (
  response: OwnerDeleteRestaurantWireResponse,
): OwnerDeleteRestaurantResponse => ({
  id: response.id,
  name: response.name,
  isActive: false,
  message:
    typeof response.message === 'string' && response.message.length > 0
      ? response.message
      : 'Restaurant has been deactivated',
})

const getManagerListTag = (restaurantId: string) => ({
  type: 'OwnerManager' as const,
  id: `LIST:${restaurantId}`,
})

const serializeInvitationListQuery = (query?: OwnerInvitationListQuery) => {
  if (!query) {
    return 'default'
  }

  const entries = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .sort(([left], [right]) => left.localeCompare(right))

  if (entries.length === 0) {
    return 'default'
  }

  return entries.map(([key, value]) => `${key}=${String(value)}`).join('&')
}

const getInvitationListTag = (query?: OwnerInvitationListQuery) => ({
  type: 'OwnerInvitation' as const,
  id: `LIST:${serializeInvitationListQuery(query)}`,
})

const emptyRestaurantStats: OwnerRestaurantStats = {
  staffCount: 0,
  tableCount: 0,
  menuItemCount: 0,
  ordersThisMonth: 0,
  revenueThisMonth: 0,
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const normalizeRestaurantManagers = (
  managers: unknown,
): ReadonlyArray<OwnerRestaurantManagerSummary> => {
  if (!Array.isArray(managers)) {
    return []
  }

  return managers.flatMap((manager) => {
    if (!isRecord(manager)) {
      return []
    }

    return [
      {
        id: typeof manager.id === 'string' ? manager.id : '',
        userId: typeof manager.userId === 'string' ? manager.userId : null,
        name: typeof manager.name === 'string' ? manager.name : 'Unknown manager',
        email: typeof manager.email === 'string' ? manager.email : '',
        isActive: manager.isActive === true,
      },
    ]
  })
}

const normalizeRestaurantStats = (stats: unknown): OwnerRestaurantStats => {
  if (!isRecord(stats)) {
    return emptyRestaurantStats
  }

  return {
    staffCount: typeof stats.staffCount === 'number' ? stats.staffCount : 0,
    tableCount: typeof stats.tableCount === 'number' ? stats.tableCount : 0,
    menuItemCount: typeof stats.menuItemCount === 'number' ? stats.menuItemCount : 0,
    ordersThisMonth: typeof stats.ordersThisMonth === 'number' ? stats.ordersThisMonth : 0,
    revenueThisMonth: typeof stats.revenueThisMonth === 'number' ? stats.revenueThisMonth : 0,
  }
}

const normalizeRestaurantWarnings = (
  warnings: unknown,
): ReadonlyArray<OwnerRestaurantPartialSaveWarning> | undefined => {
  if (!Array.isArray(warnings)) {
    return undefined
  }

  const normalized = warnings.flatMap((warning) => {
    if (!isRecord(warning)) {
      return []
    }

    const unsavedFields = Array.isArray(warning.unsavedFields)
      ? warning.unsavedFields.filter(
          (field): field is 'logoImageUrl' | 'coverImageUrl' =>
            field === 'logoImageUrl' || field === 'coverImageUrl',
        )
      : []

    return [
      {
        code: 'PARTIAL_SAVE' as const,
        message:
          typeof warning.message === 'string'
            ? warning.message
            : 'Restaurant details were saved, but some media fields were not updated.',
        unsavedFields,
      },
    ]
  })

  return normalized.length > 0 ? normalized : undefined
}

const normalizeRestaurantDetail = (
  restaurant: OwnerRestaurantDetailWireResponse,
): OwnerRestaurantDetail => ({
  id: restaurant.id,
  organizationId: restaurant.organizationId,
  name: restaurant.name,
  address: restaurant.address ?? null,
  phone: restaurant.phone ?? null,
  description: restaurant.description ?? null,
  openingHours: restaurant.openingHours ?? null,
  logoImageUrl: restaurant.logoImageUrl ?? null,
  coverImageUrl: restaurant.coverImageUrl ?? null,
  timezone: restaurant.timezone ?? null,
  serviceMode: restaurant.serviceMode ?? null,
  isActive: restaurant.isActive,
  managers: normalizeRestaurantManagers(restaurant.managers),
  stats: normalizeRestaurantStats(restaurant.stats),
  createdAt: restaurant.createdAt ?? restaurant.updatedAt,
  updatedAt: restaurant.updatedAt,
})

const isRestaurantDetailWireResponse = (
  response: OwnerRestaurantUpdateWireResponse,
): response is OwnerRestaurantUpdateDetailedWireResponse =>
  'createdAt' in response ||
  'address' in response ||
  'description' in response ||
  'stats' in response ||
  'managers' in response

const normalizeRestaurantSummary = (
  restaurant: OwnerRestaurantListWireItem | OwnerRestaurantSummary,
): OwnerRestaurantSummary => ({
  id: restaurant.id,
  organizationId: restaurant.organizationId,
  name: restaurant.name,
  address: restaurant.address ?? null,
  phone: restaurant.phone ?? null,
  timezone: restaurant.timezone ?? null,
  serviceMode: restaurant.serviceMode ?? null,
  isActive: restaurant.isActive,
  managerCount: restaurant.managerCount ?? 0,
  staffCount: restaurant.staffCount ?? 0,
  tableCount: restaurant.tableCount ?? 0,
  createdAt: restaurant.createdAt,
  updatedAt: restaurant.updatedAt,
})

export const mapOwnerRestaurantDetailToSummary = (
  restaurant: OwnerRestaurantDetail,
  fallback?: OwnerRestaurantSummary | null,
): OwnerRestaurantSummary => {
  const managerCount = Array.isArray(restaurant.managers)
    ? restaurant.managers.length
    : (fallback?.managerCount ?? 0)
  const staffCount =
    typeof restaurant.stats?.staffCount === 'number'
      ? restaurant.stats.staffCount
      : (fallback?.staffCount ?? 0)
  const tableCount =
    typeof restaurant.stats?.tableCount === 'number'
      ? restaurant.stats.tableCount
      : (fallback?.tableCount ?? 0)

  return {
    id: restaurant.id,
    organizationId: restaurant.organizationId,
    name: restaurant.name,
    address: restaurant.address,
    phone: restaurant.phone,
    timezone: restaurant.timezone,
    serviceMode: restaurant.serviceMode,
    isActive: restaurant.isActive,
    managerCount,
    staffCount,
    tableCount,
    createdAt: restaurant.createdAt || fallback?.createdAt || restaurant.updatedAt,
    updatedAt: restaurant.updatedAt,
  }
}

const normalizeRestaurantPagination = (
  response: OwnerRestaurantListWireResponse,
  query?: OwnerRestaurantListQuery,
): OwnerRestaurantPagination => {
  if ('pagination' in response) {
    return response.pagination
  }

  const page = query?.page ?? 1
  const limit = query?.limit ?? DEFAULT_LIST_LIMIT
  const totalPages = Math.max(1, Math.ceil(response.total / limit))

  return {
    total: response.total,
    page,
    limit,
    totalPages,
    hasNext: page < totalPages,
    hasPrevious: page > 1,
  }
}

const normalizeRestaurantListResponse = (
  response: OwnerRestaurantListWireResponse,
  query?: OwnerRestaurantListQuery,
): OwnerRestaurantListResponse => ({
  restaurants: response.restaurants.map(normalizeRestaurantSummary),
  pagination: normalizeRestaurantPagination(response, query),
})

const isOwnerInvitationRole = (value: unknown): value is OwnerInvitationRole =>
  typeof value === 'string' && ownerInvitationRoles.includes(value as OwnerInvitationRole)

const isOwnerInvitationStatus = (value: unknown): value is OwnerInvitationStatus =>
  typeof value === 'string' && ownerInvitationStatuses.includes(value as OwnerInvitationStatus)

const isOwnerManagerStatus = (value: unknown): value is OwnerManagerStatus =>
  typeof value === 'string' && ownerManagerStatuses.includes(value as OwnerManagerStatus)

const isOwnerSubscriptionStatus = (value: unknown): value is OwnerSubscriptionStatus =>
  typeof value === 'string' && ownerSubscriptionStatuses.includes(value as OwnerSubscriptionStatus)

const isOwnerOrganizationTransferStatus = (
  value: unknown,
): value is OwnerOrganizationTransferStatus =>
  typeof value === 'string' &&
  ownerOrganizationTransferStatuses.includes(value as OwnerOrganizationTransferStatus)

const isOwnerVisibleOrganizationTransferStatus = (
  value: unknown,
): value is OwnerVisibleOrganizationTransferStatus =>
  typeof value === 'string' &&
  ownerVisibleOrganizationTransferStatuses.includes(value as OwnerVisibleOrganizationTransferStatus)

const isOwnerPaymentStatus = (value: unknown): value is OwnerPaymentStatus =>
  typeof value === 'string' && ownerPaymentStatuses.includes(value as OwnerPaymentStatus)

const isOwnerBillingCycle = (value: unknown): value is OwnerBillingCycle =>
  typeof value === 'string' && ownerBillingCycles.includes(value as OwnerBillingCycle)

const isOwnerPaymentMethodType = (value: unknown): value is OwnerPaymentMethodType =>
  typeof value === 'string' && ownerPaymentMethodTypes.includes(value as OwnerPaymentMethodType)

const normalizeOwnerManager = (manager: OwnerManagerWireItem): OwnerRestaurantManager => {
  const roleId = typeof manager.roleId === 'string' ? manager.roleId : null
  const isActive =
    typeof manager.isActive === 'boolean' ? manager.isActive : manager.status === 'ACTIVE'

  return {
    id: typeof manager.id === 'string' ? manager.id : (roleId ?? ''),
    userId: typeof manager.userId === 'string' ? manager.userId : null,
    roleId,
    name: typeof manager.name === 'string' ? manager.name : 'Unknown manager',
    email: typeof manager.email === 'string' ? manager.email : '',
    role: 'MANAGER',
    status: isOwnerManagerStatus(manager.status)
      ? manager.status
      : isActive
        ? 'ACTIVE'
        : 'INACTIVE',
    restaurantId:
      typeof manager.restaurantId === 'string'
        ? manager.restaurantId
        : typeof manager.contextId === 'string'
          ? manager.contextId
          : '',
    isActive,
    createdAt:
      typeof manager.createdAt === 'string'
        ? manager.createdAt
        : typeof manager.updatedAt === 'string'
          ? manager.updatedAt
          : '',
    updatedAt:
      typeof manager.updatedAt === 'string'
        ? manager.updatedAt
        : typeof manager.createdAt === 'string'
          ? manager.createdAt
          : '',
    lastLoginAt: typeof manager.lastLoginAt === 'string' ? manager.lastLoginAt : null,
  }
}

const normalizeOwnerManagerPagination = (
  response: OwnerManagerListWireResponse,
  query: OwnerRestaurantManagersQuery,
  total: number,
): OwnerRestaurantPagination => {
  if ('pagination' in response && response.pagination) {
    return response.pagination
  }

  const page = response.page ?? query.page ?? 1
  const limit = response.limit ?? query.limit ?? 100
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit)

  return {
    total,
    page,
    limit,
    totalPages,
    hasNext: page < totalPages,
    hasPrevious: page > 1,
  }
}

const normalizeOwnerManagerListResponse = (
  response: OwnerManagerListWireResponse,
  query: OwnerRestaurantManagersQuery,
): OwnerRestaurantManagersResponse => {
  const source = response.managers ?? response.items ?? []
  const managers = source
    .map(normalizeOwnerManager)
    .filter(
      (manager): manager is OwnerRestaurantManager =>
        manager.status === 'ACTIVE' || manager.status === 'INACTIVE',
    )

  return {
    managers,
    pagination: normalizeOwnerManagerPagination(response, query, response.total ?? managers.length),
  }
}

const normalizeOwnerManagerCreateReceipt = (
  response: OwnerManagerCreateReceiptWireResponse,
  restaurantId: string,
): OwnerCreateRestaurantManagerReceipt => ({
  id: response.id,
  userId: typeof response.userId === 'string' ? response.userId : null,
  roleId: typeof response.roleId === 'string' ? response.roleId : null,
  name: response.name,
  email: response.email,
  role: 'MANAGER',
  status: 'PENDING',
  restaurantId: typeof response.restaurantId === 'string' ? response.restaurantId : restaurantId,
  isActive: response.isActive === true,
  createdAt: response.createdAt,
  updatedAt: response.updatedAt,
  lastLoginAt: typeof response.lastLoginAt === 'string' ? response.lastLoginAt : null,
})

const normalizeOwnerManagerUpdateResponse = (
  response: OwnerManagerUpdateWireResponse,
  restaurantId: string,
): OwnerUpdateRestaurantManagerResponse => ({
  ...normalizeOwnerManager({
    ...response,
    restaurantId: typeof response.restaurantId === 'string' ? response.restaurantId : restaurantId,
  }),
  permissions: Array.isArray(response.permissions)
    ? response.permissions.filter(
        (permission): permission is string => typeof permission === 'string',
      )
    : undefined,
})

const normalizeOwnerInvitation = (invitation: OwnerInvitationWireItem): OwnerManagerInvitation => ({
  invitationId:
    typeof invitation.invitationId === 'string'
      ? invitation.invitationId
      : typeof invitation.id === 'string'
        ? invitation.id
        : '',
  email: typeof invitation.email === 'string' ? invitation.email : '',
  name: typeof invitation.name === 'string' ? invitation.name : 'Unknown invitee',
  role: isOwnerInvitationRole(invitation.role) ? invitation.role : 'MANAGER',
  contextId: typeof invitation.contextId === 'string' ? invitation.contextId : '',
  status: isOwnerInvitationStatus(invitation.status) ? invitation.status : 'PENDING',
  expiresAt: typeof invitation.expiresAt === 'string' ? invitation.expiresAt : '',
  createdAt: typeof invitation.createdAt === 'string' ? invitation.createdAt : '',
  cancelledAt: typeof invitation.cancelledAt === 'string' ? invitation.cancelledAt : null,
})

const normalizeOwnerCancelInvitationResponse = (
  response: OwnerCancelInvitationWireResponse,
): OwnerCancelInvitationResponse => ({
  invitationId:
    typeof response.invitationId === 'string'
      ? response.invitationId
      : typeof response.id === 'string'
        ? response.id
        : '',
  status: 'CANCELLED',
  cancelledAt: typeof response.cancelledAt === 'string' ? response.cancelledAt : '',
})

const normalizeOwnerInvitationPagination = (
  response: OwnerInvitationListWireResponse,
  query?: OwnerInvitationListQuery,
): OwnerRestaurantPagination => {
  if ('pagination' in response && response.pagination) {
    return response.pagination
  }

  const page = response.page ?? query?.page ?? 1
  const limit = response.limit ?? query?.limit ?? 20
  const total = response.total ?? response.invitations.length
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit)

  return {
    total,
    page,
    limit,
    totalPages,
    hasNext: page < totalPages,
    hasPrevious: page > 1,
  }
}

const normalizeOwnerInvitationListResponse = (
  response: OwnerInvitationListWireResponse,
  query?: OwnerInvitationListQuery,
): OwnerInvitationListResponse => ({
  invitations: response.invitations.map(normalizeOwnerInvitation),
  pagination: normalizeOwnerInvitationPagination(response, query),
})

const normalizeOwnerSubscriptionPortfolioRestaurantSubscription = (
  subscription: OwnerSubscriptionPortfolioWireItem['subscription'],
): OwnerSubscriptionPortfolioRestaurantSubscription => ({
  id: typeof subscription?.id === 'string' ? subscription.id : '',
  planId: typeof subscription?.planId === 'string' ? subscription.planId : '',
  planName: typeof subscription?.planName === 'string' ? subscription.planName : 'No plan',
  status: isOwnerSubscriptionStatus(subscription?.status) ? subscription.status : 'CANCELLED',
  currentPeriodStart:
    typeof subscription?.currentPeriodStart === 'string' ? subscription.currentPeriodStart : null,
  currentPeriodEnd:
    typeof subscription?.currentPeriodEnd === 'string' ? subscription.currentPeriodEnd : null,
  nextPaymentDate:
    typeof subscription?.nextPaymentDate === 'string' ? subscription.nextPaymentDate : null,
})

const normalizeOwnerSubscriptionPortfolioPaymentSummary = (
  payment: OwnerSubscriptionPortfolioWireItem['latestPayment'],
): OwnerSubscriptionPortfolioPaymentSummary | null => {
  if (!payment || typeof payment !== 'object') {
    return null
  }

  return {
    id: typeof payment.id === 'string' ? payment.id : '',
    amount: typeof payment.amount === 'number' ? payment.amount : 0,
    currency: typeof payment.currency === 'string' ? payment.currency : 'TND',
    status: isOwnerPaymentStatus(payment.status) ? payment.status : 'PENDING',
    paidAt: typeof payment.paidAt === 'string' ? payment.paidAt : null,
  }
}

const normalizeOwnerSubscriptionPortfolioRestaurant = (
  restaurant: OwnerSubscriptionPortfolioWireItem,
): OwnerSubscriptionPortfolioRestaurant => ({
  restaurantId: typeof restaurant.restaurantId === 'string' ? restaurant.restaurantId : '',
  restaurantName:
    typeof restaurant.restaurantName === 'string'
      ? restaurant.restaurantName
      : 'Unknown restaurant',
  subscription: normalizeOwnerSubscriptionPortfolioRestaurantSubscription(restaurant.subscription),
  latestPayment: normalizeOwnerSubscriptionPortfolioPaymentSummary(restaurant.latestPayment),
})

const normalizeOwnerSubscriptionPortfolioResponse = (
  response: OwnerSubscriptionPortfolioWireResponse,
): OwnerSubscriptionPortfolioResponse => ({
  organizationId: typeof response.organizationId === 'string' ? response.organizationId : '',
  organizationName:
    typeof response.organizationName === 'string'
      ? response.organizationName
      : 'Owner organization',
  restaurants: Array.isArray(response.restaurants)
    ? response.restaurants.map(normalizeOwnerSubscriptionPortfolioRestaurant)
    : [],
})

const normalizeOwnerSubscriptionPlan = (
  plan: OwnerSubscriptionPlanWireResponse | undefined,
): OwnerSubscriptionPlan => ({
  id: typeof plan?.id === 'string' ? plan.id : '',
  name: typeof plan?.name === 'string' ? plan.name : 'No plan',
  price: typeof plan?.price === 'number' ? plan.price : 0,
  currency: typeof plan?.currency === 'string' ? plan.currency : 'TND',
  billingCycle: isOwnerBillingCycle(plan?.billingCycle) ? plan.billingCycle : 'MONTHLY',
})

const normalizeOwnerSubscriptionDetail = (
  subscription: OwnerSubscriptionDetailWireResponse | undefined,
  restaurantId: string,
): OwnerSubscriptionDetail => ({
  id: typeof subscription?.id === 'string' ? subscription.id : '',
  restaurantId:
    typeof subscription?.restaurantId === 'string' ? subscription.restaurantId : restaurantId,
  plan: normalizeOwnerSubscriptionPlan(subscription?.plan),
  status: isOwnerSubscriptionStatus(subscription?.status) ? subscription.status : 'CANCELLED',
  currentPeriodStart:
    typeof subscription?.currentPeriodStart === 'string' ? subscription.currentPeriodStart : null,
  currentPeriodEnd:
    typeof subscription?.currentPeriodEnd === 'string' ? subscription.currentPeriodEnd : null,
  nextPaymentDate:
    typeof subscription?.nextPaymentDate === 'string' ? subscription.nextPaymentDate : null,
})

const normalizeOwnerSubscriptionPaymentHistoryItem = (
  payment: OwnerSubscriptionPaymentHistoryWireItem,
  restaurantId: string,
): OwnerSubscriptionPaymentHistoryItem => ({
  id: typeof payment.id === 'string' ? payment.id : '',
  restaurantId: typeof payment.restaurantId === 'string' ? payment.restaurantId : restaurantId,
  amount: typeof payment.amount === 'number' ? payment.amount : 0,
  currency: typeof payment.currency === 'string' ? payment.currency : 'TND',
  status: isOwnerPaymentStatus(payment.status) ? payment.status : 'PENDING',
  paymentMethodType: isOwnerPaymentMethodType(payment.paymentMethodType)
    ? payment.paymentMethodType
    : null,
  paymentMethodLast4:
    typeof payment.paymentMethodLast4 === 'string' ? payment.paymentMethodLast4 : null,
  paidAt: typeof payment.paidAt === 'string' ? payment.paidAt : null,
  invoiceUrl: typeof payment.invoiceUrl === 'string' ? payment.invoiceUrl : null,
})

const normalizeOwnerRestaurantSubscriptionResponse = (
  response: OwnerRestaurantSubscriptionWireResponse,
): OwnerRestaurantSubscriptionResponse => {
  const restaurantId = typeof response.restaurant?.id === 'string' ? response.restaurant.id : ''

  return {
    restaurant: {
      id: restaurantId,
      name:
        typeof response.restaurant?.name === 'string'
          ? response.restaurant.name
          : 'Unknown restaurant',
    },
    subscription: normalizeOwnerSubscriptionDetail(response.subscription, restaurantId),
    paymentHistory: Array.isArray(response.paymentHistory)
      ? response.paymentHistory.map((payment) =>
          normalizeOwnerSubscriptionPaymentHistoryItem(payment, restaurantId),
        )
      : [],
  }
}

const normalizeOwnerOrganizationTransferTargetUser = (
  targetUser: OwnerOrganizationTransferTargetUserWireResponse | null | undefined,
): OwnerOrganizationTransferTargetUser | null => {
  if (!isRecord(targetUser)) {
    return null
  }

  const email = typeof targetUser.email === 'string' ? targetUser.email : ''
  const name = typeof targetUser.name === 'string' ? targetUser.name : email

  if (!email && !name) {
    return null
  }

  return {
    ...(typeof targetUser.id === 'string' ? { id: targetUser.id } : {}),
    email,
    name: name || 'Pending recipient',
  }
}

const normalizeOwnerOrganizationTransferReceipt = (
  response: OwnerOrganizationTransferReceiptWireResponse,
): OwnerOrganizationTransferReceipt => ({
  transferId: typeof response.transferId === 'string' ? response.transferId : '',
  status: isOwnerOrganizationTransferStatus(response.status) ? response.status : 'PENDING',
  organizationId: typeof response.organizationId === 'string' ? response.organizationId : '',
  organizationName:
    typeof response.organizationName === 'string'
      ? response.organizationName
      : 'Owner organization',
  targetUser: normalizeOwnerOrganizationTransferTargetUser(response.targetUser),
  initiatedBy: {
    id: typeof response.initiatedBy?.id === 'string' ? response.initiatedBy.id : '',
    name:
      typeof response.initiatedBy?.name === 'string' ? response.initiatedBy.name : 'Current owner',
  },
  expiresAt: typeof response.expiresAt === 'string' ? response.expiresAt : '',
  createdAt:
    typeof response.createdAt === 'string'
      ? response.createdAt
      : typeof response.expiresAt === 'string'
        ? response.expiresAt
        : '',
})

const normalizeOwnerOrganizationTransferState = (
  response: OwnerOrganizationTransferStateWireResponse | null | undefined,
): OwnerOrganizationTransferState | null => {
  if (!isRecord(response) || !isOwnerVisibleOrganizationTransferStatus(response.status)) {
    return null
  }

  const targetUser = normalizeOwnerOrganizationTransferTargetUser(response.targetUser)
  const targetEmail =
    typeof response.targetEmail === 'string' ? response.targetEmail : (targetUser?.email ?? '')
  const transferId = typeof response.transferId === 'string' ? response.transferId : ''
  const expiresAt = typeof response.expiresAt === 'string' ? response.expiresAt : ''

  if (!transferId || !targetEmail || !expiresAt) {
    return null
  }

  return {
    transferId,
    status: response.status,
    targetEmail,
    targetUser,
    expiresAt,
    createdAt: typeof response.createdAt === 'string' ? response.createdAt : expiresAt,
    cancelledAt: typeof response.cancelledAt === 'string' ? response.cancelledAt : null,
    expiredAt: typeof response.expiredAt === 'string' ? response.expiredAt : null,
  }
}

const normalizeOwnerOrganizationTransferResponse = (
  response: OwnerOrganizationTransferReadWireResponse,
): OwnerOrganizationTransferResponse => ({
  transfer: normalizeOwnerOrganizationTransferState(response.transfer),
})

const normalizeOwnerCancelOrganizationTransferResponse = (
  response: OwnerCancelOrganizationTransferWireResponse,
): OwnerCancelOrganizationTransferResponse => ({
  transferId: typeof response.transferId === 'string' ? response.transferId : '',
  status: 'CANCELLED',
  cancelledAt: typeof response.cancelledAt === 'string' ? response.cancelledAt : '',
})

const createOwnerVisibleTransferState = (
  receipt: OwnerOrganizationTransferReceipt,
  targetEmail: string,
): OwnerOrganizationTransferState => ({
  transferId: receipt.transferId,
  status: 'PENDING',
  targetEmail: targetEmail.trim().toLowerCase(),
  targetUser: receipt.targetUser,
  expiresAt: receipt.expiresAt,
  createdAt: receipt.createdAt,
  cancelledAt: null,
  expiredAt: null,
})

const applyCancelledOwnerTransferState = (
  transfer: OwnerOrganizationTransferState | null,
  response: OwnerCancelOrganizationTransferResponse,
): OwnerOrganizationTransferState | null => {
  if (!transfer || transfer.transferId !== response.transferId) {
    return transfer
  }

  return {
    ...transfer,
    status: 'CANCELLED',
    cancelledAt: response.cancelledAt,
  }
}

export const ownerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOwnerOrganization: builder.query<OwnerOrganization, void>({
      query: () => OWNER_ENDPOINTS.organization,
      providesTags: () => [currentOrganizationTag],
    }),
    getOwnerSubscriptionPortfolio: builder.query<OwnerSubscriptionPortfolioResponse, void>({
      query: () => OWNER_ENDPOINTS.subscriptions,
      transformResponse: (response: OwnerSubscriptionPortfolioWireResponse) =>
        normalizeOwnerSubscriptionPortfolioResponse(response),
      providesTags: (result) => [
        currentOrganizationTag,
        { type: 'OwnerRestaurant' as const, id: 'SUBSCRIPTIONS' },
        ...(result?.restaurants.map((restaurant) => ({
          type: 'OwnerRestaurant' as const,
          id: `SUBSCRIPTION:${restaurant.restaurantId}`,
        })) ?? []),
      ],
    }),
    getOwnerRestaurantSubscription: builder.query<OwnerRestaurantSubscriptionResponse, string>({
      query: (restaurantId) => OWNER_ENDPOINTS.restaurantSubscriptionById(restaurantId),
      transformResponse: (response: OwnerRestaurantSubscriptionWireResponse) =>
        normalizeOwnerRestaurantSubscriptionResponse(response),
      providesTags: (_result, _error, restaurantId) => [
        { type: 'OwnerRestaurant' as const, id: `SUBSCRIPTION:${restaurantId}` },
        { type: 'OwnerRestaurant' as const, id: restaurantId },
      ],
    }),
    getOwnerOrganizationTransfer: builder.query<OwnerOrganizationTransferResponse, void>({
      query: () => OWNER_ENDPOINTS.organizationTransfer,
      transformResponse: (response: OwnerOrganizationTransferReadWireResponse) =>
        normalizeOwnerOrganizationTransferResponse(response),
      providesTags: () => [currentOrganizationTransferTag],
    }),
    createOwnerOrganizationTransfer: builder.mutation<
      OwnerOrganizationTransferReceipt,
      OwnerCreateOrganizationTransferBody
    >({
      query: (body) => ({
        url: OWNER_ENDPOINTS.organizationTransfer,
        method: 'POST',
        body,
      }),
      transformResponse: (response: OwnerOrganizationTransferReceiptWireResponse) =>
        normalizeOwnerOrganizationTransferReceipt(response),
      async onQueryStarted(body, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled

          dispatch(
            ownerApi.util.updateQueryData('getOwnerOrganizationTransfer', undefined, (draft) => {
              draft.transfer = createOwnerVisibleTransferState(data, body.targetEmail)
            }),
          )
        } catch {
          // Keep the last confirmed owner-visible snapshot unchanged when the mutation fails.
        }
      },
      invalidatesTags: () => [currentOrganizationTransferTag],
    }),
    cancelOwnerOrganizationTransfer: builder.mutation<
      OwnerCancelOrganizationTransferResponse,
      string
    >({
      query: (transferId) => ({
        url: OWNER_ENDPOINTS.organizationTransferById(transferId),
        method: 'DELETE',
      }),
      transformResponse: (response: OwnerCancelOrganizationTransferWireResponse) =>
        normalizeOwnerCancelOrganizationTransferResponse(response),
      async onQueryStarted(_transferId, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled

          dispatch(
            ownerApi.util.updateQueryData('getOwnerOrganizationTransfer', undefined, (draft) => {
              draft.transfer = applyCancelledOwnerTransferState(draft.transfer, data)
            }),
          )
        } catch {
          // Keep the last confirmed owner-visible snapshot unchanged when the mutation fails.
        }
      },
      invalidatesTags: () => [currentOrganizationTransferTag],
    }),
    updateOwnerOrganization: builder.mutation<
      OwnerOrganizationUpdateResponse,
      OwnerOrganizationUpdateBody
    >({
      query: (body) => ({
        url: OWNER_ENDPOINTS.organization,
        method: 'PUT',
        body,
      }),
      invalidatesTags: () => [currentOrganizationTag],
    }),
    getOwnerRestaurants: builder.query<
      OwnerRestaurantListResponse,
      OwnerRestaurantListQuery | undefined
    >({
      query: (query) => ({
        url: OWNER_ENDPOINTS.restaurants,
        ...(query ? { params: query } : {}),
      }),
      transformResponse: (response: OwnerRestaurantListWireResponse, _meta, query) =>
        normalizeRestaurantListResponse(response, query ?? undefined),
      providesTags: (result, _error, query) => [
        { type: 'OwnerRestaurant' as const, id: 'LIST' },
        getRestaurantListTag(query ?? undefined),
        ...(result?.restaurants.map((restaurant) => ({
          type: 'OwnerRestaurant' as const,
          id: restaurant.id,
        })) ?? []),
      ],
    }),
    getOwnerRestaurant: builder.query<OwnerRestaurantDetail, string>({
      query: (restaurantId) => OWNER_ENDPOINTS.restaurantById(restaurantId),
      transformResponse: (response: OwnerRestaurantDetailWireResponse) =>
        normalizeRestaurantDetail(response),
      providesTags: (_result, _error, restaurantId) => [
        { type: 'OwnerRestaurant' as const, id: restaurantId },
      ],
    }),
    createOwnerRestaurant: builder.mutation<OwnerRestaurantDetail, OwnerRestaurantEditableFields>({
      query: (body) => ({
        url: OWNER_ENDPOINTS.restaurants,
        method: 'POST',
        body,
      }),
      transformResponse: (response: OwnerRestaurantDetailWireResponse) =>
        normalizeRestaurantDetail(response),
      invalidatesTags: () => [
        currentOrganizationTag,
        { type: 'OwnerRestaurant' as const, id: 'LIST' },
        getRestaurantListTag(undefined),
      ],
    }),
    updateOwnerRestaurant: builder.mutation<
      OwnerRestaurantUpdateResponse,
      { restaurantId: string; body: OwnerRestaurantEditableFields }
    >({
      query: ({ restaurantId, body }) => ({
        url: OWNER_ENDPOINTS.restaurantById(restaurantId),
        method: 'PUT',
        body,
      }),
      transformResponse: (response: OwnerRestaurantUpdateWireResponse) => {
        if (!isRestaurantDetailWireResponse(response)) {
          return response
        }

        const normalized = normalizeRestaurantDetail(response)
        const warnings = normalizeRestaurantWarnings(response.warnings)

        return warnings ? { ...normalized, warnings } : normalized
      },
      invalidatesTags: (_result, _error, { restaurantId }) => [
        { type: 'OwnerRestaurant' as const, id: 'LIST' },
        getRestaurantListTag(undefined),
      ],
    }),
    deleteOwnerRestaurant: builder.mutation<OwnerDeleteRestaurantResponse, string>({
      query: (restaurantId) => ({
        url: OWNER_ENDPOINTS.restaurantById(restaurantId),
        method: 'DELETE',
      }),
      transformResponse: (response: OwnerDeleteRestaurantWireResponse) =>
        normalizeOwnerDeleteRestaurantResponse(response),
      invalidatesTags: (_result, _error, restaurantId) => [
        currentOrganizationTag,
        { type: 'OwnerRestaurant' as const, id: 'LIST' },
        { type: 'OwnerRestaurant' as const, id: restaurantId },
      ],
    }),
    getOwnerRestaurantManagers: builder.query<
      OwnerRestaurantManagersResponse,
      OwnerRestaurantManagersQuery
    >({
      query: ({ restaurantId, ...query }) => ({
        url: OWNER_ENDPOINTS.restaurantManagers(restaurantId),
        params: {
          page: query.page ?? 1,
          limit: query.limit ?? 100,
        },
      }),
      transformResponse: (response: OwnerManagerListWireResponse, _meta, query) =>
        normalizeOwnerManagerListResponse(response, query),
      providesTags: (result, _error, { restaurantId }) => [
        { type: 'OwnerManager' as const, id: 'LIST' },
        getManagerListTag(restaurantId),
        ...(result?.managers.map((manager) => ({
          type: 'OwnerManager' as const,
          id: manager.roleId ?? manager.id,
        })) ?? []),
      ],
    }),
    getOwnerInvitations: builder.query<
      OwnerInvitationListResponse,
      OwnerInvitationListQuery | undefined
    >({
      query: (query) => ({
        url: OWNER_ENDPOINTS.invitations,
        ...(query ? { params: query } : {}),
      }),
      transformResponse: (response: OwnerInvitationListWireResponse, _meta, query) =>
        normalizeOwnerInvitationListResponse(response, query ?? undefined),
      providesTags: (result, _error, query) => [
        { type: 'OwnerInvitation' as const, id: 'LIST' },
        getInvitationListTag(query ?? undefined),
        ...(result?.invitations.map((invitation) => ({
          type: 'OwnerInvitation' as const,
          id: invitation.invitationId,
        })) ?? []),
      ],
    }),
    cancelOwnerInvitation: builder.mutation<OwnerCancelInvitationResponse, string>({
      query: (invitationId) => ({
        url: OWNER_ENDPOINTS.invitationById(invitationId),
        method: 'DELETE',
      }),
      transformResponse: (response: OwnerCancelInvitationWireResponse) =>
        normalizeOwnerCancelInvitationResponse(response),
      invalidatesTags: (_result, _error, invitationId) => [
        { type: 'OwnerInvitation' as const, id: 'LIST' },
        getInvitationListTag(undefined),
        { type: 'OwnerInvitation' as const, id: invitationId },
      ],
    }),
    createOwnerRestaurantManager: builder.mutation<
      OwnerCreateRestaurantManagerReceipt,
      { restaurantId: string; body: OwnerCreateRestaurantManagerBody }
    >({
      query: ({ restaurantId, body }) => ({
        url: OWNER_ENDPOINTS.restaurantManagers(restaurantId),
        method: 'POST',
        body,
      }),
      transformResponse: (
        response: OwnerManagerCreateReceiptWireResponse,
        _meta,
        { restaurantId },
      ) => normalizeOwnerManagerCreateReceipt(response, restaurantId),
      invalidatesTags: (_result, _error, { restaurantId }) => [
        { type: 'OwnerInvitation' as const, id: 'LIST' },
        getInvitationListTag(undefined),
        getManagerListTag(restaurantId),
      ],
    }),
    updateOwnerRestaurantManager: builder.mutation<
      OwnerUpdateRestaurantManagerResponse,
      {
        restaurantId: string
        managerId: string
        body: OwnerUpdateRestaurantManagerBody
      }
    >({
      query: ({ restaurantId, managerId, body }) => ({
        url: OWNER_ENDPOINTS.restaurantManagerById(restaurantId, managerId),
        method: 'PUT',
        body,
      }),
      transformResponse: (response: OwnerManagerUpdateWireResponse, _meta, { restaurantId }) =>
        normalizeOwnerManagerUpdateResponse(response, restaurantId),
      invalidatesTags: (_result, _error, { restaurantId, managerId }) => [
        { type: 'OwnerManager' as const, id: 'LIST' },
        getManagerListTag(restaurantId),
        { type: 'OwnerManager' as const, id: managerId },
      ],
    }),
    deleteOwnerRestaurantManager: builder.mutation<
      OwnerDeleteRestaurantManagerResponse | undefined,
      { restaurantId: string; managerId: string }
    >({
      query: ({ restaurantId, managerId }) => ({
        url: OWNER_ENDPOINTS.restaurantManagerById(restaurantId, managerId),
        method: 'DELETE',
      }),
      transformResponse: (response: OwnerManagerDeleteWireResponse | undefined) =>
        response ?? undefined,
      invalidatesTags: (_result, _error, { restaurantId, managerId }) => [
        { type: 'OwnerManager' as const, id: 'LIST' },
        getManagerListTag(restaurantId),
        { type: 'OwnerManager' as const, id: managerId },
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  useCancelOwnerInvitationMutation,
  useCancelOwnerOrganizationTransferMutation,
  useCreateOwnerOrganizationTransferMutation,
  useCreateOwnerRestaurantManagerMutation,
  useCreateOwnerRestaurantMutation,
  useDeleteOwnerRestaurantMutation,
  useDeleteOwnerRestaurantManagerMutation,
  useGetOwnerInvitationsQuery,
  useGetOwnerOrganizationQuery,
  useGetOwnerOrganizationTransferQuery,
  useGetOwnerRestaurantQuery,
  useGetOwnerRestaurantSubscriptionQuery,
  useGetOwnerRestaurantManagersQuery,
  useGetOwnerRestaurantsQuery,
  useGetOwnerSubscriptionPortfolioQuery,
  useLazyGetOwnerInvitationsQuery,
  useLazyGetOwnerRestaurantQuery,
  useUpdateOwnerRestaurantManagerMutation,
  useUpdateOwnerOrganizationMutation,
  useUpdateOwnerRestaurantMutation,
} = ownerApi
