import { Loader2 } from 'lucide-react'

import type { PostAuthResolutionState } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import type { RolePayload } from '@/contracts/rest/auth.contract'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

type ResolutionAction = {
  label: string
  onClick: () => void | Promise<void>
  pending?: boolean
}

type PostAuthResolutionShellProps = {
  state: Extract<
    PostAuthResolutionState,
    'loading' | 'role-set-change' | 'direct-land' | 'access-lost' | 'expired-session'
  >
  selectedRole?: RolePayload | null
  primaryAction?: ResolutionAction
  secondaryAction?: ResolutionAction
}

function getRoleSummary(selectedRole?: RolePayload | null) {
  if (!selectedRole) {
    return 'Workspace confirmed'
  }

  if (selectedRole.contextName) {
    return `${selectedRole.role} · ${selectedRole.contextName}`
  }

  if (selectedRole.role === 'CUSTOMER') {
    return 'CUSTOMER · Personal access'
  }

  return `${selectedRole.role} · Personal access`
}

function getShellCopy(
  state: Extract<
    PostAuthResolutionState,
    'loading' | 'role-set-change' | 'direct-land' | 'access-lost' | 'expired-session'
  >,
  selectedRole?: RolePayload | null,
) {
  switch (state) {
    case 'role-set-change':
      return {
        alertDescription:
          'Cauppo detected an updated role set and is re-checking the approved workspace destination before navigation continues.',
        alertTitle: 'Access updated',
        description:
          'Your role or scope changed while the session was being restored, so Cauppo is re-evaluating the authoritative route safely.',
        eyebrow: 'Access updated',
        title: 'Refreshing your workspace choice',
      }
    case 'direct-land':
      return {
        alertDescription: getRoleSummary(selectedRole),
        alertTitle: 'Workspace confirmed',
        description:
          selectedRole?.role === 'CUSTOMER'
            ? 'Cauppo confirmed your customer access and is continuing to the approved customer entry flow.'
            : 'Cauppo confirmed your workspace and is continuing to the approved destination.',
        eyebrow: 'Ready',
        title: 'Continuing to your workspace',
      }
    case 'access-lost':
      return {
        alertDescription:
          'Cauppo could not confirm an active role for this session. Protected navigation stays blocked until access is restored.',
        alertTitle: 'Access no longer available',
        description:
          'Your identity is known, but no active workspace can be confirmed safely right now.',
        eyebrow: 'Access unavailable',
        title: 'Your access has changed',
      }
    case 'expired-session':
      return {
        alertDescription:
          'Your identity or active-role session could not be refreshed safely. Cauppo is staying fail-closed.',
        alertTitle: 'Session expired',
        description:
          'Sign in again to continue on the approved auth-entry boundary without restoring stale workspace state.',
        eyebrow: 'Session expired',
        title: 'Please sign in again',
      }
    default:
      return {
        description:
          'Cauppo is confirming the correct workspace before any protected content is shown.',
        eyebrow: 'Session check',
        title: 'Checking your access',
      }
  }
}

export function PostAuthResolutionShell({
  state,
  selectedRole,
  primaryAction,
  secondaryAction,
}: PostAuthResolutionShellProps) {
  const copy = getShellCopy(state, selectedRole)

  return (
    <AuthShell description={copy.description} title={copy.title}>
      <Card className='w-full rounded-3xl border border-border bg-surface/95 text-card-foreground shadow-lg'>
        <CardHeader className='space-y-3 p-6 sm:p-8'>
          <span className='w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-primary'>
            {copy.eyebrow}
          </span>
          <div className='space-y-2'>
            <CardTitle className='text-xl font-semibold text-neutral-dark'>
              {copy.title}
            </CardTitle>
            <CardDescription className='text-sm leading-relaxed text-muted-foreground'>
              {copy.description}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className='space-y-4 px-6 pb-6 sm:px-8 sm:pb-8'>
          {state === 'loading' ? (
            <div aria-busy='true' aria-live='polite' className='space-y-3'>
              <Skeleton className='h-5 w-1/3 rounded-md' />
              <Skeleton className='h-4 w-full rounded-md' />
              <Skeleton className='h-4 w-4/5 rounded-md' />
              <Skeleton className='h-11 w-full rounded-xl' />
            </div>
          ) : null}

          {state === 'direct-land' ? (
            <Alert className='border-green-200 bg-green-50 text-green-800'>
              <AlertTitle>{copy.alertTitle}</AlertTitle>
              <AlertDescription>{copy.alertDescription}</AlertDescription>
            </Alert>
          ) : null}

          {state === 'role-set-change' ? (
            <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
              <AlertTitle>{copy.alertTitle}</AlertTitle>
              <AlertDescription>{copy.alertDescription}</AlertDescription>
            </Alert>
          ) : null}

          {state === 'access-lost' ? (
            <Alert variant='destructive'>
              <AlertTitle>{copy.alertTitle}</AlertTitle>
              <AlertDescription>{copy.alertDescription}</AlertDescription>
            </Alert>
          ) : null}

          {state === 'expired-session' ? (
            <Alert variant='destructive'>
              <AlertTitle>{copy.alertTitle}</AlertTitle>
              <AlertDescription>{copy.alertDescription}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>

        {(state === 'direct-land' || primaryAction || secondaryAction) && (
          <CardFooter className='flex flex-col gap-3 border-t border-border/70 px-6 pt-6 sm:px-8'>
            {state === 'direct-land' ? (
              <Button aria-busy='true' className='h-11 w-full' disabled type='button'>
                Continuing...
              </Button>
            ) : null}

            {primaryAction ? (
              <Button
                aria-busy={primaryAction.pending}
                className='h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90'
                disabled={primaryAction.pending}
                type='button'
                onClick={() => void primaryAction.onClick()}
              >
                {primaryAction.pending ? (
                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                ) : null}
                <span>{primaryAction.label}</span>
              </Button>
            ) : null}

            {secondaryAction ? (
              <Button
                aria-busy={secondaryAction.pending}
                className='h-11 w-full'
                disabled={secondaryAction.pending}
                type='button'
                variant='outline'
                onClick={() => void secondaryAction.onClick()}
              >
                {secondaryAction.pending ? (
                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                ) : null}
                <span>{secondaryAction.label}</span>
              </Button>
            ) : null}
          </CardFooter>
        )}
      </Card>
    </AuthShell>
  )
}