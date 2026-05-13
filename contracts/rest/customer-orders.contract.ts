import type { CanonicalErrorResponse } from './error.contract'
import type { RestaurantServiceMode, SessionParticipationMode, SessionOrderStatus } from './menu.contract'

export type CustomerTableOrderMode = Extract<SessionParticipationMode, 'SHARED_ORDER'>

export const CUSTOMER_ORDER_ENDPOINTS = {
  list: '/v1/customer/orders',
  detail: (orderId: string) => `/v1/customer/orders/${encodeURIComponent(orderId)}`,
  active: '/v1/customer/orders/active',
  cancel: (orderId: string) => `/v1/orders/${encodeURIComponent(orderId)}/cancel`,
} as const

export interface CustomerOrderParticipantLineItem {
  id: string
  menuItemId: string
  menuItemName: string
  quantity: number
  notes: string | null
  itemPrice: number
  extrasPrice: number
  discountApplied?: number
  lineTotal: number
  selectedExtras: ReadonlyArray<{
    id: string
    name: string
    price: number
  }>
}

export interface CustomerOrderParticipantSection {
  participantId: string
  customerId: string
  displayName: string
  role: 'ORGANIZER' | 'PARTICIPANT'
  subtotal: number
  lines: ReadonlyArray<CustomerOrderParticipantLineItem>
}

export interface CustomerOrdersPagination {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

export interface CustomerOrdersQuery {
  tab?: 'active' | 'history' | 'all'
  page?: number
  limit?: number
}

export interface CustomerOrderSummary {
  id: string
  restaurantId: string
  restaurantName: string
  restaurantLogoUrl: string | null
  tableNumber: string
  tableSessionId: string
  participationMode: CustomerTableOrderMode
  status: SessionOrderStatus
  totalPrice: number
  itemCount: number
  organizerDisplayName: string | null
  participantCount: number
  participantSections?: ReadonlyArray<CustomerOrderParticipantSection>
  createdAt: string
  fulfilledAt: string | null
  paidAt: string | null
  feedbackSubmitted: boolean
}

export interface CustomerOrderTimelineEntry {
  status: SessionOrderStatus
  timestamp: string
}

export interface CustomerOrderDetail {
  id: string
  restaurantId: string
  restaurantName: string
  restaurantLogoUrl: string | null
  serviceMode: RestaurantServiceMode
  tableId: string
  tableNumber: string
  tableSessionId: string
  participationMode: CustomerTableOrderMode
  status: SessionOrderStatus
  organizerCustomerId: string
  organizerDisplayName: string
  attachedCustomerIds: ReadonlyArray<string>
  participantSections: ReadonlyArray<CustomerOrderParticipantSection>
  totalPrice: number
  createdAt: string
  acceptedAt: string | null
  preparingAt: string | null
  readyAt: string | null
  servedAt: string | null
  paidAt: string | null
  feedbackSubmitted: boolean
  timeline: ReadonlyArray<CustomerOrderTimelineEntry>
}

export interface CustomerOrdersListResponse {
  orders: ReadonlyArray<CustomerOrderSummary>
  pagination: CustomerOrdersPagination
}

export interface CustomerActiveOrderHelper {
  order:
    | {
        id: string
        status: Extract<SessionOrderStatus, 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY'>
        serviceMode: RestaurantServiceMode
        tableId: string
        tableSessionId: string
        participationMode: CustomerTableOrderMode
        organizerDisplayName?: string | null
        participantCount?: number | null
        tableNumber: string
        restaurantId: string
        restaurantName: string
        restaurantLogoUrl: string | null
        totalPrice: number
        itemCount: number
        createdAt: string
      }
    | null
}

export interface CustomerOrderCancelSuccessResponse {
  id: string
  status: 'CANCELLED'
  cancelledAt: string
  serviceMode: RestaurantServiceMode
  tableId: string
  tableSessionId: string
  participationMode: SessionParticipationMode
  tableNumber: string
  restaurantId: string
  subtotal: number
  appliedPromotionId?: string | null
  discountAmount?: number | null
  totalPrice: number
  createdAt: string
}

export interface CustomerOrderCancellationGuardrails {
  allowedStatuses: ReadonlyArray<'PENDING'>
  organizerOnly: true
  waiterModeOnly: true
}

export const CUSTOMER_ORDER_CANCELLATION_GUARDRAILS = {
  allowedStatuses: ['PENDING'],
  organizerOnly: true,
  waiterModeOnly: true,
} as const satisfies CustomerOrderCancellationGuardrails

export type CustomerOrderErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'INVALID_TRANSITION'
  | 'ORDER_CANCELLATION_FORBIDDEN'
  | 'INTERNAL_ERROR'

export interface CustomerOrderErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: CustomerOrderErrorCode
  }
}

export const CUSTOMER_ORDER_CONTRACT_NOTES = [
  'Customer order reads and customer cancellation remain order-service-owned boundaries; user-service no longer acts as a customer order facade.',
  'GET /v1/customer/orders freezes the tab-driven customer history split used by the profile flows: active = non-terminal, history = SERVED, PAID, or CANCELLED, and all = union.',
  'GET /v1/customer/orders/active remains the single-order helper that returns the most recent non-terminal customer-visible order or order null.',
  'Customer table-session clients do not create orders through POST /v1/orders; they mark readiness on the table session, and order-service places one table order when all active shared participants are ready.',
  'Customer order summaries and details expose one table order snapshot with organizer, attached customer IDs, participant sections, participant subtotals, and table total.',
  'Customer cancellation is organizer-only, PENDING-only, and waiter-mode-only. Self-service table orders are ACCEPTED after placement and cannot be cancelled by customers.',
  'Live cancel responses follow the order-service handler payloads, including snake_case timestamps like cancelled_at where the producer still emits them.',
].join(' ')
