import { Loader2, MailPlus } from 'lucide-react'

import { StaffInvitationStatusBadge } from '@/components/manager/staff/staff-invitation-status-badge'
import { ContentEmptyState } from '@/components/state/read-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ManagerStaffInvitationLifecycle } from '@/contracts/rest/manager-staff.contract'

type StaffInvitationsTableProps = {
  cancelingInvitationId?: string | null
  invitations: ReadonlyArray<ManagerStaffInvitationLifecycle>
  onCancel?: (invitation: ManagerStaffInvitationLifecycle) => void
  onResend?: (invitation: ManagerStaffInvitationLifecycle) => void
  resendingInvitationId?: string | null
  title: string
}

const dateFormatter = new Intl.DateTimeFormat('en-TN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const roleLabels: Record<ManagerStaffInvitationLifecycle['role'], string> = {
  CASHIER: 'Cashier',
  CHEF: 'Chef',
  WAITER: 'Waiter',
}

function formatTimestamp(value: string) {
  const parsed = Date.parse(value)

  if (Number.isNaN(parsed)) {
    return 'Pending sync'
  }

  return dateFormatter.format(new Date(parsed))
}

function getLifecycleCopy(invitation: ManagerStaffInvitationLifecycle) {
  if (invitation.status === 'CANCELLED') {
    return invitation.cancelledAt
      ? `Cancelled ${formatTimestamp(invitation.cancelledAt)}`
      : 'Cancelled before acceptance'
  }

  if (invitation.status === 'DECLINED') {
    return invitation.declinedAt
      ? `Declined ${formatTimestamp(invitation.declinedAt)}`
      : 'Declined by invitee'
  }

  if (invitation.status === 'EXPIRED') {
    return `Expired after the 7-day window on ${formatTimestamp(invitation.expiresAt)}`
  }

  return `7-day window ends ${formatTimestamp(invitation.expiresAt)}`
}

export function StaffInvitationsTable({
  cancelingInvitationId = null,
  invitations,
  onCancel,
  onResend,
  resendingInvitationId = null,
  title,
}: StaffInvitationsTableProps) {
  if (invitations.length === 0) {
    return (
      <ContentEmptyState
        description='When invitations are sent, their lifecycle remains visible here until the invitee accepts, declines, or the invitation expires.'
        icon={MailPlus}
        title='No invitation rows yet'
      />
    )
  }

  return (
    <div className='overflow-x-auto'>
      <Table>
        <TableCaption>{title}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Invitee</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Lifecycle</TableHead>
            <TableHead className='text-right'>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invitations.map((invitation) => (
            <TableRow key={invitation.invitationId}>
              <TableCell>
                <div className='space-y-1'>
                  <p className='font-medium text-neutral-dark'>{invitation.name}</p>
                  <p className='text-xs text-neutral-500'>{invitation.email}</p>
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  className='border-accent/20 bg-accent/10 text-accent-foreground'
                  variant='outline'
                >
                  {roleLabels[invitation.role]}
                </Badge>
              </TableCell>
              <TableCell>
                <StaffInvitationStatusBadge status={invitation.status} />
              </TableCell>
              <TableCell className='text-sm text-neutral-600'>
                <div className='space-y-1'>
                  <p>{getLifecycleCopy(invitation)}</p>
                  <p className='text-xs text-neutral-500'>
                    Sent {formatTimestamp(invitation.createdAt)}
                  </p>
                </div>
              </TableCell>
              <TableCell className='text-right'>
                <div className='flex flex-col justify-end gap-2 sm:flex-row'>
                  {invitation.status === 'PENDING' && onCancel ? (
                    <Button
                      disabled={Boolean(cancelingInvitationId) || Boolean(resendingInvitationId)}
                      onClick={() => onCancel(invitation)}
                      size='sm'
                      type='button'
                      variant='outline'
                    >
                      {cancelingInvitationId === invitation.invitationId ? (
                        <>
                          <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                          Cancelling...
                        </>
                      ) : (
                        'Cancel'
                      )}
                    </Button>
                  ) : null}
                  {onResend ? (
                    <Button
                      disabled={Boolean(cancelingInvitationId) || Boolean(resendingInvitationId)}
                      onClick={() => onResend(invitation)}
                      size='sm'
                      type='button'
                      variant='outline'
                    >
                      {resendingInvitationId === invitation.invitationId ? (
                        <>
                          <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                          Resending...
                        </>
                      ) : (
                        'Resend'
                      )}
                    </Button>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
