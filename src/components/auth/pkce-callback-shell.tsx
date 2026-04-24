import { Loader2 } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function PkceCallbackShell() {
  return (
    <Card className='w-full max-w-md rounded-3xl border-border bg-surface/95 shadow-lg'>
      <CardHeader className='space-y-2 text-center'>
        <CardTitle>Authenticating...</CardTitle>
        <CardDescription>Securing your session</CardDescription>
      </CardHeader>
      <CardContent>
        <div aria-live='polite' className='flex flex-col items-center gap-3 text-center'>
          <div className='flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
            <Loader2 className='h-6 w-6 animate-spin' aria-hidden='true' />
          </div>
          <p className='max-w-xs text-sm text-neutral-500'>
            Completing the secure handshake before we open your workspace.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
