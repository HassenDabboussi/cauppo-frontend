import { Loader2, Mail } from 'lucide-react'

import { OwnerManagerStatusBadge } from '@/components/owner/owner-manager-status-badge'
import { ContentEmptyState } from '@/components/state/read-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { OwnerManagerInvitation } from '@/contracts/rest/owner.contract'

type InvitationStatusMeta = {
  lifecycleCopy: string
  isExpired: boolean
  canCancel: boolean
  canResend: boolean
  status: 'CANCELLED' | 'EXPIRED' | 'PENDING'
}

type PendingManagerInvitationsProps = {
  cancelingInvitationId?: string | null
  confirmedInvitationId?: string | null
  invitations: ReadonlyArray<OwnerManagerInvitation>
  isLoading?: boolean
  isWriteRestricted?: boolean
  onCancel?: (invitation: OwnerManagerInvitation) => void
  onResend?: (invitation: OwnerManagerInvitation) => void
  resendingInvitationId?: string | null
  title: string
}

const dateFormatter = new Intl.DateTimeFormat('en-TN', { dateStyle: 'medium' })
const dayInMilliseconds = 24 * 60 * 60 * 1000
const formatDate = (value: string) => {
  const parsed = Date.parse(value)

  if (Number.isNaN(parsed)) {
    return 'Date unavailable'
  }

  return dateFormatter.format(new Date(parsed))
}

const getInvitationStatusMeta = (
  invitation: OwnerManagerInvitation,
  now: number,
): InvitationStatusMeta => {
  const parsedExpiresAt = Date.parse(invitation.expiresAt)

  if (invitation.status === 'CANCELLED') {
    return {
      lifecycleCopy: invitation.cancelledAt
        ? `Cancelled ${formatDate(invitation.cancelledAt)}`
        : 'Cancelled invitation',
      isExpired: false,
      canCancel: false,
      canResend: true,
      status: 'CANCELLED',
    }
  }

  if (Number.isNaN(parsedExpiresAt)) {
    return {
      lifecycleCopy: 'Expiry unavailable',
      isExpired: invitation.status === 'EXPIRED',
      canCancel: invitation.status === 'PENDING',
      canResend: true,
      status: invitation.status === 'EXPIRED' ? 'EXPIRED' : 'PENDING',
    }
  }

  const formattedDate = formatDate(invitation.expiresAt)
  const isExpired = invitation.status === 'EXPIRED' || parsedExpiresAt <= now

  if (isExpired) {
    return {
      lifecycleCopy: `Expired ${formattedDate}`,
      isExpired: true,
      canCancel: false,
      canResend: true,
      status: 'EXPIRED',
    }
  }

  const daysRemaining = Math.max(1, Math.ceil((parsedExpiresAt - now) / dayInMilliseconds))

  return {
    lifecycleCopy: `In ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} (${formattedDate})`,
    isExpired: false,
    canCancel: true,
    canResend: true,
    status: 'PENDING',
  }
}

export function PendingManagerInvitations({
  cancelingInvitationId = null,
  confirmedInvitationId = null,
  invitations,
  isLoading = false,
  isWriteRestricted = false,
  onCancel,
  onResend,
  resendingInvitationId = null,
  title,
}: PendingManagerInvitationsProps) {
  if (!isLoading && invitations.length === 0) {
    return (
      <ContentEmptyState
        description='No pending or expired invitations.'
        icon={Mail}
        title='No invitations to review'
      />
    )
  }

  const now = Date.now()

  return (
    <div className='space-y-3'>
      <div className='overflow-x-auto'>
        <Table>
          <TableCaption>{title}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Lifecycle</TableHead>
              <TableHead className='text-right'>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? [
                  'pending-manager-invite-skeleton-1',
                  'pending-manager-invite-skeleton-2',
                  'pending-manager-invite-skeleton-3',
                ].map((skeletonKey) => (
                  <TableRow key={skeletonKey}>
                    <TableCell>
                      <Skeleton className='h-5 w-56 rounded-lg' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-6 w-24 rounded-full' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-5 w-40 rounded-lg' />
                    </TableCell>
                    <TableCell className='text-right'>
                      <Skeleton className='ml-auto h-9 w-32 rounded-md' />
                    </TableCell>
                  </TableRow>
                ))
              : invitations.map((invitation) => {
                  const statusMeta = getInvitationStatusMeta(invitation, now)
                  const isConfirmedInvitation =
                    confirmedInvitationId === invitation.invitationId && !statusMeta.isExpired
                  const isCanceling = cancelingInvitationId === invitation.invitationId
                  const isResending = resendingInvitationId === invitation.invitationId

                  return (
                    <TableRow
                      className={isConfirmedInvitation ? 'bg-emerald-50/60' : undefined}
                      key={invitation.invitationId}
                    >
                      <TableCell>
                        <div className='space-y-1'>
                          <p
                            className={
                              statusMeta.isExpired
                                ? 'font-medium text-muted-foreground'
                                : 'font-medium text-neutral-dark'
                            }
                          >
                            {invitation.email}
                          </p>
                          <p className='text-xs text-neutral-500'>{invitation.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <OwnerManagerStatusBadge status={statusMeta.status} />
                      </TableCell>
                      <TableCell
                        className={
                          statusMeta.isExpired
                            ? 'text-sm font-medium text-destructive'
                            : 'text-sm text-muted-foreground'
                        }
                      >
                        <div className='space-y-1'>
                          <p>{statusMeta.lifecycleCopy}</p>
                          {isConfirmedInvitation ? (
                            <p className='text-xs font-medium text-emerald-700'>
                              Fresh validity window confirmed from the latest invitation read.
                            </p>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex flex-col justify-end gap-2 sm:flex-row'>
                          {statusMeta.canCancel ? (
                            <Button
                              disabled={
                                isWriteRestricted ||
                                Boolean(resendingInvitationId) ||
                                Boolean(cancelingInvitationId)
                              }
                              onClick={() => onCancel?.(invitation)}
                              size='sm'
                              type='button'
                              variant='destructive'
                            >
                              {isCanceling ? (
                                <>
                                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                                  Cancelling...
                                </>
                              ) : (
                                'Cancel Invite'
                              )}
                            </Button>
                          ) : null}
                          {statusMeta.canResend ? (
                            <Button
                              disabled={
                                isWriteRestricted ||
                                Boolean(resendingInvitationId) ||
                                Boolean(cancelingInvitationId)
                              }
                              onClick={() => onResend?.(invitation)}
                              size='sm'
                              type='button'
                              variant='outline'
                            >
                              {isResending ? (
                                <>
                                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                                  Resending...
                                </>
                              ) : (
                                'Resend Invite'
                              )}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
          </TableBody>
        </Table>
      </div>

      <p className='text-xs text-neutral-500 sm:hidden'>
        Swipe horizontally to review every invitation column.
      </p>
    </div>
  )
}
