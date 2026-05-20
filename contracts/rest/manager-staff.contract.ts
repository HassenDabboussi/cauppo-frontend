import type {
  CancelledInvitationResponse,
  DeclinedInvitationResponse,
  InvitationRole,
  InvitationStatus,
} from './invitations.contract'

export const MANAGER_STAFF_ENDPOINTS = {
  collection: '/v1/manager/staff',
  byId: (staffId: string) => `/v1/manager/staff/${encodeURIComponent(staffId)}`,
  statusById: (staffId: string) =>
    `/v1/manager/staff/${encodeURIComponent(staffId)}/status`,
  profileById: (staffId: string) =>
    `/v1/manager/staff/${encodeURIComponent(staffId)}/profile`,
  invitationById: (invitationId: string) =>
    `/v1/invitations/${encodeURIComponent(invitationId)}`,
  invitationDecline: (token: string) =>
    `/v1/invitations/${encodeURIComponent(token)}/decline`,
} as const

export type ManagerStaffRole = Extract<
  InvitationRole,
  'WAITER' | 'CHEF' | 'CASHIER'
>
export type ManagerStaffInvitationStatus = Extract<
  InvitationStatus,
  'CANCELLED' | 'DECLINED' | 'EXPIRED' | 'PENDING'
>
export type ManagerStaffStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING'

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

export interface ManagerStaffMember {
  id: string
  userId: string | null
  roleId: string | null
  name: string
  email: string
  role: ManagerStaffRole
  status: ManagerStaffStatus
  isActive: boolean
  hireDate: string | null
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | null
  availability?: Record<string, string[]> | null
  skills?: string[] | null
  invitation?: ManagerStaffInvitationLifecycle | null
  createdAt: string
  updatedAt: string
  lastLoginAt: string | null
}

export interface ManagerStaffListQuery {
  restaurantId?: string
  role?: ManagerStaffRole
  status?: 'all' | ManagerStaffStatus
  invitationStatus?: 'all' | ManagerStaffInvitationStatus
  page?: number
  limit?: number
  sortBy?:
    | 'name'
    | 'email'
    | 'role'
    | 'status'
    | 'hireDate'
    | 'createdAt'
    | 'updatedAt'
    | 'lastLoginAt'
  sortOrder?: 'asc' | 'desc'
}

export interface ManagerStaffListResponse {
  staff: ReadonlyArray<ManagerStaffMember>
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
    totalActive: number
    totalInactive: number
    totalPending: number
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

export interface ManagerStaffInvitationReceipt
  extends ManagerStaffInvitationLifecycle {
  isExistingUser: boolean
}

export interface ManagerStaffUpdateBody {
  name?: string
  role?: ManagerStaffRole
}

export type ManagerStaffUpdateResponse = Pick<
  ManagerStaffMember,
  | 'id'
  | 'userId'
  | 'roleId'
  | 'name'
  | 'email'
  | 'role'
  | 'isActive'
  | 'createdAt'
  | 'updatedAt'
  | 'lastLoginAt'
> & {
  restaurantId: string
}

export interface ManagerStaffStatusUpdateBody {
  isActive: boolean
}

export type ManagerStaffStatusUpdateResponse = ManagerStaffUpdateResponse

export interface ManagerStaffDeleteResponse {
  id: string
  userId: string | null
  roleId: string | null
  role: ManagerStaffRole
  restaurantId: string
  isActive: boolean
  deactivatedAt: string
  message: string
}

export type ManagerStaffResendInvitationBody = ManagerStaffCreateInvitationBody
export type ManagerStaffResendInvitationReceipt = ManagerStaffInvitationReceipt
export type ManagerStaffCancelInvitationResponse = CancelledInvitationResponse
export type ManagerStaffDeclineInvitationResponse = DeclinedInvitationResponse

export const MANAGER_STAFF_INVITATION_CONTRACT_NOTES = [
  'Managers may invite WAITER, CHEF, or CASHIER staff for their selected restaurant only.',
  'Managers must not invite MANAGER or OWNER roles; owner-to-manager handoff remains owner-scoped.',
  'The manager staff workspace includes assignment-backed roster rows in `staff[]` and separate invitation lifecycle rows in `invitations[]`.',
  'Pending invitations may appear as roster-facing `PENDING` rows without claiming that an assignment-backed staff profile already exists.',
  'Manager staff email edits remain out of scope until a safe Zitadel-backed identity sync flow exists; unsupported email edits must fail closed.',
  'The shared /invitation/{token} landing remains the captured-link validation and readiness entry for manager-issued staff invitations.',
] as const
