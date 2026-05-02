import type { CanonicalErrorResponse } from './error.contract'

export const OWNER_ENDPOINTS = {
  organization: '/v1/owner/organization',
  organizationTransfer: '/v1/owner/organization/transfer',
  organizationTransferById: (transferId: string) => `/v1/owner/organization/transfer/${transferId}`,
  invitations: '/v1/invitations',
  invitationById: (invitationId: string) => `/v1/invitations/${encodeURIComponent(invitationId)}`,
  restaurantById: (restaurantId: string) => `/v1/owner/restaurants/${restaurantId}`,
  restaurantSubscriptionById: (restaurantId: string) =>
    `/v1/owner/restaurants/${restaurantId}/subscription`,
  restaurantManagerById: (restaurantId: string, managerId: string) =>
    `/v1/owner/restaurants/${restaurantId}/managers/${managerId}`,
  restaurantManagers: (restaurantId: string) => `/v1/owner/restaurants/${restaurantId}/managers`,
  restaurants: '/v1/owner/restaurants',
  subscriptions: '/v1/owner/subscriptions',
} as const

export type OwnerRestaurantServiceMode = 'WAITER' | 'SELF_SERVICE'

export type OwnerRestaurantDayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export interface OwnerRestaurantOpeningWindow {
  open: string
  close: string
}

export type OwnerRestaurantOpeningHours = Partial<
  Record<OwnerRestaurantDayKey, OwnerRestaurantOpeningWindow>
>

export interface OwnerOrganization {
  id: string
  name: string
  description: string | null
  isActive: boolean
  restaurantCount: number
  totalManagerCount: number
  totalStaffCount: number
  createdAt: string
  updatedAt: string
}

export interface OwnerOrganizationUpdateBody {
  name?: string
  description?: string
}

export interface OwnerOrganizationUpdateResponse {
  id: string
  name: string
  description: string | null
  isActive: boolean
  updatedAt: string
}

export type OwnerRestaurantEditableFields = {
  name: string
  address?: string
  phone?: string
  description?: string
  openingHours?: OwnerRestaurantOpeningHours
  logoImageUrl?: string
  coverImageUrl?: string
  timezone?: string
  serviceMode?: OwnerRestaurantServiceMode
}

export interface OwnerRestaurantManagerSummary {
  id: string
  userId: string | null
  name: string
  email: string
  isActive: boolean
}

export type OwnerInvitationRole = 'CUSTOMER' | 'WAITER' | 'CHEF' | 'CASHIER' | 'MANAGER' | 'OWNER'

export type OwnerInvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED'

export type OwnerManagerStatus = 'ACTIVE' | 'INACTIVE'

export interface OwnerRestaurantManager {
  id: string
  userId: string | null
  roleId: string | null
  name: string
  email: string
  role: 'MANAGER'
  status: OwnerManagerStatus
  restaurantId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  lastLoginAt: string | null
}

export interface OwnerRestaurantManagersQuery {
  restaurantId: string
  page?: number
  limit?: number
}

export interface OwnerRestaurantManagersResponse {
  managers: ReadonlyArray<OwnerRestaurantManager>
  pagination: OwnerRestaurantPagination
}

export interface OwnerManagerInvitation {
  invitationId: string
  email: string
  name: string
  role: OwnerInvitationRole
  contextId: string
  status: OwnerInvitationStatus
  expiresAt: string
  createdAt: string
  cancelledAt?: string | null
}

export interface OwnerInvitationListQuery {
  status?: OwnerInvitationStatus
  page?: number
  limit?: number
}

export interface OwnerInvitationListResponse {
  invitations: ReadonlyArray<OwnerManagerInvitation>
  pagination: OwnerRestaurantPagination
}

export interface OwnerCancelInvitationResponse {
  invitationId: string
  status: 'CANCELLED'
  cancelledAt: string
}

export interface OwnerCreateRestaurantManagerBody {
  email: string
  name: string
}

export interface OwnerCreateRestaurantManagerReceipt {
  id: string
  userId: string | null
  roleId: string | null
  name: string
  email: string
  role: 'MANAGER'
  status: 'PENDING'
  restaurantId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  lastLoginAt: string | null
}

export interface OwnerUpdateRestaurantManagerBody {
  isActive?: boolean
}

export interface OwnerUpdateRestaurantManagerResponse extends OwnerRestaurantManager {
  permissions?: ReadonlyArray<string>
}

export interface OwnerDeleteRestaurantManagerResponse {
  managerId: string
  restaurantId: string
  deletedAt: string
  message: string
}

export interface OwnerDeleteRestaurantResponse {
  id: string
  name: string
  isActive: false
  message: string
}

export type OwnerSubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED'

export type OwnerPaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED'

export type OwnerBillingCycle = 'MONTHLY' | 'YEARLY'

export type OwnerPaymentMethodType = 'CARD'

export interface OwnerSubscriptionPortfolioPaymentSummary {
  id: string
  amount: number
  currency: string
  status: OwnerPaymentStatus
  paidAt: string | null
}

export interface OwnerSubscriptionPortfolioRestaurantSubscription {
  id: string
  planId: string
  planName: string
  status: OwnerSubscriptionStatus
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  nextPaymentDate: string | null
}

