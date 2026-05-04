import { CalendarClock, Mail, ShieldCheck, Store, UserRound } from 'lucide-react'

import { StaffInvitationStatusBadge } from '@/components/manager/staff/staff-invitation-status-badge'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import type { InvitationValidationResponse } from '@/contracts/rest/invitations.contract'

type InvitationContextCardProps = {
  invitation: InvitationValidationResponse
}

const invitationDateFormatter = new Intl.DateTimeFormat('en-TN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatInvitationDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Pending confirmation'
  }

  return invitationDateFormatter.format(date)
}

function formatRoleLabel(role: string) {
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase()
}

function getRestaurantScopeLabel(invitation: InvitationValidationResponse) {
  const contextName = invitation.contextName?.trim()

  if (contextName) {
    return contextName
  }

  return 'Assigned restaurant'
}

function getInvitedByLabel(invitation: InvitationValidationResponse) {
  const inviterName = invitation.invitedByName?.trim()

  if (inviterName) {
    return inviterName
  }

  return invitation.invitedBy
}

function getValidityMessage(invitation: InvitationValidationResponse) {
  if (!invitation.isValid) {
    switch (invitation.status) {
      case 'ACCEPTED':
        return 'This invitation already completed the 7-day handoff.'
      case 'CANCELLED':
        return 'The manager cancelled this invitation before acceptance.'
      case 'DECLINED':
        return 'The invitee declined this invitation and no access was granted.'
      case 'EXPIRED':
        return 'The 7-day validity window ended before acceptance completed.'
    }
  }

  return 'Invitations stay valid for 7 days and must be accepted with the invited email.'
}

export function InvitationContextCard({ invitation }: InvitationContextCardProps) {
  return (
    <Card className='rounded-2xl border-border bg-surface/95 shadow-sm'>
      <CardHeader className='space-y-3 p-5 sm:p-6'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div className='space-y-1'>
            <Badge className='border-primary/15 bg-primary/10 text-primary' variant='secondary'>
              {formatRoleLabel(invitation.role)} invitation
            </Badge>
            <CardTitle className='text-lg text-neutral-dark'>{invitation.name}</CardTitle>
          </div>
          <StaffInvitationStatusBadge status={invitation.status} />
        </div>
      </CardHeader>
      <CardContent className='space-y-4 px-5 pb-5 sm:px-6 sm:pb-6'>
        <p className='text-sm leading-relaxed text-neutral-600'>{getValidityMessage(invitation)}</p>
        <Separator />
        <dl className='grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3'>
          <div className='flex gap-3'>
            <Mail className='mt-0.5 h-4 w-4 shrink-0 text-primary' aria-hidden='true' />
            <div>
              <dt className='font-medium text-neutral-dark'>Invitee email</dt>
              <dd className='wrap-break-word text-muted-foreground'>{invitation.email}</dd>
            </div>
          </div>
          <div className='flex gap-3'>
            <Store className='mt-0.5 h-4 w-4 shrink-0 text-primary' aria-hidden='true' />
            <div>
              <dt className='font-medium text-neutral-dark'>Restaurant scope</dt>
              <dd className='wrap-break-word text-muted-foreground'>
                {getRestaurantScopeLabel(invitation)}
              </dd>
            </div>
          </div>
          <div className='flex gap-3'>
            <ShieldCheck className='mt-0.5 h-4 w-4 shrink-0 text-primary' aria-hidden='true' />
            <div>
              <dt className='font-medium text-neutral-dark'>Offered access</dt>
              <dd className='text-muted-foreground'>{formatRoleLabel(invitation.role)}</dd>
            </div>
          </div>
          <div className='flex gap-3'>
            <UserRound className='mt-0.5 h-4 w-4 shrink-0 text-primary' aria-hidden='true' />
            <div>
              <dt className='font-medium text-neutral-dark'>Invited by</dt>
              <dd className='text-muted-foreground'>{getInvitedByLabel(invitation)}</dd>
            </div>
          </div>
          <div className='flex gap-3'>
            <CalendarClock className='mt-0.5 h-4 w-4 shrink-0 text-primary' aria-hidden='true' />
            <div>
              <dt className='font-medium text-neutral-dark'>Valid until</dt>
              <dd className='text-muted-foreground'>
                {formatInvitationDate(invitation.expiresAt)}
              </dd>
            </div>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}
