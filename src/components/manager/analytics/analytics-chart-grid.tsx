import { BarChart3, Clock3, PieChart, Table2 } from 'lucide-react'

import { AnalyticsEmptyState } from '@/components/manager/analytics/analytics-empty-state'
import { AnalyticsErrorState } from '@/components/manager/analytics/analytics-error-state'
import { AnalyticsFreshnessNote } from '@/components/manager/analytics/analytics-freshness-note'
import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { OrdersByHourChart } from '@/components/manager/charts/orders-by-hour-chart'
import { RevenueByCategoryChart } from '@/components/manager/charts/revenue-by-category-chart'
import { RevenueTrendChart } from '@/components/manager/charts/revenue-trend-chart'
import { TableSkeletonRow } from '@/components/manager/table-skeleton-row'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type {
  ManagerAnalyticsStatsSuccessResponse,
  OrderStatus,
} from '@/contracts/rest/manager-analytics.contract'

const statusPresentation: Record<OrderStatus, { accentClass: string; label: string }> = {
  ACCEPTED: { accentClass: 'bg-emerald-500', label: 'Accepted' },
  CANCELLED: { accentClass: 'bg-red-500', label: 'Cancelled' },
  PAID: { accentClass: 'bg-neutral-500', label: 'Paid' },
  PENDING: { accentClass: 'bg-amber-500', label: 'Pending' },
  PREPARING: { accentClass: 'bg-sky-500', label: 'Preparing' },
  READY: { accentClass: 'bg-accent', label: 'Ready' },
  SERVED: { accentClass: 'bg-primary', label: 'Served' },
}

type AnalyticsChartGridProps = {
  customRangeValidationMessage?: string | null
  errorMessage?: string | null
  isLoading: boolean
  onRetry: () => void
  stats?: ManagerAnalyticsStatsSuccessResponse
}

function renderPanelState({
  customRangeValidationMessage,
  emptyDescription,
  errorDescription,
  errorTitle,
  isEmpty,
  isPartial,
  view,
}: {
  customRangeValidationMessage?: string | null
  emptyDescription?: string
  errorDescription: string
  errorTitle: string
  isEmpty: boolean
  isPartial: boolean
  view: 'category' | 'order-status' | 'peak-hour' | 'revenue' | 'top-item'
}) {
  if (customRangeValidationMessage) {
    return (
      <AnalyticsErrorState
        description={customRangeValidationMessage}
        title='Invalid custom date range'
        tone='invalid-range'
      />
    )
  }

  if (isPartial) {
    return (
      <AnalyticsErrorState description={errorDescription} title={errorTitle} tone='partial-data' />
    )
  }

  if (isEmpty) {
    return <AnalyticsEmptyState description={emptyDescription} view={view} />
  }

  return null
}

