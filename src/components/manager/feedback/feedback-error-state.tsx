import { AlertTriangle, Inbox } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

export type FeedbackErrorStateVariant = 'degraded-summary' | 'empty'

type FeedbackErrorStateProps = {
  variant: FeedbackErrorStateVariant
}

export function FeedbackErrorState({ variant }: FeedbackErrorStateProps) {
  if (variant === 'degraded-summary') {
    return (
      <Alert className='border-amber-200 bg-amber-50/80 text-amber-950'>
        <AlertTriangle className='h-4 w-4 text-amber-800' aria-hidden='true' />
        <AlertTitle>Summary is temporarily degraded</AlertTitle>
        <AlertDescription>
          Summary cards are showing local preview values while live summary wiring is still pending.
          The feedback queue and manager-only lifecycle controls below remain available, and
          archived feedback still requires explicit unarchive.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Card className='border-dashed border-neutral-300 bg-surface shadow-sm'>
      <CardContent className='flex flex-col items-center gap-4 px-6 py-14 text-center'>
        <div className='flex h-14 w-14 items-center justify-center rounded-full bg-background text-neutral-500'>
          <Inbox className='h-6 w-6' aria-hidden='true' />
        </div>
        <div className='space-y-2'>
          <div className='flex justify-center'>
            <Badge className='border-neutral-200 bg-background text-neutral-600' variant='outline'>
              Feedback queue empty
            </Badge>
          </div>
          <h2 className='text-xl font-semibold text-neutral-dark'>
            No guest feedback is available yet
          </h2>
          <p className='max-w-xl text-sm leading-relaxed text-neutral-500'>
            Feedback appears here after served orders receive a customer rating or comment. When new
            items arrive, managers move them through SUBMITTED, READ, and ARCHIVED without skipping
            the explicit unarchive rule.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
