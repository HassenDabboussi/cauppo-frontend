import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  INVITATION_ENDPOINTS,
  type InvitationValidationResponse,
} from '@/contracts/rest/invitations.contract'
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
import { useAppDispatch } from '@/store/store'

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

function buildInvitationReturnToPath(token: string) {
  return `/invitation/${encodeURIComponent(token)}`
}

export function StaffInvitationLandingPage({
  prefetchedInvitation,
  prefetchedToken,
}: StaffInvitationLandingPageProps = {}) {
  const dispatch = useAppDispatch()
  const { token } = useParams<{ token: string }>()
  const { isAuthenticated, isInitialized } = useAuthSession()

  const tokenValue = prefetchedToken ?? token?.trim() ?? ''
  const validationQuery = useValidateInvitationQuery(
    { token: tokenValue },
    { skip: Boolean(prefetchedInvitation) || tokenValue.length === 0 },
  )
  const invitation = prefetchedInvitation ?? validationQuery.data
  const invitationReturnToPath = buildInvitationReturnToPath(tokenValue)

  const [acceptInvitation, { isLoading: isAccepting }] = useAcceptInvitationMutation()
  const [loadRoles] = useLazyMyRolesQuery()
  const [acceptError, setAcceptError] = useState<ApiError | null>(null)
  const [isResolvingDestination, setIsResolvingDestination] = useState(false)

  const handleAcceptInvitation = async () => {
    if (!tokenValue) return

    setAcceptError(null)

    try {
      const accepted = await acceptInvitation({ token: tokenValue }).unwrap()
      setIsResolvingDestination(true)
      dispatch(clearActiveRole())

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

        latestHydrationOutcome = hydrationOutcome

        if (!shouldRetryAcceptedInvitationRoleRefresh(hydrationOutcome)) {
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
          dispatch(setPostLoginHydrationOutcome({ outcome: hydrationOutcome }))
          break
        }

        const retryDelayMs =
          acceptedInvitationRoleRefreshRetryDelaysMs[attemptIndex]

        if (retryDelayMs === undefined) break
        await waitForAcceptedInvitationRoleRefreshRetry(retryDelayMs)
      }

      if (!latestHydrationOutcome) {
        throw new Error('Accepted invitation role refresh returned no authoritative outcome.')
      }
    } catch (error) {
      setAcceptError(
        isApiError(error)
          ? error
          : {
              status: 'CUSTOM_ERROR',
              code: 'INVITATION_ACCEPT_FAILED',
              message: getApiErrorMessage(
                error,
                'Unable to accept this invitation right now.',
              ),
            },
      )
    } finally {
      setIsResolvingDestination(false)
    }
  }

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
        description='Cauppo is checking the invitation token before showing the approved continuation.'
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
        <InvitationErrorState
          onRetry={() => void validationQuery.refetch()}
        />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      description='Review the restaurant-scoped staff invitation and continue with the invited account.'
      title={`${invitation.role} Invitation`}
    >
      <div className='space-y-4'>
        <InvitationContextCard invitation={invitation} />

        {!invitation.isValid ? (
          <InvitationErrorState
            invitation={invitation}
            onRetry={() => void validationQuery.refetch()}
          />
        ) : !isAuthenticated ? (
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
            <CardHeader className='space-y-4 p-6'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge
                  className='border-primary/20 bg-primary/10 text-primary'
                  variant='outline'
                >
                  {invitation.role} access
                </Badge>
                <Badge
                  className='border-accent/20 bg-accent/10 text-accent-foreground'
                  variant='outline'
                >
                  Ready to accept
                </Badge>
              </div>
              <div className='space-y-2'>
                <CardTitle className='text-xl text-neutral-dark'>
                  {invitation.role} access is ready
                </CardTitle>
                <CardDescription className='text-sm leading-relaxed text-neutral-500'>
                  Accept the manager-issued {invitation.role.toLowerCase()} invitation
                  with the invited Cauppo account. Cauppo will refresh the
                  authoritative role set before choosing the next route.
                </CardDescription>
              </div>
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
                  The invitation expands access only after user-service confirms
                  the invited email and refreshes the active role options.
                </AlertDescription>
              </Alert>

              <div className='grid gap-3 sm:grid-cols-2'>
                <Button
                  aria-busy={isAccepting || isResolvingDestination}
                  className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
                  disabled={isAccepting || isResolvingDestination}
                  onClick={() => void handleAcceptInvitation()}
                  type='button'
                >
                  {isAccepting || isResolvingDestination ? (
                    <Loader2 className='h-4 w-4 animate-spin' />
                  ) : null}
                  {isAccepting
                    ? 'Accepting...'
                    : isResolvingDestination
                      ? 'Resolving...'
                      : `Accept ${invitation.role.toLowerCase()} invitation`}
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
