import { AlertTriangle, BarChart3, Lock, RotateCcw, Undo2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type StateAction = {
  label: string
  onClick: () => void
  variant?: 'default' | 'outline'
}

type StateBannerProps = {
  title: string
  description: string
  action?: StateAction
  tone?: 'warning' | 'destructive'
}

type ContentEmptyStateProps = {
  title: string
  description: string
  action?: StateAction
  icon?: LucideIcon
}

type ContentForbiddenStateProps = {
  description?: string
  redirectLabel?: string
  redirectPath?: string
}

type ContentActivationStoppedStateProps = {
  description: string
  redirectLabel?: string
  redirectPath?: string
  retryAction?: StateAction
  title: string
}

type SectionUnavailableCardProps = {
  title: string
  description: string
  action?: StateAction
}

const warningBannerClassName = 'border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'

function StateActionButton({ action }: { action: StateAction }) {
  return (
    <Button onClick={action.onClick} type='button' variant={action.variant ?? 'outline'}>
      {action.label}
    </Button>
  )
}

export function StateBanner({ title, description, action, tone = 'warning' }: StateBannerProps) {
  return (
    <Alert
      className={tone === 'warning' ? warningBannerClassName : undefined}
      variant={tone === 'destructive' ? 'destructive' : 'default'}
    >
      <AlertTriangle className='h-4 w-4' aria-hidden='true' />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <span>{description}</span>
        {action ? <StateActionButton action={action} /> : null}
      </AlertDescription>
    </Alert>
  )
}

export function ContentEmptyState({
  title,
  description,
  action,
  icon: Icon = BarChart3,
}: ContentEmptyStateProps) {
  return (
    <div className='flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-300 bg-background px-6 py-10 text-center'>
      <div className='flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
        <Icon className='h-7 w-7' aria-hidden='true' />
      </div>
      <h2 className='mt-5 text-xl font-semibold tracking-tight text-neutral-dark'>{title}</h2>
      <p className='mt-2 max-w-xl text-sm text-neutral-500'>{description}</p>
      {action ? (
        <div className='mt-5'>
          <StateActionButton action={action} />
        </div>
      ) : null}
    </div>
  )
}

export function ContentForbiddenState({
  description = 'Your current session does not have access to this owner workspace data. Switch roles or return to a safe route.',
  redirectLabel = 'Switch Role',
  redirectPath = '/role-picker',
}: ContentForbiddenStateProps) {
  const navigate = useNavigate()

  return (
    <Card className='border-red-200 bg-red-50/70 shadow-sm'>
      <CardHeader className='space-y-4'>
        <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-red-700'>
          <Lock className='h-5 w-5' aria-hidden='true' />
        </div>
        <div className='space-y-2'>
          <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>
            Access Denied
          </CardTitle>
          <p className='text-sm text-neutral-600'>{description}</p>
        </div>
      </CardHeader>
      <CardContent className='space-y-5'>
        <Alert variant='destructive'>
          <Lock className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Owner access required</AlertTitle>
          <AlertDescription>
            The route shell is still active, but the requested read model is outside the current
            session scope.
          </AlertDescription>
        </Alert>
        <div className='flex flex-col gap-3 sm:flex-row'>
          <Button className='sm:flex-1' onClick={() => navigate(redirectPath)} type='button'>
            {redirectLabel}
          </Button>
          <Button
            className='sm:flex-1'
            onClick={() => navigate(-1)}
            type='button'
            variant='outline'
          >
            <Undo2 className='h-4 w-4' aria-hidden='true' />
            Go Back
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function ContentActivationStoppedState({
  description,
  redirectLabel = 'Return To Safety',
  redirectPath,
  retryAction,
  title,
}: ContentActivationStoppedStateProps) {
  const navigate = useNavigate()

  return (
    <Card className='border-amber-200 bg-amber-50/80 shadow-sm'>
      <CardHeader className='space-y-4'>
        <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700'>
          <AlertTriangle className='h-5 w-5' aria-hidden='true' />
        </div>
        <div className='space-y-2'>
          <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>
            {title}
          </CardTitle>
          <p className='text-sm text-neutral-600'>{description}</p>
        </div>
      </CardHeader>
      <CardContent className='space-y-5'>
        <Alert className={warningBannerClassName}>
          <AlertTriangle className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Live activation paused</AlertTitle>
          <AlertDescription>
            This route stays fail-closed and will not fall back to legacy-only REST traffic while
            the lane B live gate is disabled or rolled back.
          </AlertDescription>
        </Alert>
        <div className='flex flex-col gap-3 sm:flex-row'>
          {retryAction ? (
            <Button className='sm:flex-1' onClick={retryAction.onClick} type='button'>
              {retryAction.label}
            </Button>
          ) : null}
          {redirectPath ? (
            <Button
              className='sm:flex-1'
              onClick={() => navigate(redirectPath)}
              type='button'
              variant='outline'
            >
              {redirectLabel}
            </Button>
          ) : null}
          <Button
            className='sm:flex-1'
            onClick={() => navigate(-1)}
            type='button'
            variant='outline'
          >
            <Undo2 className='h-4 w-4' aria-hidden='true' />
            Go Back
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function SectionUnavailableCard({
  title,
  description,
  action,
}: SectionUnavailableCardProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardContent className='flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between'>
        <div className='flex gap-4'>
          <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700'>
            <AlertTriangle className='h-5 w-5' aria-hidden='true' />
          </div>
          <div className='space-y-1'>
            <h3 className='text-base font-semibold text-neutral-dark'>{title}</h3>
            <p className='text-sm text-neutral-500'>{description}</p>
          </div>
        </div>
        {action ? (
          <Button
            className={cn(
              action.variant === 'outline' && 'border-neutral-200 bg-background text-neutral-dark',
            )}
            onClick={action.onClick}
            type='button'
            variant={action.variant ?? 'outline'}
          >
            <RotateCcw className='h-4 w-4' aria-hidden='true' />
            {action.label}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}
