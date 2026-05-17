import { ArrowRight, Loader2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import {
  getApiErrorMessage,
  isApiError,
  resolveAuthoritativePostLoginHydrationOutcome,
} from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { InvitationAuthChoice } from '@/components/invitations/invitation-auth-choice'
import { InvitationContextCard } from '@/components/invitations/invitation-context-card'
import { InvitationErrorState } from '@/components/invitations/invitation-error-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type {
  AcceptedInvitationResponse,
  DeclinedInvitationResponse,
} from '@/contracts/rest/invitations.contract'
import type { ApiError } from '@/services/api/base-api'
import { useLazyMyRolesQuery } from '@/services/api/auth-api'
import {
  useAcceptInvitationMutation,
  useDeclineInvitationMutation,
  useValidateInvitationQuery,
} from '@/services/api/invitations-api'
import {
  clearActiveRole,
  setAvailableRoles,
  setPostLoginHydrationOutcome,
} from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'

function buildAcceptReturnToPath(token: string) {
  return `/invitation/${encodeURIComponent(token)}/accept`
}

export function StaffOnboardingExistingPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { token } = useParams<{ token: string }>()
  const { isAuthenticated, isInitialized, postAuthResolution, roles, userName } = useAuthSession()
  const [acceptedInvitation, setAcceptedInvitation] = useState<AcceptedInvitationResponse | null>(
    null,
  )
  const [declinedInvitation, setDeclinedInvitation] = useState<DeclinedInvitationResponse | null>(
    null,
  )
  const [acceptError, setAcceptError] = useState<ApiError | null>(null)
  const [declineError, setDeclineError] = useState<ApiError | null>(null)
  const [acceptedHydrationOutcome, setAcceptedHydrationOutcome] = useState<ReturnType<
    typeof resolveAuthoritativePostLoginHydrationOutcome
  > | null>(null)
  const [isResolvingDestination, setIsResolvingDestination] = useState(false)
  const [isDeclineDialogOpen, setIsDeclineDialogOpen] = useState(false)
  const [acceptInvitation, { isLoading: isAccepting }] = useAcceptInvitationMutation()
  const [declineInvitation, { isLoading: isDeclining }] = useDeclineInvitationMutation()
  const [loadRoles] = useLazyMyRolesQuery()

  const tokenValue = token?.trim() ?? ''
  const validationQuery = useValidateInvitationQuery(
    { token: tokenValue },
    { skip: tokenValue.length === 0 },
  )

  const handleAcceptInvitation = async () => {
    if (!tokenValue) {
      return
    }

    setAcceptError(null)
    setAcceptedHydrationOutcome(null)

    try {
      const accepted = await acceptInvitation({ token: tokenValue }).unwrap()

      setAcceptedInvitation(accepted)
      setIsResolvingDestination(true)
      dispatch(clearActiveRole())

      const rolesResponse = await loadRoles(undefined, false).unwrap()
      const hydrationOutcome = resolveAuthoritativePostLoginHydrationOutcome(rolesResponse)

      dispatch(
        setAvailableRoles({
          roles: rolesResponse.roles
            .filter((role) => role.isActive)
            .map((role) => ({
              contextId: role.contextId,
              contextName: role.contextName,
              contextType: role.contextType,
              role: role.role,
              roleId: role.roleId,
            })),
        }),
      )
      setAcceptedHydrationOutcome(hydrationOutcome)
      dispatch(
        setPostLoginHydrationOutcome({
          outcome: hydrationOutcome,
        }),
      )
    } catch (error) {
      setAcceptError(
        isApiError(error)
          ? error
          : {
              status: 'CUSTOM_ERROR',
              code: 'INVITATION_ACCEPT_FAILED',
              message: getApiErrorMessage(error, 'Unable to accept this invitation right now.'),
            },
      )
    } finally {
      setIsResolvingDestination(false)
    }
  }

  const canContinueWithRolePicker = acceptedHydrationOutcome?.outcome === 'ROLE_PICKER'

  const handleContinue = () => {
    if (canContinueWithRolePicker || postAuthResolution.state === 'role-picker') {
      navigate('/role-picker', { replace: true })
      return
    }

    if (postAuthResolution.state === 'direct-land' && postAuthResolution.destination) {
      navigate(postAuthResolution.destination, { replace: true })
      return
    }

    navigate('/login', { replace: true })
  }

  const continuationPath =
    canContinueWithRolePicker || postAuthResolution.state === 'role-picker'
      ? '/role-picker'
      : postAuthResolution.state === 'direct-land' && postAuthResolution.destination
        ? postAuthResolution.destination
        : '/login'

  const handleDeclineInvitation = async () => {
    if (!tokenValue) {
      return
    }

    setDeclineError(null)

    try {
      const declined = await declineInvitation({ token: tokenValue }).unwrap()

      setDeclinedInvitation(declined)
      setIsDeclineDialogOpen(false)
    } catch (error) {
      setDeclineError(
        isApiError(error)
          ? error
          : {
              status: 'CUSTOM_ERROR',
              code: 'INVITATION_DECLINE_FAILED',
              message: getApiErrorMessage(error, 'Unable to decline this invitation right now.'),
            },
      )
    }
  }

  if (!tokenValue) {
    return (
      <AuthShell
        description='Invitation acceptance needs the token from the staffing email.'
        title='Invitation unavailable'
      >
        <InvitationErrorState />
      </AuthShell>
    )
  }

  if (validationQuery.isLoading || !isInitialized) {
    return (
      <AuthShell
        description='Cauppo is preparing the invitation acceptance path.'
        title='Accept staff invitation'
      >
        <div className='space-y-4 rounded-3xl border border-border bg-surface/95 p-6 shadow-lg'>
          <Loader2 className='h-6 w-6 animate-spin text-primary' aria-hidden='true' />
          <p className='text-sm text-neutral-500'>
            Loading the invitation scope and current role context...
          </p>
        </div>
      </AuthShell>
    )
  }

  if (validationQuery.isError || !validationQuery.data) {
    return (
      <AuthShell
        description='Cauppo could not prepare this acceptance flow.'
        title='Invitation unavailable'
      >
        <InvitationErrorState onRetry={() => void validationQuery.refetch()} />
      </AuthShell>
    )
  }

  const invitation = validationQuery.data

  if (!invitation.isValid) {
    return (
      <AuthShell
        description='This invitation is no longer in a state that can grant staff access.'
        title='Invitation unavailable'
      >
        <InvitationErrorState
          invitation={invitation}
          onRetry={() => void validationQuery.refetch()}
        />
      </AuthShell>
    )
  }

  if (!isAuthenticated) {
    return (
      <AuthShell
        description='Sign in with the invited account, then Cauppo will return to this acceptance step.'
        title='Accept staff invitation'
      >
        <div className='space-y-4'>
          <InvitationContextCard invitation={invitation} />
          <InvitationAuthChoice
            invitation={invitation}
            primaryAction={{
              label: 'Sign in to continue',
              state: { returnToPath: buildAcceptReturnToPath(tokenValue) },
              to: '/login',
            }}
            secondaryAction={{
              label: 'Need a new account?',
              state: { returnToPath: buildAcceptReturnToPath(tokenValue) },
              to: '/register',
            }}
            title='Sign in with the invited email'
          />
        </div>
      </AuthShell>
    )
  }

  if (declinedInvitation) {
    return (
      <AuthShell
        description='The invitation was declined cleanly. No staff access was created, and the restaurant can resend a fresh invitation later if needed.'
        title='Invitation declined'
      >
        <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
          <CardHeader className='space-y-4 p-6 text-center'>
            <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-900'>
              <ShieldCheck className='h-7 w-7' aria-hidden='true' />
            </div>
            <div className='space-y-2'>
              <CardTitle className='text-xl text-neutral-dark'>Invitation declined</CardTitle>
              <CardDescription className='leading-relaxed text-neutral-500'>
                The invitation thread now reads as declined. You can safely return to login or the
                app shell without granting this staff role.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className='grid gap-3 px-6 pb-6 sm:grid-cols-2'>
            <Button asChild className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'>
              <Link to='/login'>Return to login</Link>
            </Button>
            <Button asChild className='h-11' variant='outline'>
              <Link to='/'>Go to home</Link>
            </Button>
          </CardContent>
        </Card>
      </AuthShell>
    )
  }

  if (acceptedInvitation) {
    const isContinueDisabled =
      isResolvingDestination ||
      (!canContinueWithRolePicker && postAuthResolution.state === 'loading')

    return (
      <AuthShell
        description='The staff role was accepted. Continue with authoritative route resolution so Cauppo can choose role picker or direct landing safely.'
        title='Staff invitation accepted'
      >
        <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
          <CardHeader className='space-y-4 p-6 text-center'>
            <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700'>
              <ShieldCheck className='h-7 w-7' aria-hidden='true' />
            </div>
            <div className='space-y-2'>
              <CardTitle className='text-xl text-neutral-dark'>Role grant ready</CardTitle>
              <CardDescription className='leading-relaxed text-neutral-500'>
                {acceptedInvitation.role.contextName} is now attached to{' '}
                {acceptedInvitation.user.email}. Continue to let user-service resolve the next
                allowed route.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className='space-y-4 px-6 pb-6'>
            <Alert className='border-emerald-200 bg-emerald-50 text-emerald-800'>
              <AlertTitle>Authoritative continuation</AlertTitle>
              <AlertDescription>
                Success routing is no longer hardcoded to a dashboard. Cauppo must still follow the
                current active-role outcome after roles refresh.
              </AlertDescription>
            </Alert>
            <div className='grid gap-3 sm:grid-cols-2'>
              <Button
                aria-busy={isContinueDisabled}
                className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
                disabled={isContinueDisabled}
                onClick={handleContinue}
                type='button'
              >
                {isContinueDisabled ? (
                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                ) : null}
                {isContinueDisabled ? 'Resolving access...' : 'Continue'}
              </Button>
              <Button
                className='h-11'
                disabled={isContinueDisabled}
                onClick={() =>
                  navigate('/onboarding/staff-profile', {
                    state: {
                      grantedRole: acceptedInvitation.role.role,
                      restaurantName: acceptedInvitation.role.contextName,
                      continuationPath,
                    },
                  })
                }
                type='button'
                variant='outline'
              >
                Optional profile setup
              </Button>
            </div>
          </CardContent>
        </Card>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      description='Review your current role set, then accept the restaurant-scoped staff role from the approved invitation path.'
      title='Accept staff invitation'
    >
      <div className='space-y-4'>
        <InvitationContextCard invitation={invitation} />

        <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
          <CardHeader className='space-y-3 p-6'>
            <div className='flex flex-wrap items-center gap-2'>
              <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                Signed in as {userName ?? invitation.email}
              </Badge>
              <Badge
                className='border-accent/20 bg-accent/10 text-accent-foreground'
                variant='outline'
              >
                {roles.length} active role{roles.length === 1 ? '' : 's'} today
              </Badge>
            </div>
            <div className='space-y-1'>
              <CardTitle className='text-xl text-neutral-dark'>Review and accept access</CardTitle>
              <CardDescription className='leading-relaxed text-neutral-500'>
                Existing-user acceptance keeps your current roles intact and asks user-service to
                add or reactivate the offered restaurant-scoped staff role.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className='space-y-4 px-6 pb-6'>
            <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
              <AlertTitle>Current roles</AlertTitle>
              <AlertDescription className='flex flex-wrap gap-2 pt-2'>
                {roles.length === 0 ? (
                  <span className='text-sm text-neutral-500'>No hydrated roles visible yet.</span>
                ) : (
                  roles.map((role) => (
                    <Badge
                      className='border-border bg-background text-neutral-dark'
                      key={role.roleId}
                      variant='outline'
                    >
                      {role.role}
                      {role.contextName ? ` · ${role.contextName}` : ''}
                    </Badge>
                  ))
                )}
              </AlertDescription>
            </Alert>

            {acceptError ? <InvitationErrorState error={acceptError} /> : null}
            {declineError ? <InvitationErrorState error={declineError} /> : null}

            <div className='grid gap-3 sm:grid-cols-2'>
              <Button
                aria-busy={isAccepting || isResolvingDestination}
                className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
                disabled={isAccepting || isResolvingDestination || isDeclining}
                onClick={() => void handleAcceptInvitation()}
                type='button'
              >
                {isAccepting || isResolvingDestination ? (
                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                ) : null}
                {isAccepting || isResolvingDestination ? 'Applying role...' : 'Accept invitation'}
              </Button>
              <Button
                className='h-11'
                disabled={isAccepting || isResolvingDestination || isDeclining}
                onClick={() => setIsDeclineDialogOpen(true)}
                type='button'
                variant='outline'
              >
                {isDeclining ? (
                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                ) : null}
                Decline invitation
              </Button>
            </div>
          </CardContent>
        </Card>

        <AlertDialog onOpenChange={setIsDeclineDialogOpen} open={isDeclineDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Decline this invitation?</AlertDialogTitle>
              <AlertDialogDescription>
                This marks the invitation as declined and leaves your current Cauppo roles
                untouched. The restaurant can resend a new invitation later if plans change.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep invitation</AlertDialogCancel>
              <AlertDialogAction onClick={() => void handleDeclineInvitation()}>
                Confirm decline
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AuthShell>
  )
}
