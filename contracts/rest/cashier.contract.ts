import type {
  AuthCashierDirectLandingOutcome,
  AuthPostLoginRolePickerOutcome,
} from './auth.contract'
import type { CanonicalErrorResponse } from './error.contract'
import type {
  AcceptedInvitationResponse,
  InvitationValidationAvailableResponse,
  InvitationValidationUnavailableResponse,
} from './invitations.contract'
import type { SessionParticipationMode } from './menu.contract'

export const CASHIER_ENDPOINTS = {
  collection: '/v1/cashier/orders',
  byId: (orderId: string) => `/v1/cashier/orders/${encodeURIComponent(orderId)}`,
  pay: (orderId: string) => `/v1/cashier/orders/${encodeURIComponent(orderId)}/pay`,
  summary: '/v1/cashier/summary',
} as const

export type CashierServiceMode = 'WAITER' | 'SELF_SERVICE'

export type CashierQueueStatus = 'SERVED' | 'READY'

export type CashierHistoryStatus = 'PAID'

export type CashierVisibleOrderStatus = CashierQueueStatus | CashierHistoryStatus

export interface CashierSessionGroupingMetadata {
  participationMode?: Extract<SessionParticipationMode, 'SHARED_ORDER'>
  organizerDisplayName?: string | null
  tableTotal?: number | null
  sessionParticipantCount?: number | null
  participantCount?: number | null
  participantSections?: ReadonlyArray<CashierTableOrderParticipantSection>
}

export interface CashierTableOrderParticipantSection {
  participantId: string
  customerId: string
  displayName: string
  role: 'ORGANIZER' | 'PARTICIPANT'
  subtotal: number
  lines: ReadonlyArray<{
    id: string
    menuItemId: string
    name: string
    quantity: number | null
    lineTotal: number | null
  }>
}

export interface CashierOrdersQuery {
  status?: 'PAID'
}

export type CashierInvitationValidationAvailableResponse =
  InvitationValidationAvailableResponse & {
    role: 'CASHIER'
  }

export type CashierInvitationValidationUnavailableResponse =
  InvitationValidationUnavailableResponse & {
    role: 'CASHIER'
  }

export type CashierInvitationValidationResponse =
  | CashierInvitationValidationAvailableResponse
  | CashierInvitationValidationUnavailableResponse

export interface CashierAcceptedInvitationResponse
  extends Omit<AcceptedInvitationResponse, 'role'> {
  role: AcceptedInvitationResponse['role'] & {
    role: 'CASHIER'
  }
}

export type CashierInvitationPostAcceptanceOutcome =
  | AuthCashierDirectLandingOutcome
  | AuthPostLoginRolePickerOutcome

export interface CashierQueueOrder extends CashierSessionGroupingMetadata {
  id: string
  status: CashierVisibleOrderStatus
  serviceMode: CashierServiceMode
  tableId: string
  tableNumber: string | null
  tableSessionId: string | null
  itemCount: number
  totalPrice: number
  paidAt: string | null
  elapsedMinutes: number | null
}

export interface CashierOrdersResponse {
  serviceMode: CashierServiceMode
  orders: ReadonlyArray<CashierQueueOrder>
  count: number
}

export interface CashierTicketExtra {
  name: string
  price: number | null
  quantity: number | null
}

export interface CashierTicketItem {
  menuItemId: string
  name: string
  quantity: number | null
  unitPrice: number | null
  extras: ReadonlyArray<CashierTicketExtra>
  notes: string
}

export interface CashierTicketResponse extends CashierSessionGroupingMetadata {
  id: string
  status: CashierVisibleOrderStatus
  serviceMode: CashierServiceMode
  tableId: string
  tableSessionId: string
  items: ReadonlyArray<CashierTicketItem>
  subtotal: number | null
  discount: number | null
  total: number | null
}

export interface CashierPayOrderRequest {
  body: {
    paid_by: string
  }
}

export interface CashierPayOrderResponse {
  id: string
  status: 'PAID'
  paid_by: string
  paid_at: string
}

export interface CashierSummaryResponse {
  awaitingPayment: number
  collectedToday: number
  totalRevenue: number
  averageOrderValue: number
}

export type CashierErrorResponse = CanonicalErrorResponse

export const CASHIER_CONTRACT_NOTES = [
  'Cashier invitation acceptance reuses the generic /v1/invitations/{token}/accept consumer contract and narrows the accepted role to CASHIER.',
  'After cashier invitation acceptance, user-service remains the only route-resolution authority: the browser continues through AUTHORITATIVE_ROUTE_RESOLUTION and lands either at /cashier for a single active CASHIER role or at /role-picker when multiple active roles exist.',
  'GET /v1/cashier/orders omits status for the current cashier queue and uses status=PAID for paid-history reads; Sprint 26 does not introduce a second history endpoint.',
  'WAITER restaurants expose SERVED orders to cashier, SELF_SERVICE restaurants expose READY orders to cashier, and both settle to PAID.',
  'POST /v1/cashier/orders/{orderId}/pay remains the canonical v0.1 whole-order settlement mutation with request body { paid_by: string }.',
  'Cashier table-order fields expose one payable table order with participant sections and table total; payment remains one whole order at a time.',
  'The authenticated cashier actor, the paid_by request field, the pay response, and downstream order.paid producer planning must stay aligned to the same cashier identity.',
  'GET /v1/cashier/summary returns deterministic zero values rather than nulls when no orders are awaiting payment or collected today.',
] as const
