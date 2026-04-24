import { Loader2, Mail } from 'lucide-react'

import { ContentEmptyState } from '@/components/state/read-state'
import { Badge } from '@/components/ui/badge'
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
  badgeClassName?: string
  expiresCopy: string
  isExpired: boolean
  status: 'EXPIRED' | 'PENDING'
}

type PendingManagerInvitationsProps = {
  confirmedInvitationId?: string | null
  invitations: ReadonlyArray<OwnerManagerInvitation>
  isLoading?: boolean
  isWriteRestricted?: boolean
  onResend?: (invitation: OwnerManagerInvitation) => void
  resendingInvitationId?: string | null
  title: string
}

const dateFormatter = new Intl.DateTimeFormat('en-TN', { dateStyle: 'medium' })
const dayInMilliseconds = 24 * 60 * 60 * 1000
const expiredBadgeClassName = 'border-destructive/20 bg-destructive/10 text-destructive'
const pendingBadgeClassName = 'border-amber-200 bg-amber-50 text-amber-800'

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

  if (Number.isNaN(parsedExpiresAt)) {
    return {
      expiresCopy: 'Expiry unavailable',
      isExpired: invitation.status === 'EXPIRED',
      status: invitation.status === 'EXPIRED' ? 'EXPIRED' : 'PENDING',
    }
  }

  const formattedDate = formatDate(invitation.expiresAt)
  const isExpired = invitation.status === 'EXPIRED' || parsedExpiresAt <= now

  if (isExpired) {
    return {
      badgeClassName: expiredBadgeClassName,
      expiresCopy: `Expired ${formattedDate}`,
      isExpired: true,
      status: 'EXPIRED',
    }
  }

  const daysRemaining = Math.max(1, Math.ceil((parsedExpiresAt - now) / dayInMilliseconds))

  return {
    badgeClassName: pendingBadgeClassName,
    expiresCopy: `In ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} (${formattedDate})`,
    isExpired: false,
    status: 'PENDING',
  }
}

export function PendingManagerInvitations({
  confirmedInvitationId = null,
  invitations,
  isLoading = false,
  isWriteRestricted = false,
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
              <TableHead>Expires</TableHead>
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
                        <Badge className={statusMeta.badgeClassName} variant='outline'>
                          {statusMeta.status}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={
                          statusMeta.isExpired
                            ? 'text-sm font-medium text-destructive'
                            : 'text-sm text-muted-foreground'
                        }
                      >
                        <div className='space-y-1'>
                          <p>{statusMeta.expiresCopy}</p>
                          {isConfirmedInvitation ? (
                            <p className='text-xs font-medium text-emerald-700'>
                              Fresh validity window confirmed from the latest invitation read.
                            </p>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className='text-right'>
                        <Button
                          disabled={isWriteRestricted || Boolean(resendingInvitationId)}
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
