import { useEffect, useState } from 'react'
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
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ManagerOnboardingPage } from '@/pages/invitations/manager-onboarding-page'
import {
  StaffInvitationLandingPage,
  type StaffInvitationLandingPageProps,
} from '@/pages/invitations/staff-invitation-landing-page'
import type { AuthMyRolesSuccessResponse } from '@/contracts/rest/auth.contract'
import type { AcceptedInvitationResponse } from '@/contracts/rest/invitations.contract'
import type { ApiError } from '@/services/api/base-api'
import { useLazyMyRolesQuery } from '@/services/api/auth-api'
import {
  useAcceptInvitationMutation,
  useValidateInvitationQuery,
} from '@/services/api/invitations-api'
import {
  clearActiveRole,
  setAvailableRoles,
  setPostLoginHydrationOutcome,
} from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'
import { useLogout } from '@/hooks/use-logout'

function buildInvitationReturnToPath(token: string) {
  return `/invitation/${encodeURIComponent(token)}`
}

function normalizeEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() ?? null
}

const acceptedInvitationRoleRefreshRetryDelaysMs = [250, 500, 1_000, 2_000, 4_000] as const

const waitForAcceptedInvitationRoleRefreshRetry = (delayMs: number) =>
  new Promise((resolve) => window.setTimeout(resolve, delayMs))

function shouldRetryAcceptedInvitationRoleRefresh(
  hydrationOutcome: ReturnType<typeof resolveAuthoritativePostLoginHydrationOutcome>,
) {
  return (
    hydrationOutcome.outcome === 'DIRECT_LANDING' &&
    hydrationOutcome.selectedRole.role === 'CUSTOMER'
  )
}

