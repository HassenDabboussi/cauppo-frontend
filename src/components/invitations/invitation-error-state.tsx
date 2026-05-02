import { RotateCcw, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'

import { StaffInvitationStatusBadge } from '@/components/manager/staff/staff-invitation-status-badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { InvitationValidationUnavailableResponse } from '@/contracts/rest/invitations.contract'
import type { ApiError } from '@/services/api/base-api'

type InvitationErrorStateProps = {
  error?: ApiError | null
  invitation?: InvitationValidationUnavailableResponse | null
  onRetry?: () => void
}

function getUnavailableTitle(status: InvitationValidationUnavailableResponse['status']) {
  switch (status) {
    case 'ACCEPTED':
      return 'Invitation already accepted'
    case 'CANCELLED':
      return 'Invitation cancelled'
    case 'DECLINED':
      return 'Invitation declined'
    case 'EXPIRED':
      return 'Invitation expired'
    default:
      return 'Invitation unavailable'
  }
}

export function InvitationErrorState({ error, invitation, onRetry }: InvitationErrorStateProps) {
  const title = invitation ? getUnavailableTitle(invitation.status) : 'Invitation unavailable'
  const description =
    invitation?.message ??
    error?.message ??
    'This invitation link could not be validated. Check the link or ask the restaurant owner to send a new invitation.'

  return (
    <div className='space-y-4'>
      <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
        <ShieldAlert className='h-4 w-4' aria-hidden='true' />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className='space-y-3'>
          {invitation ? <StaffInvitationStatusBadge status={invitation.status} /> : null}
          <p>{description}</p>
          {invitation ? (
            <p className='text-sm'>
              {invitation.status === 'EXPIRED'
                ? 'Invitation links stay valid for 7 days. Ask the restaurant to resend a fresh invite.'
                : invitation.status === 'DECLINED'
                  ? 'No access was created. A new invitation can still be issued if the restaurant wants to continue the handoff.'
                  : invitation.status === 'CANCELLED'
                    ? 'The restaurant cancelled this invitation before it was accepted.'
                    : 'This invitation already completed and can no longer be reused.'}
            </p>
          ) : null}
        </AlertDescription>
      </Alert>
      <div className='flex flex-col gap-3 sm:flex-row'>
        {onRetry ? (
          <Button className='h-10' type='button' variant='outline' onClick={onRetry}>
            <RotateCcw className='h-4 w-4' aria-hidden='true' />
            Try again
          </Button>
        ) : null}
        {invitation?.recoveryAction === 'SIGN_IN_TO_CONTINUE' ? (
          <Button asChild className='h-10 bg-primary text-primary-foreground hover:bg-primary/90'>
            <Link to='/login'>Sign in</Link>
          </Button>
        ) : null}
        {invitation?.recoveryAction === 'REQUEST_NEW_INVITATION' ? (
          <Button asChild className='h-10' variant='outline'>
            <Link to='/'>Return to home</Link>
          </Button>
        ) : null}
      </div>
    </div>
  )
}
