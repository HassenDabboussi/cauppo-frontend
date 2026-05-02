import { Loader2 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { AuthShell } from '@/components/auth/auth-shell'
import { InvitationContextCard } from '@/components/invitations/invitation-context-card'
import { InvitationErrorState } from '@/components/invitations/invitation-error-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { InvitationValidationResponse } from '@/contracts/rest/invitations.contract'
import { useValidateInvitationQuery } from '@/services/api/invitations-api'

function InvitationLandingSkeleton() {
  return (
    <div className='space-y-4 rounded-3xl border border-border bg-surface/95 p-6 shadow-lg'>
      <Skeleton className='h-6 w-36' />
      <Skeleton className='h-28 w-full' />
      <Skeleton className='h-24 w-full' />
    </div>
  )
}

export type StaffInvitationLandingPageProps = {
  prefetchedInvitation?: InvitationValidationResponse
  prefetchedToken?: string
}

export function StaffInvitationLandingPage({
  prefetchedInvitation,
  prefetchedToken,
}: StaffInvitationLandingPageProps = {}) {
  const { token } = useParams<{ token: string }>()
  const { isInitialized } = useAuthSession()

  const tokenValue = prefetchedToken ?? token?.trim() ?? ''
  const validationQuery = useValidateInvitationQuery(
    { token: tokenValue },
    { skip: Boolean(prefetchedInvitation) || tokenValue.length === 0 },
  )
  const invitation = prefetchedInvitation ?? validationQuery.data

  if (!tokenValue) {
    return (
      <AuthShell
        description='Invitation links must include the token from the restaurant staffing email.'
        title='Invitation unavailable'
      >
        <InvitationErrorState />
      </AuthShell>
    )
  }

  if ((!prefetchedInvitation && validationQuery.isLoading) || !isInitialized) {
    return (
      <AuthShell
        description='Cauppo is checking the invitation token before showing the approved readiness state.'
        title='Checking invitation'
      >
        <InvitationLandingSkeleton />
      </AuthShell>
    )
  }

  if (validationQuery.isError || !invitation) {
    return (
      <AuthShell
        description='Cauppo could not validate this invitation.'
        title='Invitation unavailable'
      >
        <InvitationErrorState onRetry={() => void validationQuery.refetch()} />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      description='Review the restaurant-scoped invitation and confirm whether the shared readiness state is still valid.'
      title='Invitation ready'
    >
      <div className='space-y-4'>
        <InvitationContextCard invitation={invitation} />

        {!invitation.isValid ? (
          <InvitationErrorState invitation={invitation} onRetry={() => void validationQuery.refetch()} />
        ) : (
          <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
            <CardHeader className='space-y-4 p-6'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  Shared validation route
                </Badge>
                <Badge className='border-accent/20 bg-accent/10 text-accent-foreground' variant='outline'>
                  Sprint 23 readiness only
                </Badge>
              </div>
              <div className='space-y-2'>
                <CardTitle className='text-xl text-neutral-dark'>
                  Invitation validated for the invited account
                </CardTitle>
                <CardDescription className='text-sm leading-relaxed text-neutral-500'>
                  Cauppo confirmed the token, role, restaurant scope, and expiration window. Staff acceptance, profile completion, and roster activation stay outside this Sprint 23 slice.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className='space-y-4 px-6 pb-6'>
              <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
                <AlertTitle>Scoped invitation state is ready</AlertTitle>
                <AlertDescription>
                  Continue to use the invited email only. This page intentionally stops at validation and readiness visibility for manager-issued staff invitations.
                </AlertDescription>
              </Alert>

              <div className='grid gap-3 sm:grid-cols-2'>
                <Button
                  className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
                  onClick={() => void validationQuery.refetch()}
                  type='button'
                >
                  {validationQuery.isFetching ? (
                    <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                  ) : null}
                  Refresh invitation state
                </Button>
                <Button asChild className='h-11' variant='outline'>
                  <Link to='/'>Return home</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AuthShell>
  )
}