export function InvitationLandingPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { token } = useParams<{ token: string }>()
  const { isAuthenticated, isInitialized, postAuthResolution } = useAuthSession()
  const currentUserEmail = useAppSelector((state) => state.auth.user?.email ?? null)
  const { isLoggingOut, logout } = useLogout()
  const [acceptedInvitation, setAcceptedInvitation] = useState<AcceptedInvitationResponse | null>(
    null,
  )
  const [acceptError, setAcceptError] = useState<ApiError | null>(null)
  const [isResolvingDestination, setIsResolvingDestination] = useState(false)
  const [acceptedHydrationOutcome, setAcceptedHydrationOutcome] = useState<ReturnType<
    typeof resolveAuthoritativePostLoginHydrationOutcome
  > | null>(null)
  const [acceptInvitation, { isLoading: isAccepting }] = useAcceptInvitationMutation()
  const [loadRoles] = useLazyMyRolesQuery()

  const tokenValue = token?.trim() ?? ''
  const invitationReturnToPath = buildInvitationReturnToPath(tokenValue)
  const validationQuery = useValidateInvitationQuery(
    { token: tokenValue },
    { skip: tokenValue.length === 0 },
  )
  const validatedInvitationEmail = validationQuery.data?.email ?? null
  const isAuthenticatedEmailMismatch = Boolean(
    validationQuery.data &&
      isAuthenticated &&
      normalizeEmail(currentUserEmail) !== normalizeEmail(validatedInvitationEmail),
  )

  const loadAcceptedInvitationRoles = async () => {
    let latestRolesResponse: AuthMyRolesSuccessResponse | null = null
    let latestHydrationOutcome: ReturnType<
      typeof resolveAuthoritativePostLoginHydrationOutcome
    > | null = null

    for (
      let attemptIndex = 0;
      attemptIndex <= acceptedInvitationRoleRefreshRetryDelaysMs.length;
      attemptIndex += 1
    ) {
      const rolesResponse = await loadRoles(undefined, false).unwrap()
      const hydrationOutcome = resolveAuthoritativePostLoginHydrationOutcome(rolesResponse)

      latestRolesResponse = rolesResponse
      latestHydrationOutcome = hydrationOutcome

      if (!shouldRetryAcceptedInvitationRoleRefresh(hydrationOutcome)) {
        break
      }

      const retryDelayMs = acceptedInvitationRoleRefreshRetryDelaysMs[attemptIndex]

      if (retryDelayMs === undefined) {
        break
      }

      await waitForAcceptedInvitationRoleRefreshRetry(retryDelayMs)
    }

    if (!latestRolesResponse || !latestHydrationOutcome) {
      throw new Error('Accepted invitation role refresh returned no authoritative outcome.')
    }

    return {
      hydrationOutcome: latestHydrationOutcome,
      rolesResponse: latestRolesResponse,
    }
  }

  useEffect(() => {
    if (!validationQuery.data || !isAuthenticatedEmailMismatch || isLoggingOut) {
      return
    }

    void logout({
      redirectTo: invitationReturnToPath,
      skipRemoteRevoke: true,
    })
  }, [
    invitationReturnToPath,
    isAuthenticatedEmailMismatch,
    isLoggingOut,
    logout,
    validationQuery.data,
  ])

  if (!tokenValue) {
    return (
      <AuthShell
        description='Invitation links must include the token from the email handoff.'
        title='Invitation unavailable'
      >
        <InvitationErrorState />
      </AuthShell>
    )
  }

  if (validationQuery.isLoading || !isInitialized) {
    return (
      <AuthShell
        description='Cauppo is checking the invitation token before revealing the approved continuation.'
        title='Checking invitation'
      >
        <div className='space-y-4 rounded-3xl border border-border bg-surface/95 p-6 shadow-lg'>
          <div className='h-6 w-32 rounded-md bg-muted' />
          <div className='h-24 rounded-2xl bg-muted' />
          <div className='h-28 rounded-2xl bg-muted' />
        </div>
      </AuthShell>
    )
  }

  if (validationQuery.isError || !validationQuery.data) {
    return (
      <AuthShell
        description='Cauppo could not validate this invitation.'
        title='Invitation unavailable'
      >
        <InvitationErrorState onRetry={() => void validationQuery.refetch()} />
      </AuthShell>
    )
  }

  const invitation = validationQuery.data

  if (invitation.role !== 'MANAGER') {
    const staffProps: StaffInvitationLandingPageProps = {
      prefetchedInvitation: invitation,
      prefetchedToken: tokenValue,
    }

    return <StaffInvitationLandingPage {...staffProps} />
  }

  if (!invitation.isValid) {
    return (
      <AuthShell
        description='This invitation is no longer in a state that can grant manager access.'
        title='Manager invitation'
      >
        <div className='space-y-4'>
          <InvitationContextCard invitation={invitation} />
          <InvitationErrorState
            invitation={invitation}
            onRetry={() => void validationQuery.refetch()}
          />
        </div>
      </AuthShell>
    )
  }

  if (isAuthenticatedEmailMismatch) {
    return (
      <AuthShell
        description='Cauppo is switching away from the current session because manager invitations can only continue with the invited email.'
        title='Manager invitation'
      >
        <div className='space-y-4'>
          <InvitationContextCard invitation={invitation} />
          <Alert className='border-accent/30 bg-accent/10 text-accent-foreground'>
            <AlertTitle>Switching to the invited account</AlertTitle>
            <AlertDescription>
              The current session does not match {invitation.email}. Cauppo is returning this
              invitation to the signed-out continuation so the invited account can create or sign in
              before acceptance.
            </AlertDescription>
          </Alert>
        </div>
      </AuthShell>
    )
  }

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

      const { hydrationOutcome, rolesResponse } = await loadAcceptedInvitationRoles()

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

      if (hydrationOutcome.outcome === 'ROLE_PICKER') {
        dispatch(clearActiveRole())
        navigate('/role-picker', { replace: true })
        return
      }

      if (hydrationOutcome.outcome === 'DIRECT_LANDING') {
        navigate(hydrationOutcome.destination, { replace: true })
        return
      }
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

  if (acceptedInvitation) {
    return (
      <AuthShell
        description='The invitation was accepted. Continue so Cauppo can follow the approved post-acceptance route.'
        title='Manager invitation'
      >
        <ManagerOnboardingPage
          acceptedInvitation={acceptedInvitation}
          isResolvingDestination={isResolvingDestination}
          onContinue={handleContinue}
          postAuthResolution={postAuthResolution}
        />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      description='Review the restaurant-scoped invitation before creating or signing in with the invited account.'
      title='Manager invitation'
    >
      <div className='space-y-4'>
        <InvitationContextCard invitation={invitation} />

        {!isAuthenticated ? (
          <InvitationAuthChoice
            invitation={invitation}
            primaryAction={{
              label: 'Sign in to accept',
              state: { returnToPath: invitationReturnToPath },
              to: '/login',
            }}
            secondaryAction={{
              label: 'Create account',
              state: { returnToPath: invitationReturnToPath },
              to: '/register',
            }}
            title='Continue with the invited email'
          />
        ) : (
          <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
            <CardHeader className='space-y-3 p-6'>
              <CardTitle className='text-xl text-neutral-dark'>Manager access is ready</CardTitle>
              <CardDescription className='leading-relaxed text-neutral-500'>
                Accept the owner-issued manager invitation with the invited Cauppo account. Cauppo
                will refresh the authoritative role set before choosing the next route.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4 px-6 pb-6'>
              {acceptError ? (
                <Alert variant='destructive'>
                  <AlertTitle>Invitation could not be accepted</AlertTitle>
                  <AlertDescription>{acceptError.message}</AlertDescription>
                </Alert>
              ) : null}

              <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
                <AlertTitle>Authoritative acceptance only</AlertTitle>
                <AlertDescription>
                  The invitation expands access only after user-service confirms the invited email
                  and refreshes the active role options.
                </AlertDescription>
              </Alert>

              <div className='grid gap-3 sm:grid-cols-2'>
                <Button
                  aria-busy={isAccepting}
                  className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
                  disabled={isAccepting}
                  onClick={() => void handleAcceptInvitation()}
                  type='button'
                >
                  {isAccepting ? 'Accepting...' : 'Accept manager invitation'}
                </Button>
                <Button asChild className='h-11' variant='outline'>
                  <Link to='/role-picker'>Return to role picker</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AuthShell>
  )
}
