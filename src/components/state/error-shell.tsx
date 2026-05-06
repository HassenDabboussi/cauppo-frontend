import { AlertCircle, RotateCcw, Undo2 } from 'lucide-react'
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router-dom'

import { ForbiddenShell } from '@/components/state/forbidden-shell'
import { NotFoundShell } from '@/components/state/not-found-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type RecoverableErrorShellProps = {
  message?: string
  title?: string
}

const isLocalhostHost = (hostname: string) =>
  hostname === 'localhost' || hostname.endsWith('.localhost')

export function RecoverableErrorShell({
  message = 'The route shell loaded, but the current page hit an unexpected problem. Retry the request or return to a known route.',
  title = 'Something went wrong',
}: RecoverableErrorShellProps) {
  const navigate = useNavigate()
  const routeError = useRouteError()

  let resolvedTitle = title
  let resolvedMessage = message
  const showLocalDiagnostics = isLocalhostHost(window.location.hostname)

  if (isRouteErrorResponse(routeError)) {
    if (routeError.status === 403) {
      return <ForbiddenShell />
    }

    if (routeError.status === 404 && !showLocalDiagnostics) {
      return <NotFoundShell />
    }

    resolvedTitle = routeError.statusText || title
    resolvedMessage = typeof routeError.data === 'string' ? routeError.data : message
  } else if (routeError instanceof Error) {
    resolvedMessage = routeError.message
  }

  return (
    <div className='flex min-h-screen items-center justify-center px-4 py-10 md:px-8'>
      <Card className='w-full max-w-xl border-border/70 bg-surface/95 shadow-lg'>
        <CardHeader className='space-y-4'>
          <div className='flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600'>
            <AlertCircle className='size-6' />
          </div>
          <div className='space-y-2'>
            <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>
              {resolvedTitle}
            </CardTitle>
            <p className='text-sm text-muted-foreground'>{resolvedMessage}</p>
            {showLocalDiagnostics && isRouteErrorResponse(routeError) ? (
              <p className='text-xs text-muted-foreground'>
                Route response: {routeError.status} {routeError.statusText || 'Unknown status'}
              </p>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className='space-y-5'>
          <Alert variant='destructive'>
            <AlertCircle className='size-4' />
            <AlertTitle>Recoverable route failure</AlertTitle>
            <AlertDescription>
              The shared route shell stayed mounted, so you can safely retry without losing the
              application boundary.
            </AlertDescription>
          </Alert>
          <div className='flex flex-col gap-3 sm:flex-row'>
            <Button className='sm:flex-1' onClick={() => window.location.reload()}>
              <RotateCcw className='size-4' />
              Retry
            </Button>
            <Button className='sm:flex-1' onClick={() => navigate(-1)} variant='outline'>
              <Undo2 className='size-4' />
              Go Back
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