function OrdersByStatusPanel({ stats }: { stats?: ManagerAnalyticsStatsSuccessResponse }) {
  const statusEntries = Object.entries(stats?.ordersByStatus ?? {}).filter((entry) => {
    const count = entry[1]
    return typeof count === 'number' && count > 0
  }) as Array<[OrderStatus, number]>
  const totalOrders = statusEntries.reduce((runningTotal, [, count]) => runningTotal + count, 0)

  if (statusEntries.length === 0 || totalOrders === 0) {
    return (
      <Alert>
        <AlertTitle>No order-status distribution yet</AlertTitle>
        <AlertDescription>
          Orders will populate this breakdown once the selected period contains completed or
          cancelled service activity.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className='space-y-4'>
      {statusEntries.map(([status, count]) => {
        const percentage = (count / totalOrders) * 100
        const presentation = statusPresentation[status]

        return (
          <div className='space-y-2' key={status}>
            <div className='flex items-center justify-between gap-3'>
              <div className='flex items-center gap-2'>
                <span className={`h-2.5 w-2.5 rounded-full ${presentation.accentClass}`} />
                <span className='text-sm font-medium text-neutral-dark'>{presentation.label}</span>
              </div>
              <div className='flex items-center gap-2'>
                <Badge
                  className='border-neutral-200 bg-background text-neutral-dark'
                  variant='outline'
                >
                  {count}
                </Badge>
                <span className='w-12 text-right text-xs text-neutral-500'>
                  {percentage.toFixed(1)}%
                </span>
              </div>
            </div>
            <div className='h-2 overflow-hidden rounded-full bg-neutral-100'>
              <div
                className={`h-full rounded-full ${presentation.accentClass}`}
                style={{ width: `${Math.max(percentage, 6)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function TopItemsTable({ stats }: { stats?: ManagerAnalyticsStatsSuccessResponse }) {
  if (!stats?.topItems.length) {
    return (
      <Alert>
        <AlertTitle>No top-item history for this period</AlertTitle>
        <AlertDescription>
          The table stays explicit when no best-selling items exist so the manager never mistakes an
          empty surface for a loading defect.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className='hover:bg-transparent'>
          <TableHead className='w-12 text-xs uppercase tracking-wide text-neutral-500'>#</TableHead>
          <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>Item</TableHead>
          <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
            Orders
          </TableHead>
          <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
            Revenue
          </TableHead>
          <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
            Share
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stats.topItems.map((item, index) => (
          <TableRow className='hover:bg-background/80' key={item.menuItemId}>
            <TableCell className='text-center text-sm font-semibold text-neutral-500'>
              {index + 1}
            </TableCell>
            <TableCell className='text-sm font-medium text-neutral-dark'>{item.name}</TableCell>
            <TableCell className='text-right text-sm text-neutral-dark'>
              {item.orderedCount}
            </TableCell>
            <TableCell className='text-right text-sm font-medium text-primary'>
              {formatCurrency(item.revenue)}
            </TableCell>
            <TableCell className='text-right text-sm text-neutral-500'>
              {item.percentageOfOrders.toFixed(1)}%
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function AnalyticsChartGrid({
  customRangeValidationMessage,
  errorMessage,
  isLoading,
  onRetry,
  stats,
}: AnalyticsChartGridProps) {
  if (isLoading) {
    return (
      <div className='space-y-4'>
        <Skeleton className='h-80 w-full rounded-3xl bg-neutral-200' />
        <div className='grid gap-4 xl:grid-cols-2'>
          <Skeleton className='h-80 rounded-3xl bg-neutral-200' />
          <Skeleton className='h-80 rounded-3xl bg-neutral-200' />
        </div>
        <div className='grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]'>
          <Skeleton className='h-80 rounded-3xl bg-neutral-200' />
          <Skeleton className='h-80 rounded-3xl bg-neutral-200' />
        </div>
        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardHeader>
            <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
              Top Items
            </CardTitle>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='w-12 text-xs uppercase tracking-wide text-neutral-500'>
                    #
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Item
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    Orders
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    Revenue
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    Share
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from(
                  { length: 6 },
                  (_, index) => `analytics-top-items-skeleton-${index + 1}`,
                ).map((key) => (
                  <TableSkeletonRow cols={5} key={key} />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!stats && customRangeValidationMessage) {
    return (
      <AnalyticsErrorState
        description={customRangeValidationMessage}
        title='Invalid custom date range'
        tone='invalid-range'
      />
    )
  }

  if (!stats) {
    return (
      <AnalyticsErrorState
        action={{ label: 'Retry', onClick: onRetry }}
        description={errorMessage ?? 'Unable to load analytics for this route right now.'}
        title='Analytics unavailable'
        tone='partial-data'
      />
    )
  }

  const hasRevenueData =
    stats.freshness.status !== 'unavailable' &&
    (stats.summary.totalRevenue > 0 || stats.revenueByDay.some((point) => point.revenue > 0))
  const hasStatusData = Object.values(stats.ordersByStatus).some(
    (value) => typeof value === 'number' && value > 0,
  )
  const hasCategoryData =
    stats.freshness.status !== 'unavailable' &&
    (stats.summary.totalRevenue > 0 || stats.revenueByCategory.some((point) => point.revenue > 0))
  const hasPeakData =
    stats.freshness.status !== 'unavailable' &&
    (Boolean(stats.summary.peakHour) || stats.ordersByHour.length > 0)

  const revenueState = renderPanelState({
    customRangeValidationMessage,
    errorDescription:
      'Summary revenue exists, but the day-level revenue trend is incomplete for this range. The route marks that as partial data instead of drawing a misleading chart.',
    errorTitle: 'Revenue trend is incomplete',
    isEmpty: !hasRevenueData,
    isPartial: stats.summary.totalRevenue > 0 && stats.revenueByDay.length === 0,
    view: 'revenue',
  })
  const statusState = renderPanelState({
    customRangeValidationMessage,
    errorDescription:
      'Orders exist for this range, but the final status totals are incomplete. The route keeps that gap explicit.',
    errorTitle: 'Order-status data is incomplete',
    isEmpty: !hasStatusData,
    isPartial: stats.summary.totalOrders > 0 && !hasStatusData,
    view: 'order-status',
  })
  const categoryState = renderPanelState({
    customRangeValidationMessage,
    errorDescription:
      'Revenue exists for this range, but category attribution is incomplete. The category view stays in a partial state instead of implying zero contribution.',
    errorTitle: 'Category revenue is incomplete',
    isEmpty: !hasCategoryData,
    isPartial: stats.summary.totalRevenue > 0 && stats.revenueByCategory.length === 0,
    view: 'category',
  })
  const peakState = renderPanelState({
    customRangeValidationMessage,
    errorDescription:
      'Orders exist for this range, but the hourly pattern or peak-hour summary is incomplete. The peak-service view stays explicit.',
    errorTitle: 'Peak-hour view is incomplete',
    isEmpty: !hasPeakData,
    isPartial:
      stats.summary.totalOrders > 0 && (!stats.summary.peakHour || stats.ordersByHour.length === 0),
    view: 'peak-hour',
  })
  const topItemState = renderPanelState({
    customRangeValidationMessage,
    errorDescription:
      'Orders exist for this range, but item-level attribution is incomplete. The route keeps top-item reporting in a partial state instead of implying no best sellers.',
    errorTitle: 'Top-item data is incomplete',
    isEmpty: !stats.topItems.length && stats.summary.totalOrders === 0,
    isPartial: stats.summary.totalOrders > 0 && stats.topItems.length === 0,
    view: 'top-item',
  })

  return (
    <div className='space-y-4'>
      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='pb-3'>
          <div className='flex flex-wrap items-start justify-between gap-3'>
            <div className='space-y-1'>
              <CardTitle className='flex items-center gap-2 text-base font-semibold text-neutral-dark'>
                <BarChart3 className='h-4 w-4 text-primary' />
                Revenue trend
              </CardTitle>
              <p className='text-sm text-neutral-500'>Daily revenue across the selected period.</p>
            </div>
            <AnalyticsFreshnessNote compact freshness={stats.freshness} />
          </div>
        </CardHeader>
        <CardContent className='h-80 p-5 pt-0'>
          {revenueState ?? (
            <RevenueTrendChart
              data={stats.revenueByDay.map((point) => ({
                label: point.date,
                value: point.revenue,
              }))}
              height={320}
            />
          )}
        </CardContent>
      </Card>

      <div className='grid gap-4 xl:grid-cols-2'>
        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardHeader className='pb-3'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <CardTitle className='text-base font-semibold text-neutral-dark'>
                Orders by status
              </CardTitle>
              <AnalyticsFreshnessNote compact freshness={stats.freshness} />
            </div>
          </CardHeader>
          <CardContent className='space-y-3 p-5 pt-0'>
            {statusState ?? <OrdersByStatusPanel stats={stats} />}
          </CardContent>
        </Card>

        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardHeader className='pb-3'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <CardTitle className='flex items-center gap-2 text-base font-semibold text-neutral-dark'>
                <PieChart className='h-4 w-4 text-primary' />
                Revenue by category
              </CardTitle>
              <AnalyticsFreshnessNote compact freshness={stats.freshness} />
            </div>
          </CardHeader>
          <CardContent className='h-80 p-5 pt-0'>
            {categoryState ?? (
              <RevenueByCategoryChart data={stats.revenueByCategory} height={272} />
            )}
          </CardContent>
        </Card>
      </div>

      <div className='grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]'>
        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardHeader className='pb-3'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <CardTitle className='text-base font-semibold text-neutral-dark'>
                Orders by hour
              </CardTitle>
              <AnalyticsFreshnessNote compact freshness={stats.freshness} />
            </div>
          </CardHeader>
          <CardContent className='h-80 p-5 pt-0'>
            {peakState ?? <OrdersByHourChart data={stats.ordersByHour} height={272} />}
          </CardContent>
        </Card>

        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardHeader className='pb-3'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <CardTitle className='flex items-center gap-2 text-base font-semibold text-neutral-dark'>
                <Clock3 className='h-4 w-4 text-primary' />
                Peak service window
              </CardTitle>
              <AnalyticsFreshnessNote compact freshness={stats.freshness} />
            </div>
          </CardHeader>
          <CardContent className='flex h-full min-h-80 flex-col justify-between gap-6 p-5 pt-0'>
            {peakState ?? (
              <>
                <div className='rounded-3xl border border-primary/10 bg-primary/5 p-5'>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Peak hour
                  </p>
                  <p className='mt-3 text-4xl font-semibold tracking-tight text-neutral-dark'>
                    {stats.summary.peakHour || 'Unavailable'}
                  </p>
                  <p className='mt-2 text-sm text-neutral-600'>
                    Busiest service period in the selected range.
                  </p>
                </div>
                <div className='rounded-3xl border border-neutral-200 bg-background p-5'>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Peak day
                  </p>
                  <p className='mt-3 text-2xl font-semibold text-neutral-dark'>
                    {stats.summary.peakDay || 'Unavailable'}
                  </p>
                  <p className='mt-2 text-sm text-neutral-600'>
                    Useful for staffing, prep, and promo timing decisions.
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='pb-3'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <CardTitle className='flex items-center gap-2 text-base font-semibold text-neutral-dark'>
              <Table2 className='h-4 w-4 text-primary' />
              Top performing items
            </CardTitle>
            <AnalyticsFreshnessNote compact freshness={stats.freshness} />
          </div>
        </CardHeader>
        <CardContent className='p-0'>{topItemState ?? <TopItemsTable stats={stats} />}</CardContent>
      </Card>
    </div>
  )
}
