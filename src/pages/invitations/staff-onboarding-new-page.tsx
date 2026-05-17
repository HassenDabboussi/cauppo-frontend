import { ArrowRight, LockKeyhole, Sparkles } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { AuthShell } from '@/components/auth/auth-shell'
import { InvitationContextCard } from '@/components/invitations/invitation-context-card'
import { InvitationErrorState } from '@/components/invitations/invitation-error-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useValidateInvitationQuery } from '@/services/api/invitations-api'

function buildAcceptPath(token: string) {
  return `/invitation/${encodeURIComponent(token)}/accept`
}

export function StaffOnboardingNewPage() {
  const { token } = useParams<{ token: string }>()
  const tokenValue = token?.trim() ?? ''
  const validationQuery = useValidateInvitationQuery(
    { token: tokenValue },
    { skip: tokenValue.length === 0 },
  )

  if (!tokenValue) {
    return (
      <AuthShell
        description='Invitation setup needs the token from the staff invitation email.'
        title='Invitation unavailable'
      >
        <InvitationErrorState />
      </AuthShell>
    )
  }

  if (validationQuery.isLoading || !validationQuery.data) {
    if (validationQuery.isError) {
      return (
        <AuthShell
          description='Cauppo could not prepare the invited account path.'
          title='Invitation unavailable'
        >
          <InvitationErrorState onRetry={() => void validationQuery.refetch()} />
        </AuthShell>
      )
    }

    return (
      <AuthShell
        description='Preparing the invited account setup path.'
        title='Create invited account'
      >
        <div className='space-y-4 rounded-3xl border border-border bg-surface/95 p-6 shadow-lg'>
          <Skeleton className='h-6 w-40' />
          <Skeleton className='h-24 w-full' />
          <Skeleton className='h-10 w-full' />
        </div>
      </AuthShell>
    )
  }

  const invitation = validationQuery.data

  if (!invitation.isValid) {
    return (
      <AuthShell
        description='This invitation can no longer start a new account continuation.'
        title='Invitation unavailable'
      >
        <InvitationErrorState
          invitation={invitation}
          onRetry={() => void validationQuery.refetch()}
        />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      description='Start the invited account path here, then continue through Cauppo registration and return for role acceptance.'
      title='Create invited account'
    >
      <div className='space-y-4'>
        <InvitationContextCard invitation={invitation} />

        <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
          <CardHeader className='space-y-4 p-6'>
            <div className='flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
              <Sparkles className='h-7 w-7' aria-hidden='true' />
            </div>
            <div className='space-y-2'>
              <CardTitle className='text-xl text-neutral-dark'>Welcome to the team</CardTitle>
              <CardDescription className='leading-relaxed text-neutral-500'>
                This page stays invitation-aware, but the actual account creation still runs through
                Cauppo’s approved registration entry. After sign-in, you come back to accept the
                staff role.
              </CardDescription>
            </div>
            <Progress className='h-2 bg-border' value={34} />
          </CardHeader>
          <CardContent className='space-y-5 px-6 pb-6'>
            <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
              <AlertTitle>Step 1 of 3</AlertTitle>
              <AlertDescription>
                Create the invited account on the standard auth surface, sign in with the same
                email, then return to the acceptance step.
              </AlertDescription>
            </Alert>

            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2 sm:col-span-2'>
                <Label htmlFor='invitation-register-email'>Invited email</Label>
                <div className='relative'>
                  <LockKeyhole className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
                  <Input
                    className='h-11 bg-muted pl-9 text-neutral-600'
                    id='invitation-register-email'
                    readOnly
                    value={invitation.email}
                  />
                </div>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='invitation-register-first-name'>First name</Label>
                <Input
                  className='h-11'
                  disabled
                  id='invitation-register-first-name'
                  placeholder='Collected on /register'
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='invitation-register-last-name'>Last name</Label>
                <Input
                  className='h-11'
                  disabled
                  id='invitation-register-last-name'
                  placeholder='Collected on /register'
                />
              </div>
            </div>

            <div className='rounded-2xl border border-dashed border-neutral-300 bg-background/80 p-4 text-sm leading-relaxed text-neutral-600'>
              The shared canvas originally implied invitation-owned password setup. The settled auth
              model keeps identity setup on Cauppo’s standard registration path instead, so this
              screen now prepares that continuation rather than duplicating it locally.
            </div>

            <div className='grid gap-3 sm:grid-cols-2'>
              <Button
                asChild
                className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
              >
                <Link state={{ returnToPath: buildAcceptPath(tokenValue) }} to='/register'>
                  Continue to registration
                  <ArrowRight className='h-4 w-4' aria-hidden='true' />
                </Link>
              </Button>
              <Button asChild className='h-11' variant='outline'>
                <Link state={{ returnToPath: buildAcceptPath(tokenValue) }} to='/login'>
                  Already have an account?
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AuthShell>
  )
}
