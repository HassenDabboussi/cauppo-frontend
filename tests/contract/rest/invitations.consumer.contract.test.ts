import type {
  AcceptedInvitationResponse,
  CancelledInvitationResponse,
  CreateInvitationResponse,
  DeclinedInvitationResponse,
  InvitationEmailContract,
  InvitationErrorResponse,
  InvitationListResponse,
  InvitationValidationResponse,
} from '@/contracts/rest/invitations.contract'
import {
  INVITATION_CONTRACT_NOTES,
  INVITATION_ENDPOINTS,
} from '@/contracts/rest/invitations.contract'
import { describe, expect, it } from 'vitest'

const validationResponse = {
  isValid: true,
  status: 'PENDING',
  email: 'manager@example.com',
  name: 'Leila Mansouri',
  role: 'MANAGER',
  contextId: 'rest-test-001',
  invitedBy: 'owner-test-001',
  invitedByName: 'Test Owner',
  expiresAt: '2026-05-05T00:00:00.000Z',
  userExists: false,
} satisfies InvitationValidationResponse

const cancelledValidationResponse = {
  isValid: false,
  status: 'CANCELLED',
  email: validationResponse.email,
  name: validationResponse.name,
  role: validationResponse.role,
  contextId: validationResponse.contextId,
  invitedBy: validationResponse.invitedBy,
  expiresAt: validationResponse.expiresAt,
  userExists: validationResponse.userExists,
  message: 'This invitation was cancelled. Ask the restaurant owner to send a new invitation.',
  recoveryAction: 'REQUEST_NEW_INVITATION',
} satisfies InvitationValidationResponse

const createResponse = {
  invitationId: 'invitation-test-001',
  email: 'staff@example.com',
  name: 'Nour Hamdi',
  role: 'WAITER',
  contextId: 'rest-test-001',
  status: 'PENDING',
  expiresAt: '2026-05-05T00:00:00.000Z',
  createdAt: '2026-04-28T10:00:00.000Z',
  invitedBy: 'manager-test-001',
  isExistingUser: false,
} satisfies CreateInvitationResponse

const listResponse = {
  invitations: [
    createResponse,
    {
      invitationId: 'invitation-test-002',
      email: createResponse.email,
      name: createResponse.name,
      role: 'CHEF',
      contextId: createResponse.contextId,
      status: 'PENDING',
      expiresAt: '2026-05-05T00:00:00.000Z',
      createdAt: '2026-04-28T10:01:00.000Z',
    },
  ],
  pagination: {
    total: 2,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
} satisfies InvitationListResponse

const acceptedResponse = {
  message: 'Invitation accepted successfully',
  user: {
    id: 'user-test-001',
    name: 'Leila Mansouri',
    email: validationResponse.email,
    username: 'leila_mansouri',
  },
  role: {
    roleId: 'role-manager-rest-test-001',
    role: 'MANAGER',
    contextId: validationResponse.contextId,
    contextName: 'Spizzala',
  },
  isNewUser: true,
  continuation: {
    authority: 'USER_SERVICE',
    nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
  },
} satisfies AcceptedInvitationResponse

const declinedResponse = {
  message: 'Invitation declined',
  invitationId: createResponse.invitationId,
  status: 'DECLINED',
} satisfies DeclinedInvitationResponse

const cancelledResponse = {
  invitationId: createResponse.invitationId,
  status: 'CANCELLED',
  cancelledAt: '2026-04-28T10:02:00.000Z',
} satisfies CancelledInvitationResponse

const emailContract = {
  channel: 'mailpit',
  to: validationResponse.email,
  subject: 'You have been invited to Cauppo',
  invitationUrl: 'http://localhost:5173/invitation/invitation-token-001',
  token: 'invitation-token-001',
  role: validationResponse.role,
  contextId: validationResponse.contextId,
  expiresAt: validationResponse.expiresAt,
} satisfies InvitationEmailContract

const forbiddenError = {
  error: {
    code: 'FORBIDDEN',
    message: 'Invitation email does not match authenticated invitee',
  },
  traceId: 'trace-invitation-403-001',
  timestamp: '2026-04-28T10:03:00.000Z',
  path: INVITATION_ENDPOINTS.accept('invitation-token-001'),
} satisfies InvitationErrorResponse

describe('frontend invitation lifecycle consumer contract', () => {
  it('accepts validation, list, decline, cancel, and canonical error payloads', () => {
    expect(validationResponse).toMatchObject({
      isValid: true,
      status: 'PENDING',
      role: 'MANAGER',
      contextId: expect.any(String),
      expiresAt: expect.any(String),
    })
    expect(cancelledValidationResponse).toMatchObject({
      isValid: false,
      status: 'CANCELLED',
      recoveryAction: 'REQUEST_NEW_INVITATION',
    })
    expect(listResponse.invitations).toHaveLength(2)
    expect(listResponse.invitations.map((invitation) => invitation.role)).toEqual([
      'WAITER',
      'CHEF',
    ])
    expect(declinedResponse.status).toBe('DECLINED')
    expect(cancelledResponse.status).toBe('CANCELLED')
    expect(forbiddenError.error.code).toBe('FORBIDDEN')
  })

  it('documents user-service-owned accepted-invite continuation before destination resolution', () => {
    expect(acceptedResponse.continuation).toEqual({
      authority: 'USER_SERVICE',
      nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
    })
    expect(INVITATION_CONTRACT_NOTES).toContain(
      'Accepted-invite continuation is user-service-owned and triggers authoritative route resolution before any destination is chosen.',
    )
    expect(JSON.stringify(acceptedResponse)).not.toContain('/select-role')
  })

  it('requires Mailpit invitation links to use the current /invitation/{token} route', () => {
    expect(emailContract.channel).toBe('mailpit')
    expect(emailContract.invitationUrl).toContain('/invitation/')
    expect(emailContract.invitationUrl).not.toContain('/invite/')
    expect(emailContract.invitationUrl).not.toContain('/select-role')
  })
})
