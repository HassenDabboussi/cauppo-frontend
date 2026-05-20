import type {
  ManagerStaffCancelInvitationResponse,
  ManagerStaffCreateInvitationBody,
  ManagerStaffDeclineInvitationResponse,
  ManagerStaffInvitationReceipt,
  ManagerStaffListResponse,
  ManagerStaffMember,
  ManagerStaffResendInvitationReceipt,
} from '@/contracts/rest/manager-staff.contract'
import {
  MANAGER_STAFF_ENDPOINTS,
  MANAGER_STAFF_INVITATION_CONTRACT_NOTES,
} from '@/contracts/rest/manager-staff.contract'
import { describe, expect, it } from 'vitest'

const createInvitationBody = {
  email: 'staff.invited@cauppo.test',
  name: 'Invited Staff Member',
  role: 'WAITER',
} satisfies ManagerStaffCreateInvitationBody

const pendingInvitation = {
  invitationId: 'staff-invitation-001',
  email: createInvitationBody.email,
  name: createInvitationBody.name,
  role: createInvitationBody.role,
  contextId: 'rest-test-001',
  contextName: 'Spizzala',
  status: 'PENDING',
  expiresAt: '2026-05-05T10:00:00.000Z',
  createdAt: '2026-04-28T10:00:00.000Z',
  isExistingUser: false,
} satisfies ManagerStaffInvitationReceipt

const cancelledInvitation = {
  invitationId: 'staff-invitation-002',
  email: 'staff.cancelled@cauppo.test',
  name: 'Cancelled Staff Member',
  role: 'CHEF',
  contextId: 'rest-test-001',
  contextName: 'Spizzala',
  status: 'CANCELLED',
  expiresAt: '2026-05-05T10:00:00.000Z',
  createdAt: '2026-04-28T10:01:00.000Z',
  cancelledAt: '2026-04-28T10:02:00.000Z',
}

const staffListResponse = {
  staff: [
    {
      id: 'staff-001',
      userId: 'user-001',
      roleId: 'role-001',
      name: 'Alice Active',
      email: 'alice.active@cauppo.test',
      role: 'WAITER',
      status: 'ACTIVE',
      isActive: true,
      hireDate: '2026-03-01',
      employmentType: 'FULL_TIME',
      availability: {
        monday: ['09:00-17:00'],
      },
      skills: ['floor-service'],
      invitation: null,
      createdAt: '2026-03-01T10:00:00.000Z',
      updatedAt: '2026-04-28T10:00:00.000Z',
      lastLoginAt: '2026-04-28T08:00:00.000Z',
    } satisfies ManagerStaffMember,
  ],
  invitations: [pendingInvitation, cancelledInvitation],
  pagination: {
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
  summary: {
    totalActive: 1,
    totalInactive: 0,
    totalPending: 0,
    waitersCount: 1,
    chefsCount: 0,
    cashiersCount: 0,
    pendingInvitations: 1,
    expiredInvitations: 0,
    cancelledInvitations: 1,
    declinedInvitations: 0,
  },
} satisfies ManagerStaffListResponse

const resendReceipt = {
  ...pendingInvitation,
  invitationId: 'staff-invitation-003',
  expiresAt: '2026-05-06T10:00:00.000Z',
  createdAt: '2026-04-29T10:00:00.000Z',
} satisfies ManagerStaffResendInvitationReceipt

const cancelResponse = {
  invitationId: pendingInvitation.invitationId,
  status: 'CANCELLED',
  cancelledAt: '2026-04-28T10:03:00.000Z',
} satisfies ManagerStaffCancelInvitationResponse

const declineResponse = {
  message: 'Invitation declined',
  invitationId: pendingInvitation.invitationId,
  status: 'DECLINED',
} satisfies ManagerStaffDeclineInvitationResponse

describe('manager staff invitation consumer contract', () => {
  it('defines manager-scoped staff invitation, roster, resend, cancel, and decline payloads', () => {
    expect(MANAGER_STAFF_ENDPOINTS.collection).toBe('/v1/manager/staff')
    expect(MANAGER_STAFF_ENDPOINTS.invitationById('invitation-1')).toBe(
      '/v1/invitations/invitation-1',
    )
    expect(MANAGER_STAFF_ENDPOINTS.invitationDecline('token-1')).toBe(
      '/v1/invitations/token-1/decline',
    )
    expect(createInvitationBody.role).toBe('WAITER')
    expect(pendingInvitation.status).toBe('PENDING')
    expect(resendReceipt.expiresAt).not.toBe(pendingInvitation.expiresAt)
    expect(cancelResponse.status).toBe('CANCELLED')
    expect(declineResponse.status).toBe('DECLINED')
  })

  it('keeps roster rows and invitation lifecycle rows distinct', () => {
    expect(staffListResponse.staff).toHaveLength(1)
    expect(staffListResponse.staff[0]?.status).toBe('ACTIVE')
    expect(staffListResponse.invitations).toHaveLength(2)
    expect(staffListResponse.invitations.map((invitation) => invitation.status)).toEqual([
      'PENDING',
      'CANCELLED',
    ])
    expect(staffListResponse.summary.totalActive).toBe(1)
    expect(staffListResponse.summary.pendingInvitations).toBe(1)
    expect(staffListResponse.summary.cancelledInvitations).toBe(1)
  })

  it('documents manager staff invitation scope-correction constraints', () => {
    expect(MANAGER_STAFF_INVITATION_CONTRACT_NOTES).toContain(
      'Managers must not invite MANAGER or OWNER roles; owner-to-manager handoff remains owner-scoped.',
    )
    expect(MANAGER_STAFF_INVITATION_CONTRACT_NOTES).toContain(
      'The manager staff workspace includes assignment-backed roster rows in `staff[]` and separate invitation lifecycle rows in `invitations[]`.',
    )
    expect(JSON.stringify(MANAGER_STAFF_INVITATION_CONTRACT_NOTES)).not.toContain('/select-role')
  })
})
