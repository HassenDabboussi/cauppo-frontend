import { Archive, ArrowUpRight, Eye, Inbox, Star, Undo2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export type ManagerFeedbackStatus = 'SUBMITTED' | 'READ' | 'ARCHIVED'

export type ManagerFeedbackRecord = {
  id: string
  customerName: string
  orderLabel: string
  orderStatusLabel: string
  rating: number
  status: ManagerFeedbackStatus
  orderPlacedAtLabel: string
  orderServedAtLabel: string
  orderTotalLabel: string
  acceptedByLabel: string
  itemContextLabel: string
  itemLines: readonly string[]
  submittedAtLabel: string
  submittedRelativeLabel: string
  summary: string
  tableLabel: string
  visitLabel: string
  tags: readonly string[]
  recommendedAction: string
  managerNote: string
}

type FeedbackTableProps = {
  records: ReadonlyArray<ManagerFeedbackRecord>
  visibleCount: number
  activeTab: 'submitted' | 'read' | 'archived' | 'all'
  onArchive: (feedbackId: string) => void
  onMarkRead: (feedbackId: string) => void
  onOpenDetails: (record: ManagerFeedbackRecord) => void
  onSelectAllVisible: (checked: boolean) => void
  onSelectRecord: (feedbackId: string, checked: boolean) => void
  onUnarchive: (feedbackId: string) => void
  selectedIds: ReadonlySet<string>
}

function getStatusBadgeClassName(status: ManagerFeedbackStatus) {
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

function getEmptyStateCopy(activeTab: FeedbackTableProps['activeTab']) {
  switch (activeTab) {
    case 'submitted':
      return 'No newly submitted feedback is waiting in the triage queue.'
    case 'read':
      return 'No reviewed feedback is waiting for archive.'
    case 'archived':
      return 'No archived feedback is available to restore right now.'
    default:
      return 'No feedback matches the current workspace view.'
  }
}

export function FeedbackTable({
  records,
  visibleCount,
  activeTab,
  onArchive,
  onMarkRead,
  onOpenDetails,
  onSelectAllVisible,
  onSelectRecord,
  onUnarchive,
  selectedIds,
}: FeedbackTableProps) {
  const selectedVisibleCount = records.filter((record) => selectedIds.has(record.id)).length
  const selectAllState =
    records.length === 0
      ? false
      : selectedVisibleCount === records.length
        ? true
        : selectedVisibleCount > 0
          ? 'indeterminate'
          : false

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardContent className='p-0'>
        <div className='flex flex-col gap-3 border-b border-neutral-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between'>
          <div className='space-y-1'>
            <h2 className='text-lg font-semibold text-neutral-dark'>Feedback queue</h2>
            <p className='text-sm text-neutral-500'>
              Review the restaurant queue, move feedback through the canonical lifecycle, and keep
              order context visible.
            </p>
          </div>

          <Badge className='border-neutral-200 bg-background text-neutral-600' variant='outline'>
            {visibleCount} visible entr{visibleCount === 1 ? 'y' : 'ies'}
          </Badge>
        </div>

        <div className='overflow-x-auto'>
          <Table>
            <TableHeader>
              <TableRow className='bg-background/70'>
                <TableHead className='w-12'>
                  <Checkbox
                    aria-label='Select all visible feedback'
                    checked={selectAllState}
                    disabled={records.length === 0}
                    onCheckedChange={(checked) => onSelectAllVisible(checked === true)}
                  />
                </TableHead>
                <TableHead>Guest</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead className='hidden lg:table-cell'>Submitted</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className='hidden xl:table-cell'>Order context</TableHead>
                <TableHead>Summary</TableHead>
                <TableHead className='text-right'>Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {records.length === 0 ? (
                <TableRow>
                  <TableCell className='py-12 text-center' colSpan={8}>
                    <div className='flex flex-col items-center gap-3 text-neutral-500'>
                      <div className='flex h-12 w-12 items-center justify-center rounded-full bg-background text-neutral-400'>
                        <Inbox className='h-5 w-5' />
                      </div>
                      <div className='space-y-1'>
                        <p className='text-sm font-medium text-neutral-dark'>Queue clear</p>
                        <p className='text-sm'>{getEmptyStateCopy(activeTab)}</p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              ) : null}

              {records.map((record) => {
                return (
                  <TableRow className='hover:bg-background/80' key={record.id}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Select feedback from ${record.customerName}`}
                        checked={selectedIds.has(record.id)}
                        onCheckedChange={(checked) => onSelectRecord(record.id, checked === true)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className='space-y-1.5'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <p className='font-medium text-neutral-dark'>{record.customerName}</p>
                          {record.tags.map((tag) => (
                            <Badge
                              className='border-neutral-200 bg-background text-neutral-600'
                              key={tag}
                              variant='outline'
                            >
                              {tag}
                            </Badge>
                          ))}
                        </div>
                        <p className='text-sm text-neutral-500'>{record.visitLabel}</p>
                        <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                          {record.tableLabel} · {record.submittedRelativeLabel}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className='flex items-center gap-2'>
                        <Star className='h-4 w-4 fill-primary/80 text-primary' />
                        <span className='font-medium text-neutral-dark'>
                          {record.rating.toFixed(1)}
                        </span>
                        <span className='text-sm text-neutral-500'>/ 5</span>
                      </div>
                    </TableCell>

                    <TableCell className='hidden lg:table-cell'>
                      <div className='space-y-1 text-sm text-neutral-500'>
                        <p>{record.submittedAtLabel}</p>
                        <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                          Latest guest signal
                        </p>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        className={cn('w-fit', getStatusBadgeClassName(record.status))}
                        variant='outline'
                      >
                        {record.status === 'SUBMITTED'
                          ? 'New'
                          : record.status === 'READ'
                            ? 'Read'
                            : 'Archived'}
                      </Badge>
                    </TableCell>

                    <TableCell className='hidden xl:table-cell'>
                      <div className='space-y-1 text-sm text-neutral-500'>
                        <p className='font-medium text-neutral-dark'>{record.orderLabel}</p>
                        <p>{record.managerNote}</p>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className='max-w-md space-y-2'>
                        <p className='text-sm leading-relaxed text-neutral-600'>{record.summary}</p>
                        <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                          Recommended next step: {record.recommendedAction}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell className='text-right'>
                      <div className='flex flex-wrap justify-end gap-2'>
                        <Button
                          aria-label={`Open feedback detail for ${record.customerName}`}
                          onClick={() => onOpenDetails(record)}
                          size='sm'
                          type='button'
                          variant='outline'
                        >
                          <Eye className='h-4 w-4' />
                          View
                        </Button>

                        {record.status === 'SUBMITTED' ? (
                          <Button
                            aria-label={`Mark ${record.customerName} feedback as read`}
                            onClick={() => onMarkRead(record.id)}
                            size='sm'
                            type='button'
                            variant='outline'
                          >
                            <ArrowUpRight className='h-4 w-4' />
                            Mark read
                          </Button>
                        ) : null}

                        {record.status === 'READ' ? (
                          <Button
                            aria-label={`Archive ${record.customerName} feedback`}
                            onClick={() => onArchive(record.id)}
                            size='sm'
                            type='button'
                            variant='outline'
                          >
                            <Archive className='h-4 w-4' />
                            Archive
                          </Button>
                        ) : null}

                        {record.status === 'ARCHIVED' ? (
                          <Button
                            aria-label={`Restore ${record.customerName} feedback to read`}
                            onClick={() => onUnarchive(record.id)}
                            size='sm'
                            type='button'
                            variant='ghost'
                          >
                            <Undo2 className='h-4 w-4' />
                            Unarchive
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
