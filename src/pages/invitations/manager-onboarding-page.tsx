import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'

import type { PostAuthResolution } from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AcceptedInvitationResponse } from '@/contracts/rest/invitations.contract'

type ManagerOnboardingPageProps = {
  acceptedInvitation: AcceptedInvitationResponse
  isResolvingDestination: boolean
  postAuthResolution: PostAuthResolution
  onContinue: () => void
}

export function ManagerOnboardingPage({
  acceptedInvitation,
  isResolvingDestination,
  postAuthResolution,
  onContinue,
}: ManagerOnboardingPageProps) {
  const isContinueDisabled = isResolvingDestination || postAuthResolution.state === 'loading'

  return (
    <Card className='rounded-2xl border-border bg-surface/95 shadow-sm'>
      <CardHeader className='space-y-4 p-5 text-center sm:p-6'>
        <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700'>
          <CheckCircle2 className='h-7 w-7' aria-hidden='true' />
        </div>
        <div className='space-y-2'>
          <CardTitle className='text-xl text-neutral-dark'>Manager access accepted</CardTitle>
          <CardDescription className='leading-relaxed'>
            {acceptedInvitation.role.contextName} is now attached to {acceptedInvitation.user.email}
            . Cauppo will use the current user-service role set to choose the next workspace.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className='space-y-4 px-5 pb-5 sm:px-6 sm:pb-6'>
        <Alert className='border-emerald-200 bg-emerald-50 text-emerald-800'>
          <AlertTitle>Authoritative route resolution</AlertTitle>
          <AlertDescription>
            The invitation response was accepted by user-service. Continue after the role refresh
            completes to enter the approved role selection or workspace path.
          </AlertDescription>
        </Alert>
        <Button
          aria-busy={isContinueDisabled}
          className='h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90'
          disabled={isContinueDisabled}
          type='button'
          onClick={onContinue}
        >
          {isContinueDisabled ? (
            <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          ) : null}
          <span>{isContinueDisabled ? 'Resolving access...' : 'Continue'}</span>
          {!isContinueDisabled ? <ArrowRight className='h-4 w-4' aria-hidden='true' /> : null}
        </Button>
      </CardContent>
    </Card>
  )
}
