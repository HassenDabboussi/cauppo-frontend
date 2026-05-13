import type { CanonicalErrorResponse } from './error.contract'
import type {
  TableSessionClosureReason,
  SessionOrderStatus,
  SessionParticipationMode,
  TableSessionParticipantRole,
  TableSessionStatus,
} from './menu.contract'

export const CUSTOMER_SESSION_ENDPOINTS = {
  active: '/v1/customer/table-sessions/active',
  collection: '/v1/customer/table-sessions',
  byId: (tableSessionId: string) =>
    `/v1/customer/table-sessions/${encodeURIComponent(tableSessionId)}`,
  participants: (tableSessionId: string) =>
    `/v1/customer/table-sessions/${encodeURIComponent(tableSessionId)}/participants`,
  readiness: (tableSessionId: string) =>
    `/v1/customer/table-sessions/${encodeURIComponent(tableSessionId)}/readiness`,
} as const

export const CUSTOMER_SESSION_PARTICIPATION_MODES = ['SHARED_ORDER', 'BROWSE_ONLY'] as const

export type CustomerSessionParticipationMode = SessionParticipationMode

export interface GetActiveCustomerSessionRequest {
  query: {
    tableId: string
  }
}

export interface CustomerActiveTableSessionOrganizer {
  userId: string
  name: string
}

export interface CustomerActiveTableSessionSummary {
  id: string
  tableId: string
  tableNumber: string
  restaurantId: string
  status: Extract<TableSessionStatus, 'ACTIVE'>
  participantCount: number
  organizer: CustomerActiveTableSessionOrganizer
  allowedModes: ReadonlyArray<CustomerSessionParticipationMode>
  createdAt?: string
  lastActivityAt?: string
  completedAt?: string | null
  cancelledAt?: string | null
  closureReason?: TableSessionClosureReason | null
}

export interface GetActiveCustomerSessionWithoutSessionSuccessResponse {
  tableSession: null
  allowedModes: ReadonlyArray<CustomerSessionParticipationMode>
}

export interface GetActiveCustomerSessionWithSessionSuccessResponse {
  tableSession: CustomerActiveTableSessionSummary
}

export type GetActiveCustomerSessionSuccessResponse =
  | GetActiveCustomerSessionWithoutSessionSuccessResponse
  | GetActiveCustomerSessionWithSessionSuccessResponse

export interface CreateCustomerSessionRequest {
  body: {
    tableId: string
    participationMode: 'SHARED_ORDER'
  }
}

export interface CustomerSessionParticipantSummary {
  id: string
  role: TableSessionParticipantRole
  participationMode: CustomerSessionParticipationMode
}

export interface CreateCustomerSessionSuccessResponse {
  tableSession: {
    id: string
    tableId: string
    status: Extract<TableSessionStatus, 'ACTIVE'>
    participantCount: number
    createdAt?: string
    lastActivityAt?: string
  }
  participant: CustomerSessionParticipantSummary & {
    role: 'ORGANIZER'
    participationMode: 'SHARED_ORDER'
  }
}

export interface JoinCustomerSessionRequest {
  params: {
    tableSessionId: string
  }
  body: {
    participationMode: Extract<CustomerSessionParticipationMode, 'SHARED_ORDER' | 'BROWSE_ONLY'>
  }
}

export interface JoinCustomerSessionSuccessResponse {
  tableSession: {
    id: string
    status: TableSessionStatus
    participantCount: number
    lastActivityAt?: string
  }
  participant: CustomerSessionParticipantSummary & {
    role: 'PARTICIPANT'
  }
}

export interface GetCustomerSessionRequest {
  params: {
    tableSessionId: string
  }
}

export interface CustomerSharedCartLineSummary {
  id: string
  menuItemId: string
  menuItemName?: string
  quantity: number
  notes?: string | null
  selectedExtras?: ReadonlyArray<string>
  lineTotal: number
  ownerParticipantId: string
  canEdit: boolean
  canRemove: boolean
}

export interface CustomerSharedCartParticipantSection {
  participantId: string
  customerId: string
  displayName: string
  role: TableSessionParticipantRole
  ready: boolean
  subtotal: number
  lines: ReadonlyArray<CustomerSharedCartLineSummary>
}

export interface CustomerSharedCartSnapshot {
  participants: ReadonlyArray<CustomerSharedCartParticipantSection>
  tableTotal: number
}

export interface CustomerPlacedTableOrderSummary {
  id: string
  status: SessionOrderStatus
  totalPrice: number
  participantSections: ReadonlyArray<CustomerSharedCartParticipantSection>
  confirmationPath?: string
}

export interface GetCustomerSessionSuccessResponse {
  tableSession: {
    id: string
    tableId: string
    tableNumber: string
    status: TableSessionStatus
    participantCount: number
    myParticipationMode: CustomerSessionParticipationMode
    createdAt?: string
    lastActivityAt?: string
    completedAt?: string | null
    cancelledAt?: string | null
    closureReason?: TableSessionClosureReason | null
  }
  sharedCart: CustomerSharedCartSnapshot
  placedOrder: CustomerPlacedTableOrderSummary | null
}

export interface UpdateCustomerSessionReadinessRequest {
  params: {
    tableSessionId: string
  }
  body: {
    ready: boolean
  }
}

export interface UpdateCustomerSessionReadinessSuccessResponse {
  tableSessionId: string
  participantId: string
  ready: boolean
  placedOrder: CustomerPlacedTableOrderSummary | null
}

export type CustomerSessionErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'TABLE_NOT_FOUND'
  | 'TABLE_SESSION_NOT_FOUND'
  | 'TABLE_SESSION_ALREADY_ACTIVE'
  | 'TABLE_SESSION_CLOSED'
  | 'SESSION_ALREADY_JOINED'
  | 'PARTICIPATION_MODE_BLOCKED'
  | 'INTERNAL_ERROR'
  | 'UPSTREAM_ERROR'

export interface CustomerSessionErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: CustomerSessionErrorCode
  }
}

export const CUSTOMER_SESSION_CONTRACT_NOTES = [
  'GET /v1/customer/table-sessions/active freezes two response branches: tableSession null plus top-level allowedModes when no active ordering round exists, or a populated tableSession summary with nested allowedModes when one does.',
  'POST /v1/customer/table-sessions is the first-diner shared ordering-round mutation and only accepts participationMode SHARED_ORDER.',
  'POST /v1/customer/table-sessions/{tableSessionId}/participants accepts SHARED_ORDER or BROWSE_ONLY for the one-time later-diner participation prompt and returns the canonical participantCount snapshot.',
  'GET /v1/customer/table-sessions/{tableSessionId} carries myParticipationMode, sharedCart participant sections, readiness state, table total, and placedOrder when the table order already exists.',
  'POST /v1/customer/table-sessions/{tableSessionId}/readiness marks the caller ready or not ready; the final active shared participant to become ready receives placedOrder and confirmationPath.',
  'Lifecycle fields such as createdAt, lastActivityAt, completedAt, cancelledAt, and closureReason let clients distinguish active, completed, cancelled, and expired ordering rounds without adding local route authority.',
  'Customer session reads stay aligned to order-service; the frontend must not synthesize shared-cart ownership, readiness, or placed table-order authority locally.',
].join(' ')
