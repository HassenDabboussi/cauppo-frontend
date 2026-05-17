import { Archive, ArrowUpRight, MessageSquareText, Star, Undo2 } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

import type { ManagerFeedbackRecord, ManagerFeedbackStatus } from './feedback-table'

type FeedbackDetailSheetProps = {
  feedback: ManagerFeedbackRecord | null
  onArchive: (feedbackId: string) => void
  onMarkRead: (feedbackId: string) => void
  onOpenChange: (open: boolean) => void
  onUnarchive: (feedbackId: string) => void
  open: boolean
}

function getStatusTone(status: ManagerFeedbackStatus) {
  switch (status) {
    case 'SUBMITTED':
      return 'border-amber-200 bg-amber-50 text-amber-900'
    case 'READ':
      return 'border-sky-200 bg-sky-50 text-sky-800'
    case 'ARCHIVED':
      return 'border-neutral-200 bg-neutral-100 text-neutral-700'
    default:
      return 'border-neutral-200 bg-background text-neutral-600'
  }
}

function getStatusLabel(status: ManagerFeedbackStatus) {
  switch (status) {
    case 'SUBMITTED':
      return 'New'
    case 'READ':
      return 'Read'
    case 'ARCHIVED':
      return 'Archived'
    default:
      return status
  }
}

function getLifecycleCopy(status: ManagerFeedbackStatus) {
  switch (status) {
    case 'SUBMITTED':
      return 'Mark this feedback as read before it can move into the archive.'
    case 'READ':
      return 'This feedback has been reviewed and can now move into ARCHIVED.'
    case 'ARCHIVED':
      return 'Archived feedback stays readable. Moving it back to READ requires an explicit unarchive action.'
    default:
      return 'Managers keep feedback in the canonical moderation lifecycle.'
  }
}

export function FeedbackDetailSheet({
  feedback,
  onArchive,
  onMarkRead,
  onOpenChange,
  onUnarchive,
  open,
}: FeedbackDetailSheetProps) {
  return (
    <Sheet onOpenChange={onOpenChange} open={open && feedback !== null}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-xl' side='right'>
        {feedback ? (
          <div className='flex h-full flex-col gap-6 p-6'>
            <SheetHeader>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className={cn('w-fit', getStatusTone(feedback.status))} variant='outline'>
                  {getStatusLabel(feedback.status)}
                </Badge>
                <Badge
                  className='border-neutral-200 bg-background text-neutral-600'
                  variant='outline'
                >
                  {feedback.orderLabel}
                </Badge>
              </div>
              <SheetTitle>{feedback.customerName}</SheetTitle>
              <SheetDescription>
                {feedback.visitLabel} · {feedback.tableLabel} · {feedback.submittedAtLabel}
              </SheetDescription>
            </SheetHeader>

            <div className='space-y-4'>
              <Card className='border-neutral-200 bg-surface shadow-none'>
                <CardContent className='space-y-4 p-5'>
                  <div className='flex items-center gap-2 text-sm font-medium text-neutral-dark'>
                    <Star className='h-4 w-4 fill-primary/80 text-primary' aria-hidden='true' />
                    {feedback.rating.toFixed(1)} / 5 rating
                  </div>
                  <p className='text-sm leading-relaxed text-neutral-600'>{feedback.summary}</p>
                  <div className='flex flex-wrap gap-2'>
                    {feedback.tags.map((tag) => (
                      <Badge
                        className='border-neutral-200 bg-background text-neutral-600'
                        key={tag}
                        variant='outline'
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className='border-neutral-200 bg-surface shadow-none'>
                <CardContent className='space-y-4 p-5'>
                  <div className='space-y-1'>
                    <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                      Order context
                    </p>
                    <p className='text-sm leading-relaxed text-neutral-600'>
                      {feedback.managerNote}
                    </p>
                  </div>

                  <div className='grid gap-3 sm:grid-cols-2'>
                    <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                      <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                        Order status
                      </p>
                      <p className='mt-2 text-sm font-medium text-neutral-dark'>
                        {feedback.orderStatusLabel}
                      </p>
                      <p className='mt-1 text-sm text-neutral-500'>{feedback.orderLabel}</p>
                    </div>
                    <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                      <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                        Submitted
                      </p>
                      <p className='mt-2 text-sm font-medium text-neutral-dark'>
                        {feedback.submittedAtLabel}
                      </p>
                      <p className='mt-1 text-sm text-neutral-500'>
                        {feedback.submittedRelativeLabel}
                      </p>
                    </div>
                    <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                      <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                        Placed
                      </p>
                      <p className='mt-2 text-sm font-medium text-neutral-dark'>
                        {feedback.orderPlacedAtLabel}
                      </p>
                      <p className='mt-1 text-sm text-neutral-500'>{feedback.orderTotalLabel}</p>
                    </div>
                    <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                      <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                        Service handoff
                      </p>
                      <p className='mt-2 text-sm font-medium text-neutral-dark'>
                        {feedback.acceptedByLabel}
                      </p>
                      <p className='mt-1 text-sm text-neutral-500'>{feedback.orderServedAtLabel}</p>
                    </div>
                    <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                      <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                        Next allowed action
                      </p>
                      <p className='mt-2 text-sm font-medium text-neutral-dark'>
                        {feedback.recommendedAction}
                      </p>
                      <p className='mt-1 text-sm text-neutral-500'>
                        {getLifecycleCopy(feedback.status)}
                      </p>
                    </div>
                  </div>

                  <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                    <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                      Order items
                    </p>
                    <p className='mt-2 text-sm text-neutral-600'>{feedback.itemContextLabel}</p>
                    {feedback.itemLines.length > 0 ? (
                      <ul className='mt-3 space-y-2 text-sm text-neutral-dark'>
                        {feedback.itemLines.map((itemLine) => (
                          <li key={itemLine}>{itemLine}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              <Alert className='border-primary/15 bg-primary/5'>
                <MessageSquareText className='h-4 w-4 text-primary' aria-hidden='true' />
                <AlertTitle>Manager moderation stays explicit</AlertTitle>
                <AlertDescription>
                  {feedback.status === 'ARCHIVED'
                    ? 'ARCHIVED feedback never returns to READ as a side effect. Use the explicit unarchive action below when follow-up needs to reopen.'
                    : 'This detail panel keeps order context visible so managers can review feedback without losing the canonical moderation sequence.'}
                </AlertDescription>
              </Alert>
            </div>

            <SheetFooter>
              <Button onClick={() => onOpenChange(false)} type='button' variant='outline'>
                Close
              </Button>
              {feedback.status === 'SUBMITTED' ? (
                <Button onClick={() => onMarkRead(feedback.id)} type='button'>
                  <ArrowUpRight className='h-4 w-4' />
                  Mark read
                </Button>
              ) : null}
              {feedback.status === 'READ' ? (
                <Button onClick={() => onArchive(feedback.id)} type='button'>
                  <Archive className='h-4 w-4' />
                  Archive
                </Button>
              ) : null}
              {feedback.status === 'ARCHIVED' ? (
                <Button onClick={() => onUnarchive(feedback.id)} type='button'>
                  <Undo2 className='h-4 w-4' />
                  Unarchive to read
                </Button>
              ) : null}
            </SheetFooter>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
