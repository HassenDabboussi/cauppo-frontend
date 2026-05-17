import { ArrowRight, LogIn, UserPlus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { StaffInvitationStatusBadge } from '@/components/manager/staff/staff-invitation-status-badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { InvitationValidationAvailableResponse } from '@/contracts/rest/invitations.contract'
type InvitationAuthAction = {
  label: string
  to: string
  state?: {
    returnToPath?: string
  }
}

type InvitationAuthChoiceProps = {
  invitation: InvitationValidationAvailableResponse
  primaryAction: InvitationAuthAction
  primaryVariant?: 'default' | 'outline'
  secondaryAction: InvitationAuthAction
  title: string
}

export function InvitationAuthChoice({
  invitation,
  primaryAction,
  primaryVariant = 'default',
  secondaryAction,
  title,
}: InvitationAuthChoiceProps) {
  return (
    <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
      <CardHeader className='space-y-4 p-6'>
        <div className='flex flex-wrap items-center gap-2'>
          <StaffInvitationStatusBadge status={invitation.status} />
          <Badge className='border-accent/20 bg-accent/10 text-accent-foreground' variant='outline'>
            7-day validity window
          </Badge>
        </div>
        <div className='space-y-2'>
          <CardTitle className='text-xl text-neutral-dark'>{title}</CardTitle>
          <CardDescription className='leading-relaxed text-neutral-500'>
            Continue with the invited email so the restaurant-scoped invitation can complete on the
            approved auth boundary.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className='space-y-4 px-6 pb-6'>
        <Alert className='border-accent/30 bg-accent/10 text-accent-foreground'>
          <AlertTitle>Choose the right continuation</AlertTitle>
          <AlertDescription>
            {invitation.userExists
              ? 'Sign in with the invited account, review the offered role, then accept it explicitly. If the invited person does not have an account after all, switch to the new-account path.'
              : 'New accounts complete onboarding here, then Cauppo returns to the invitation already signed in so user-service can apply the role grant. Existing accounts can skip straight to the acceptance path.'}
          </AlertDescription>
        </Alert>
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          <Button
            asChild
            className={
              primaryVariant === 'default'
                ? 'h-11 bg-primary text-primary-foreground hover:bg-primary/90'
                : 'h-11'
            }
            variant={primaryVariant === 'default' ? 'default' : 'outline'}
          >
            <Link state={primaryAction.state} to={primaryAction.to}>
              {invitation.userExists ? (
                <LogIn className='h-4 w-4' aria-hidden='true' />
              ) : (
                <UserPlus className='h-4 w-4' aria-hidden='true' />
              )}
              {primaryAction.label}
              <ArrowRight className='h-4 w-4' aria-hidden='true' />
            </Link>
          </Button>
          <Button asChild className='h-11' variant='outline'>
            <Link state={secondaryAction.state} to={secondaryAction.to}>
              {invitation.userExists ? (
                <UserPlus className='h-4 w-4' aria-hidden='true' />
              ) : (
                <LogIn className='h-4 w-4' aria-hidden='true' />
              )}
              {secondaryAction.label}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
