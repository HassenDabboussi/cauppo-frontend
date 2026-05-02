import type { CanonicalErrorResponse } from './error.contract'

export const INVITATION_ENDPOINTS = {
  accept: (token: string) => `/v1/invitations/${encodeURIComponent(token)}/accept`,
  byId: (invitationId: string) => `/v1/invitations/${encodeURIComponent(invitationId)}`,
  collection: '/v1/invitations',
  decline: (token: string) => `/v1/invitations/${encodeURIComponent(token)}/decline`,
  validate: (token: string) => `/v1/invitations/${encodeURIComponent(token)}/validate`,
} as const

export type InvitationRole = 'WAITER' | 'CHEF' | 'CASHIER' | 'MANAGER'

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED'

export interface InvitationValidationAvailableResponse {
  isValid: true
  status: 'PENDING'
  email: string
  name: string
  role: InvitationRole
  contextId: string
  contextName?: string | null
  invitedBy: string
  invitedByName?: string | null
  expiresAt: string
  userExists: boolean
}

export interface InvitationValidationUnavailableResponse {
  isValid: false
  status: Exclude<InvitationStatus, 'PENDING'>
  email: string
  name: string
  role: InvitationRole
  contextId: string
  contextName?: string | null
  invitedBy: string
  invitedByName?: string | null
  expiresAt: string
  userExists: boolean
  message: string
  recoveryAction: 'REQUEST_NEW_INVITATION' | 'SIGN_IN_TO_CONTINUE'
}

export type InvitationValidationResponse =
  | InvitationValidationAvailableResponse
  | InvitationValidationUnavailableResponse

export interface InvitationListItem {
  invitationId: string
  email: string
  name: string
  role: InvitationRole
  contextId: string
  status: InvitationStatus
  expiresAt: string
  createdAt: string
}

export interface InvitationPagination {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

export interface InvitationListResponse {
  invitations: ReadonlyArray<InvitationListItem>
  pagination: InvitationPagination
}

export interface CreateInvitationBody {
  email: string
  name: string
  role: InvitationRole
  contextId: string
}

export interface CreateInvitationResponse extends InvitationListItem {
  invitedBy: string
  isExistingUser: boolean
}

export interface AcceptedInvitationResponse {
  message: string
  user: {
    id: string
    name: string
    email: string
    username: string
  }
  role: {
    roleId: string
    role: InvitationRole
    contextId: string
    contextName: string
  }
  isNewUser: boolean
  continuation: {
    authority: 'USER_SERVICE'
    nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION'
  }
}

export interface DeclinedInvitationResponse {
  message: string
  invitationId: string
  status: 'DECLINED'
}

export interface CancelledInvitationResponse {
  invitationId: string
  status: 'CANCELLED'
  cancelledAt: string
}

export interface InvitationEmailContract {
  channel: 'mailpit'
  to: string
  subject: string
  invitationUrl: `http${'s' | ''}://${string}/invitation/${string}`
  token: string
  role: InvitationRole
  contextId: string
  expiresAt: string
}

export type InvitationErrorResponse = CanonicalErrorResponse

export const INVITATION_CONTRACT_NOTES = [
  'Only one PENDING invitation may exist per email plus restaurant context plus offered role.',
  'Different offered roles for the same email and restaurant are distinct invitation handoffs.',
  'Accepted-invite continuation is user-service-owned and triggers authoritative route resolution before any destination is chosen.',
  'Mailpit invitation links use /invitation/{token} and never legacy /invite/{token} or /select-role hints.',
] as const