export interface OwnerSubscriptionPortfolioRestaurant {
  restaurantId: string
  restaurantName: string
  subscription: OwnerSubscriptionPortfolioRestaurantSubscription
  latestPayment: OwnerSubscriptionPortfolioPaymentSummary | null
}

export interface OwnerSubscriptionPortfolioResponse {
  organizationId: string
  organizationName: string
  restaurants: ReadonlyArray<OwnerSubscriptionPortfolioRestaurant>
}

export interface OwnerSubscriptionPlan {
  id: string
  name: string
  price: number
  currency: string
  billingCycle: OwnerBillingCycle
}

export interface OwnerSubscriptionDetail {
  id: string
  restaurantId: string
  plan: OwnerSubscriptionPlan
  status: OwnerSubscriptionStatus
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  nextPaymentDate: string | null
}

export interface OwnerSubscriptionPaymentHistoryItem {
  id: string
  restaurantId: string
  amount: number
  currency: string
  status: OwnerPaymentStatus
  paymentMethodType: OwnerPaymentMethodType | null
  paymentMethodLast4: string | null
  paidAt: string | null
  invoiceUrl: string | null
}

export interface OwnerRestaurantSubscriptionResponse {
  restaurant: {
    id: string
    name: string
  }
  subscription: OwnerSubscriptionDetail
  paymentHistory: ReadonlyArray<OwnerSubscriptionPaymentHistoryItem>
}

export type OwnerOrganizationTransferStatus =
  | 'PENDING'
  | 'COMPLETED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'EXPIRED'

export type OwnerVisibleOrganizationTransferStatus = Extract<
  OwnerOrganizationTransferStatus,
  'PENDING' | 'CANCELLED' | 'EXPIRED'
>

export interface OwnerOrganizationTransferTargetUser {
  id?: string
  email: string
  name: string
}

export interface OwnerOrganizationTransferInitiatedBy {
  id: string
  name: string
}

export interface OwnerCreateOrganizationTransferBody {
  targetEmail: string
}

export interface OwnerOrganizationTransferReceipt {
  transferId: string
  status: OwnerOrganizationTransferStatus
  organizationId: string
  organizationName: string
  targetUser: OwnerOrganizationTransferTargetUser | null
  initiatedBy: OwnerOrganizationTransferInitiatedBy
  expiresAt: string
  createdAt: string
}

export interface OwnerOrganizationTransferState {
  transferId: string
  status: OwnerVisibleOrganizationTransferStatus
  targetEmail: string
  targetUser: OwnerOrganizationTransferTargetUser | null
  expiresAt: string
  createdAt: string
  cancelledAt: string | null
  expiredAt: string | null
}

export interface OwnerOrganizationTransferResponse {
  transfer: OwnerOrganizationTransferState | null
}

export interface OwnerCancelOrganizationTransferResponse {
  transferId: string
  status: 'CANCELLED'
  cancelledAt: string
}

export interface OwnerRestaurantStats {
  staffCount: number
  tableCount: number
  menuItemCount: number
  ordersThisMonth: number
  revenueThisMonth: number
}

export interface OwnerRestaurantSummary {
  id: string
  organizationId?: string
  name: string
  address?: string | null
  phone?: string | null
  timezone?: string | null
  serviceMode?: OwnerRestaurantServiceMode | null
  isActive: boolean
  managerCount: number
  staffCount: number
  tableCount: number
  createdAt: string
  updatedAt?: string
}

export interface OwnerRestaurantDetail {
  id: string
  organizationId: string
  name: string
  address: string | null
  phone: string | null
  description: string | null
  openingHours: OwnerRestaurantOpeningHours | null
  logoImageUrl: string | null
  coverImageUrl: string | null
  timezone: string | null
  serviceMode: OwnerRestaurantServiceMode | null
  isActive: boolean
  managers: ReadonlyArray<OwnerRestaurantManagerSummary>
  stats: OwnerRestaurantStats
  createdAt: string
  updatedAt: string
}

export interface OwnerRestaurantPagination {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

export interface OwnerRestaurantListResponse {
  restaurants: ReadonlyArray<OwnerRestaurantSummary>
  pagination: OwnerRestaurantPagination
}

export interface OwnerRestaurantListQuery {
  status?: 'active' | 'inactive'
  search?: string
  page?: number
  limit?: number
}

export type OwnerRestaurantMediaField = 'logoImageUrl' | 'coverImageUrl'

export interface OwnerRestaurantPartialSaveWarning {
  code: 'PARTIAL_SAVE'
  message: string
  unsavedFields: ReadonlyArray<OwnerRestaurantMediaField>
}

export interface OwnerRestaurantUpdateMinimalResponse {
  id: string
  organizationId: string
  name: string
  isActive: boolean
  updatedAt: string
}

export interface OwnerRestaurantUpdateDetailedResponse extends OwnerRestaurantDetail {
  warnings?: ReadonlyArray<OwnerRestaurantPartialSaveWarning>
}

export type OwnerRestaurantUpdateResponse =
  | OwnerRestaurantUpdateDetailedResponse
  | OwnerRestaurantUpdateMinimalResponse

export type OwnerRestaurantErrorResponse = CanonicalErrorResponse

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export function isOwnerRestaurantDetailResponse(
  value: unknown,
): value is OwnerRestaurantUpdateDetailedResponse {
  return isRecord(value) && 'stats' in value && 'managers' in value
}
