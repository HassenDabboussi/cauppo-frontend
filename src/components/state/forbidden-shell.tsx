import { Lock, Undo2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type ForbiddenShellProps = {
  description?: string
  redirectPath?: string
  redirectLabel?: string
}

export function ForbiddenShell({
  description = 'This route is reserved for a different Cauppo role context. Switch roles or return to a safe entry point.',
  redirectPath = '/role-picker',
  redirectLabel = 'Switch Role',
}: ForbiddenShellProps) {
  const navigate = useNavigate()

  return (
    <div className='flex min-h-screen items-center justify-center px-4 py-10 md:px-8'>
      <Card className='w-full max-w-lg border-border/70 bg-surface/95 shadow-lg'>
        <CardHeader className='space-y-4'>
          <div className='flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600'>
            <Lock className='size-6' />
          </div>
          <div className='space-y-2'>
            <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>
              Access Denied
            </CardTitle>
            <p className='text-sm text-muted-foreground'>{description}</p>
          </div>
        </CardHeader>
        <CardContent className='space-y-5'>
          <Alert variant='destructive'>
            <Lock className='size-4' />
            <AlertTitle>Role access required</AlertTitle>
            <AlertDescription>
              Switch to an allowed role or return to a route that matches your current access scope.
            </AlertDescription>
          </Alert>
          <div className='flex flex-col gap-3 sm:flex-row'>
            <Button className='sm:flex-1' onClick={() => navigate(redirectPath)}>
              {redirectLabel}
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
