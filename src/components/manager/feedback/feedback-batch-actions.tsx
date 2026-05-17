import { Archive, ArrowUpRight, CheckCheck, Undo2 } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export type FeedbackBatchAction = 'mark-read' | 'archive'

export type FeedbackBatchResult = {
  action: FeedbackBatchAction
  requestedCount: number
  skippedCount: number
  skippedReason: string
  updatedCount: number
}

type FeedbackBatchActionsProps = {
  archivedCount: number
  onArchiveSelected: () => void
  onClearSelection: () => void
  onMarkReadSelected: () => void
  readCount: number
  result: FeedbackBatchResult | null
  selectedCount: number
  submittedCount: number
}

function getResultTitle(result: FeedbackBatchResult) {
  if (result.skippedCount > 0) {
    return 'Partial batch result'
  }

  return result.action === 'mark-read' ? 'Batch read complete' : 'Batch archive complete'
}

function getResultDescription(result: FeedbackBatchResult) {
  const actionLabel = result.action === 'mark-read' ? 'marked as read' : 'archived'

  if (result.skippedCount > 0) {
    return `${result.updatedCount} of ${result.requestedCount} selected items were ${actionLabel}. ${result.skippedReason}`
  }

  return `${result.updatedCount} selected item${result.updatedCount === 1 ? '' : 's'} were ${actionLabel}.`
}

export function FeedbackBatchActions({
  archivedCount,
  onArchiveSelected,
  onClearSelection,
  onMarkReadSelected,
  readCount,
  result,
  selectedCount,
  submittedCount,
}: FeedbackBatchActionsProps) {
  const hasSelection = selectedCount > 0
  const canMarkRead = submittedCount > 0
  const canArchive = readCount > 0

  if (!hasSelection && result === null) {
    return null
  }

  return (
    <div className='space-y-3'>
      {hasSelection ? (
        <Card className='border-primary/15 bg-[linear-gradient(135deg,rgba(138,155,92,0.10),rgba(255,255,255,0.96))] shadow-sm'>
          <CardContent className='flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between'>
            <div className='space-y-3'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  {selectedCount} selected
                </Badge>
                <Badge className='border-neutral-200 bg-surface text-neutral-600' variant='outline'>
                  {submittedCount} new
                </Badge>
                <Badge className='border-neutral-200 bg-surface text-neutral-600' variant='outline'>
                  {readCount} read
                </Badge>
                <Badge className='border-neutral-200 bg-surface text-neutral-600' variant='outline'>
                  {archivedCount} archived
                </Badge>
              </div>

              <div className='space-y-1'>
                <h2 className='text-lg font-semibold text-neutral-dark'>Batch moderation</h2>
                <p className='text-sm leading-relaxed text-neutral-500'>
                  Batch read applies only to SUBMITTED feedback. Batch archive applies only to READ
                  feedback. Archived items stay excluded because ARCHIVED to READ must remain an
                  explicit unarchive action.
                </p>
              </div>
            </div>

            <div className='flex flex-wrap items-center justify-end gap-2'>
              <Button
                onClick={onMarkReadSelected}
                type='button'
                variant={canMarkRead ? 'default' : 'outline'}
              >
                <ArrowUpRight className='h-4 w-4' />
                Mark read
              </Button>
              <Button
                onClick={onArchiveSelected}
                type='button'
                variant={canArchive ? 'default' : 'outline'}
              >
                <Archive className='h-4 w-4' />
                Archive selected
              </Button>
              <Button onClick={onClearSelection} type='button' variant='ghost'>
                <Undo2 className='h-4 w-4' />
                Clear selection
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {result ? (
        <Alert
          className={
            result.skippedCount > 0
              ? 'border-amber-200 bg-amber-50/80 text-amber-950'
              : 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
          }
        >
          <CheckCheck
            className={
              result.skippedCount > 0 ? 'h-4 w-4 text-amber-800' : 'h-4 w-4 text-emerald-700'
            }
            aria-hidden='true'
          />
          <AlertTitle>{getResultTitle(result)}</AlertTitle>
          <AlertDescription>{getResultDescription(result)}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
