import { BellDot, MessageSquareMore, ReceiptText, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { formatRelativeTime } from '@/components/manager/manager-dashboard-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { OwnerAnalyticsRecentActivityEntry } from '@/contracts/rest/owner-analytics.contract'

type RecentActivityPanelProps = {
  activities?: ReadonlyArray<OwnerAnalyticsRecentActivityEntry>
  isLoading: boolean
}

const iconByType: Record<OwnerAnalyticsRecentActivityEntry['type'], LucideIcon> = {
  feedback_received: MessageSquareMore,
  order_created: ReceiptText,
  order_paid: BellDot,
  staff_changed: Users,
}

export function RecentActivityPanel({ activities, isLoading }: RecentActivityPanelProps) {
  if (isLoading) {
    return (
      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='pb-3'>
          <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-3'>
          {Array.from({ length: 4 }, (_, index) => `owner-activity-skeleton-${index + 1}`).map(
            (key) => (
              <div className='flex items-start gap-3 rounded-xl border border-neutral-200 p-3' key={key}>
                <Skeleton className='h-10 w-10 shrink-0 rounded-full bg-neutral-200' />
                <div className='flex-1 space-y-2'>
                  <Skeleton className='h-4 w-40 bg-neutral-200' />
                  <Skeleton className='h-4 w-28 bg-neutral-200' />
                </div>
              </div>
            ),
          )}
        </CardContent>
      </Card>
    )
  }

  if (!activities || activities.length === 0) {
    return (
      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='pb-3'>
          <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent className='p-4'>
          <Alert>
            <AlertDescription>
              Portfolio activity appears here once orders, feedback, or staffing events reach the
              owner analytics feed.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-3'>
        {activities.map((activity) => {
          const Icon =
            iconByType[activity.type as keyof typeof iconByType] ?? BellDot

          return (
            <div
              className='flex items-start gap-3 rounded-xl border border-neutral-200 bg-background px-3 py-3'
              key={activity.activityId}
            >
              <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <Icon className='h-4 w-4' aria-hidden='true' />
              </div>
              <div className='min-w-0 flex-1'>
                <div className='flex flex-wrap items-center gap-2'>
                  <p className='text-sm font-medium text-neutral-dark'>{activity.description}</p>
                  <span className='text-xs text-neutral-500'>{activity.restaurantName}</span>
                </div>
                <p className='mt-1 text-xs text-neutral-500'>{formatRelativeTime(activity.occurredAt)}</p>
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
