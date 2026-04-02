import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

type LoadingShellProps = {
  title?: string
  description?: string
}

export function LoadingShell({
  title = 'Loading your workspace',
  description = 'Preparing shared state, routes, and the next screen.',
}: LoadingShellProps) {
  return (
    <div
      aria-label='Loading…'
      aria-live='polite'
      className='flex min-h-screen items-center justify-center px-4 py-10 md:px-8'
    >
      <Card className='w-full max-w-xl border-border/70 bg-surface/95 shadow-lg'>
        <CardHeader className='space-y-2'>
          <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>
            {title}
          </CardTitle>
          <p className='text-sm text-muted-foreground'>{description}</p>
        </CardHeader>
        <CardContent className='space-y-4'>
          <Skeleton className='h-6 w-2/5' />
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-4/5' />
          <div className='grid gap-3 md:grid-cols-2'>
            <Skeleton className='h-28 w-full rounded-2xl' />
            <Skeleton className='h-28 w-full rounded-2xl' />
          </div>
          <Skeleton className='h-11 w-full rounded-xl' />
        </CardContent>
      </Card>
    </div>
  )
}
