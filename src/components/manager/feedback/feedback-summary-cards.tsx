import { Archive, ChartColumnBig, Clock3, MessageSquareText, Star } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

export type ManagerFeedbackDistributionEntry = {
  count: number
  percentage: number
  rating: number
}

export type ManagerFeedbackSummary = {
  archivedCount: number
  averageRating: number
  distribution: ReadonlyArray<ManagerFeedbackDistributionEntry>
  periodLabel: string
  readCount: number
  submittedCount: number
  totalCount: number
}

type FeedbackSummaryCardsProps = {
  summary: ManagerFeedbackSummary
}

export function FeedbackSummaryCards({ summary }: FeedbackSummaryCardsProps) {
  return (
    <div className='space-y-4'>
      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <Card className='border-primary/15 bg-surface shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
              <Star className='h-5 w-5 fill-primary/80 text-primary' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Average rating</p>
              <p className='text-2xl font-semibold text-neutral-dark'>
                {summary.averageRating.toFixed(1)}
              </p>
              <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                {summary.periodLabel}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className='border-amber-200 bg-amber-50/80 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-900'>
              <Clock3 className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Needs triage</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.submittedCount}</p>
              <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                New submissions
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className='border-sky-200 bg-sky-50/80 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-800'>
              <MessageSquareText className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Reviewed</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.readCount}</p>
              <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                Ready to archive
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-background text-neutral-600'>
              <Archive className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Archived</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.archivedCount}</p>
              <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                Retained for follow-up
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardContent className='space-y-5 p-6'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
            <div className='space-y-1'>
              <div className='flex items-center gap-2'>
                <ChartColumnBig className='h-4 w-4 text-primary' aria-hidden='true' />
                <h2 className='text-lg font-semibold text-neutral-dark'>Rating distribution</h2>
              </div>
              <p className='text-sm text-neutral-500'>
                Keep the queue grounded in sentiment while triage stays centered on status
                transitions.
              </p>
            </div>

            <Badge className='border-neutral-200 bg-background text-neutral-600' variant='outline'>
              {summary.totalCount} total review{summary.totalCount === 1 ? '' : 's'}
            </Badge>
          </div>

          <div className='space-y-3'>
            {summary.distribution.map((entry) => (
              <div
                className='grid grid-cols-[3rem_minmax(0,1fr)_4rem] items-center gap-3'
                key={entry.rating}
              >
                <div className='flex items-center gap-1 text-sm font-medium text-neutral-dark'>
                  <span>{entry.rating}</span>
                  <Star className='h-3.5 w-3.5 fill-primary/80 text-primary' aria-hidden='true' />
                </div>
                <div className='h-2.5 overflow-hidden rounded-full bg-background'>
                  <div
                    className='h-full rounded-full bg-[linear-gradient(135deg,rgba(138,155,92,0.95),rgba(201,162,39,0.92))]'
                    style={{ width: `${Math.max(entry.percentage, entry.count > 0 ? 8 : 0)}%` }}
                  />
                </div>
                <p className='text-right text-sm text-neutral-500'>
                  {entry.count} · {entry.percentage}%
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
