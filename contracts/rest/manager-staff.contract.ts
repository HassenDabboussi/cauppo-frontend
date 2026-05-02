import type {
  CancelledInvitationResponse,
  DeclinedInvitationResponse,
  InvitationRole,
  InvitationStatus,
} from './invitations.contract'

export const MANAGER_STAFF_ENDPOINTS = {
  collection: '/v1/manager/staff',
  invitationById: (invitationId: string) => `/v1/invitations/${encodeURIComponent(invitationId)}`,
  invitationDecline: (token: string) => `/v1/invitations/${encodeURIComponent(token)}/decline`,
} as const

export type ManagerStaffRole = Extract<InvitationRole, 'WAITER' | 'CHEF' | 'CASHIER'>
export type ManagerStaffInvitationStatus = Extract<
  InvitationStatus,
  'CANCELLED' | 'DECLINED' | 'EXPIRED' | 'PENDING'
>

export interface ManagerStaffInvitationLifecycle {
  invitationId: string
  email: string
  name: string
  role: ManagerStaffRole
  contextId: string
  contextName: string
  status: ManagerStaffInvitationStatus
  expiresAt: string
  createdAt: string
  cancelledAt?: string | null
  declinedAt?: string | null
}

export interface ManagerStaffListQuery {
  restaurantId?: string
  role?: ManagerStaffRole
  invitationStatus?: 'all' | ManagerStaffInvitationStatus
  page?: number
  limit?: number
  sortBy?: 'name' | 'email' | 'role' | 'status' | 'createdAt' | 'expiresAt'
  sortOrder?: 'asc' | 'desc'
}

export interface ManagerStaffListResponse {
  invitations: ReadonlyArray<ManagerStaffInvitationLifecycle>
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNext: boolean
    hasPrevious: boolean
  }
  summary: {
    totalInvitations: number
    waitersCount: number
    chefsCount: number
    cashiersCount: number
    pendingInvitations: number
    expiredInvitations: number
    cancelledInvitations: number
    declinedInvitations: number
  }
}

export interface ManagerStaffCreateInvitationBody {
  email: string
  name: string
  role: ManagerStaffRole
}

export interface ManagerStaffInvitationReceipt extends ManagerStaffInvitationLifecycle {
  isExistingUser: boolean
}

export type ManagerStaffResendInvitationBody = ManagerStaffCreateInvitationBody
export type ManagerStaffResendInvitationReceipt = ManagerStaffInvitationReceipt
export type ManagerStaffCancelInvitationResponse = CancelledInvitationResponse
export type ManagerStaffDeclineInvitationResponse = DeclinedInvitationResponse

export const MANAGER_STAFF_INVITATION_CONTRACT_NOTES = [
  'Managers may invite WAITER, CHEF, or CASHIER staff for their selected restaurant only.',
  'Managers must not invite MANAGER or OWNER roles; owner-to-manager handoff remains owner-scoped.',
  'Sprint 23 keeps manager staffing visibility scoped to invitation lifecycle rows only; roster activation remains out of scope.',
  'Resend creates a fresh pending invitation and preserves terminal lifecycle history for expired, cancelled, declined, or accepted rows.',
  'The shared /invitation/{token} landing remains the captured-link validation and readiness entry for manager-issued staff invitations.',
] as const
