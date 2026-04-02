import { Compass, MoveLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function NotFoundShell() {
  const navigate = useNavigate()

  return (
    <div className='flex min-h-screen items-center justify-center px-4 py-10 md:px-8'>
      <Card className='w-full max-w-md border-border/70 bg-surface/95 text-center shadow-lg'>
        <CardHeader className='items-center space-y-4'>
          <div className='flex size-16 items-center justify-center rounded-3xl bg-primary/10 text-primary'>
            <Compass className='size-7' />
          </div>
          <div className='space-y-2'>
            <p className='text-5xl font-bold tracking-tight text-primary'>404</p>
            <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>
              Page Not Found
            </CardTitle>
            <p className='text-sm text-muted-foreground'>
              The route exists in neither the shared shell nor the current Sprint 8 scope.
            </p>
          </div>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 sm:flex-row'>
          <Button
            className='bg-primary text-white hover:bg-primary/90 sm:flex-1'
            onClick={() => navigate('/')}
          >
            Go Home
          </Button>
          <Button className='sm:flex-1' onClick={() => navigate(-1)} variant='outline'>
            <MoveLeft className='size-4' />
            Go Back
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
