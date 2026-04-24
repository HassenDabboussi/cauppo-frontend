import { MessageSquareText, Star } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  OwnerAnalyticsFeedbackGlobalResponse,
  OwnerAnalyticsRatingBucket,
  OwnerAnalyticsRatingDistribution,
} from '@/contracts/rest/owner-analytics.contract'

const ratingBuckets: ReadonlyArray<OwnerAnalyticsRatingBucket> = ['5', '4', '3', '2', '1']

const emptyDistribution: OwnerAnalyticsRatingDistribution = {
  '1': 0,
  '2': 0,
  '3': 0,
  '4': 0,
  '5': 0,
}

type FeedbackSummaryCardProps = {
  feedback?: Pick<
    OwnerAnalyticsFeedbackGlobalResponse,
    'averageRating' | 'ratingDistribution' | 'totalReviews'
  >
  isLoading: boolean
  isUnavailable?: boolean
}

export function FeedbackSummaryCard({
  feedback,
  isLoading,
  isUnavailable = false,
}: FeedbackSummaryCardProps) {
  const distribution = feedback?.ratingDistribution ?? emptyDistribution
  const largestBucket = Math.max(1, ...Object.values(distribution))
  const averageRating = feedback?.averageRating ?? 0
  const totalReviews = feedback?.totalReviews ?? 0

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='flex flex-col gap-4 pb-4 sm:flex-row sm:items-start sm:justify-between'>
        <div className='space-y-2'>
          <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
            Average Rating
          </CardTitle>
          <p className='max-w-xl text-sm text-neutral-500'>
            Organization-wide satisfaction across every restaurant, presented as a read-only rollup.
          </p>
        </div>
        <Badge className='bg-primary/10 text-primary' variant='secondary'>
          Read only
        </Badge>
      </CardHeader>

      <CardContent className='grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]'>
        <div className='rounded-2xl border border-neutral-200 bg-background px-5 py-5'>
          <div className='flex items-center gap-2 text-neutral-500'>
            <Star className='h-4 w-4 text-accent' aria-hidden='true' />
            <span className='text-xs font-medium uppercase tracking-[0.16em]'>Global score</span>
          </div>

          {isLoading ? (
            <div className='mt-4 space-y-3'>
              <Skeleton className='h-12 w-32 bg-neutral-200' />
              <Skeleton className='h-4 w-28 bg-neutral-200' />
            </div>
          ) : isUnavailable ? (
            <>
              <p className='mt-4 text-4xl font-bold tracking-tight text-neutral-400'>—</p>
              <div className='mt-4 flex items-center gap-2 text-sm text-neutral-500'>
                <MessageSquareText className='h-4 w-4' aria-hidden='true' />
                <span>Global feedback analytics are temporarily unavailable.</span>
              </div>
            </>
          ) : (
            <>
              <p className='mt-4 text-4xl font-bold tracking-tight text-primary'>
                {averageRating.toFixed(1)}
                <span className='ml-2 text-lg font-semibold text-neutral-500'>/ 5.0</span>
              </p>
              <div className='mt-4 flex items-center gap-2 text-sm text-neutral-500'>
                <MessageSquareText className='h-4 w-4' aria-hidden='true' />
                <span>
                  {totalReviews} review{totalReviews === 1 ? '' : 's'} across the organization
                </span>
              </div>
            </>
          )}
        </div>

        <div className='space-y-3'>
          <div className='flex items-center justify-between gap-3'>
            <p className='text-xs font-medium uppercase tracking-[0.16em] text-neutral-500'>
              Rating Distribution
            </p>
            {!isLoading ? (
              <Badge
                className='border-neutral-200 bg-background text-neutral-500'
                variant='outline'
              >
                Aggregate first
              </Badge>
            ) : null}
          </div>

          {ratingBuckets.map((bucket) => {
            const count = distribution[bucket]
            const width = count === 0 ? 0 : (count / largestBucket) * 100

            return (
              <div
                className='grid grid-cols-[3.5rem_minmax(0,1fr)_3rem] items-center gap-3'
                key={bucket}
              >
                <span className='text-sm font-medium text-neutral-dark'>{bucket} star</span>
                {isLoading ? (
                  <Skeleton className='h-2.5 w-full rounded-full bg-neutral-200' />
                ) : (
                  <div className='h-2.5 overflow-hidden rounded-full bg-neutral-200'>
                    <div
                      className='h-full rounded-full bg-primary transition-[width] duration-300 ease-out'
                      style={{ width: `${isUnavailable ? 0 : width}%` }}
                    />
                  </div>
                )}
                {isLoading ? (
                  <Skeleton className='h-4 w-8 bg-neutral-200' />
                ) : (
                  <span className='text-right text-sm text-neutral-500'>
                    {isUnavailable ? '—' : count}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
