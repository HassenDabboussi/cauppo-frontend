import { ArrowRight, Clock3, Loader2, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import { RevenueTrendChart } from '@/components/manager/charts/revenue-trend-chart'
import { ContentActivationStoppedState } from '@/components/state/read-state'
import { formatDashboardDate } from '@/components/manager/manager-dashboard-helpers'
import { OverviewEmptyState } from '@/components/manager/overview/overview-empty-state'
import { OverviewErrorState } from '@/components/manager/overview/overview-error-state'
import { OverviewFreshnessBadge } from '@/components/manager/overview/overview-freshness-badge'
import { OverviewKpiGrid } from '@/components/manager/overview/overview-kpi-grid'
import { PopularItemsPanel } from '@/components/manager/overview/popular-items-panel'
import { RecentOrdersPanel } from '@/components/manager/overview/recent-orders-panel'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { ManagerAnalyticsRevenueTrendPoint } from '@/contracts/rest/manager-analytics.contract'
import { resolveActiveRoleProtectedRestGateFailure } from '@/lib/active-role-protected-rest'
import { useGetManagerOverviewQuery } from '@/services/api/analytics-api'

function hasOverviewActivity(overview: {
  activeOrdersCount: number
  popularItems: ReadonlyArray<unknown>
  recentOrders: ReadonlyArray<unknown>
  revenueTrend: ReadonlyArray<unknown>
  servedOrdersCount: number
  todayOrdersCount: number
  todayRevenue: number
}) {
  return (
    overview.todayRevenue > 0 ||
    overview.todayOrdersCount > 0 ||
    overview.activeOrdersCount > 0 ||
    overview.servedOrdersCount > 0 ||
    overview.revenueTrend.length > 0 ||
    overview.recentOrders.length > 0 ||
    overview.popularItems.length > 0
  )
}

function RevenueTrendPanel({
  isLoading,
  onOpenAnalytics,
  onRetry,
  overview,
  overviewHasActivity,
}: {
  isLoading: boolean
  onOpenAnalytics: () => void
  onRetry: () => void
  overview?: ReturnType<typeof useGetManagerOverviewQuery>['data']
  overviewHasActivity: boolean
}) {
  const trendData = overview?.revenueTrend ?? []

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='flex flex-col gap-4 pb-3 sm:flex-row sm:items-start sm:justify-between'>
        <div className='space-y-1'>
          <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
            Revenue trend today
          </CardTitle>
          <p className='text-sm text-neutral-500'>
            Live intraday revenue buckets stay on the overview route; deeper historical slicing
            stays in the dedicated analytics workspace.
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge className='border-neutral-200 bg-neutral-50 text-neutral-700' variant='outline'>
            Active {overview?.activeOrdersCount ?? 0}
          </Badge>
          <Badge className='border-neutral-200 bg-neutral-50 text-neutral-700' variant='outline'>
            Served {overview?.servedOrdersCount ?? 0}
          </Badge>
          <Badge className='border-neutral-200 bg-neutral-50 text-neutral-700' variant='outline'>
            Paid {overview?.paidOrdersCount ?? 0}
          </Badge>
          <Badge className='border-neutral-200 bg-neutral-50 text-neutral-700' variant='outline'>
            Cancelled {overview?.cancelledOrdersCount ?? 0}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className='space-y-4 p-5 pt-0'>
        {isLoading ? (
          <Skeleton className='h-72 w-full rounded-xl bg-neutral-200' />
        ) : trendData.length > 0 ? (
          <div className='h-72'>
            <RevenueTrendChart
              data={trendData.map((point: ManagerAnalyticsRevenueTrendPoint) => ({
                label: point.bucketStart,
                value: point.revenue,
              }))}
              height={288}
            />
          </div>
        ) : overviewHasActivity ? (
          <OverviewErrorState
            compact
            action={{ label: 'Retry', onClick: onRetry }}
            description='Live counters are present, but the intraday revenue buckets have not arrived yet. Keep using the overview and retry when the next refresh lands.'
            title='Revenue trend is delayed'
            tone='partial-failure'
          />
        ) : (
          <OverviewEmptyState className='min-h-72' variant='overview' />
        )}

        <div className='flex justify-end'>
          <Button className='gap-2' onClick={onOpenAnalytics} type='button'>
            Open detailed analytics
            <ArrowRight className='h-4 w-4' aria-hidden='true' />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function ManagerOverviewPage() {
  const navigate = useNavigate()

  const overviewQuery = useGetManagerOverviewQuery()

  const overview = overviewQuery.data
  const overviewLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(overviewQuery.error)
  const isOverviewLoading = overviewQuery.isLoading && !overview
  const isRefreshing = overviewQuery.isFetching
  const overviewErrorMessage = overviewQuery.error
    ? getApiErrorMessage(overviewQuery.error, 'Unable to load the manager overview right now.')
    : null
  const isOverviewForbidden =
    isApiError(overviewQuery.error) && overviewQuery.error.code === 'FORBIDDEN'
  const isLiveActivationStopped = !overview && Boolean(overviewLiveGateFailure)
  const overviewHasActivity = overview ? hasOverviewActivity(overview) : false
  const overviewKpiState = isOverviewLoading
    ? 'loading'
    : isOverviewForbidden
      ? 'forbidden'
      : !overview
        ? 'partial-failure'
        : !overviewHasActivity || overview.freshness.status === 'unavailable'
          ? 'empty'
          : overview.freshness.status === 'stale'
            ? 'stale'
            : overviewErrorMessage
              ? 'partial-failure'
              : 'live'
  const recentOrdersState = isOverviewLoading
    ? 'loading'
    : isOverviewForbidden
      ? 'forbidden'
      : !overview
        ? 'partial-failure'
        : !Array.isArray(overview.recentOrders)
          ? 'partial-failure'
          : overview.recentOrders.length === 0
            ? 'no-orders'
            : 'ready'
  const popularItemsState = isOverviewLoading
    ? 'loading'
    : isOverviewForbidden
      ? 'forbidden'
      : !overview
        ? 'partial-failure'
        : !Array.isArray(overview.popularItems)
          ? 'partial-failure'
          : overview.popularItems.length === 0
            ? 'empty'
            : 'ready'

  const handleRefresh = () => {
    void overviewQuery.refetch()
  }

  if (isLiveActivationStopped) {
    return (
      <ContentActivationStoppedState
        description='Manager analytics stays on the approved lane B REST path. This route stops explicitly until the live active-role REST gate is re-enabled after a disablement or rollback.'
        redirectPath='/manager/overview'
        retryAction={{ label: 'Retry', onClick: handleRefresh }}
        title='Manager analytics paused'
      />
    )
  }

  return (
    <div className='space-y-8'>
      <Card className='overflow-hidden border-primary/15 bg-[linear-gradient(135deg,rgba(138,155,92,0.12),rgba(201,162,39,0.08),rgba(255,255,255,0.96))] shadow-sm'>
        <CardContent className='flex flex-col gap-6 p-6'>
          <div className='flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between'>
            <div className='space-y-3'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  Manager landing surface
                </Badge>
                <Badge
                  className='border-accent/20 bg-accent/10 text-accent-foreground'
                  variant='outline'
                >
                  {formatDashboardDate(overview?.date)}
                </Badge>
              </div>
              <div className='space-y-2'>
                <h1 className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                  Overview
                </h1>
                <p className='max-w-3xl text-sm leading-relaxed text-neutral-600'>
                  Monitor today&apos;s restaurant pulse with an explicit source-of-truth cue for
                  every snapshot, then drop into historical analytics only when you need deeper
                  context.
                </p>
              </div>
            </div>

            <div className='flex flex-col items-stretch gap-3 sm:flex-row sm:items-center'>
              <OverviewFreshnessBadge freshness={overview?.freshness} />
              <Button className='gap-2' onClick={() => navigate('/manager/analytics')} size='sm'>
                Open analytics
                <ArrowRight className='h-4 w-4' aria-hidden='true' />
              </Button>
              <Button
                className='gap-2 border-neutral-200 bg-surface text-neutral-dark'
                disabled={isRefreshing}
                onClick={handleRefresh}
                size='sm'
                type='button'
                variant='outline'
              >
                {isRefreshing ? (
                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                ) : (
                  <RefreshCw className='h-4 w-4' aria-hidden='true' />
                )}
                Refresh snapshot
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {overviewErrorMessage && !overview ? (
        <OverviewErrorState
          action={{
            label: isOverviewForbidden ? 'Switch role' : 'Retry',
            onClick: isOverviewForbidden
              ? () => navigate('/role-picker')
              : () => {
                  void overviewQuery.refetch()
                },
          }}
          description={overviewErrorMessage}
          title={
            isOverviewForbidden
              ? 'Overview is outside the current role scope'
              : 'Overview unavailable'
          }
          tone={isOverviewForbidden ? 'forbidden' : 'partial-failure'}
        />
      ) : (
        <div className='space-y-4'>
          {overviewKpiState === 'empty' ? <OverviewEmptyState variant='overview' /> : null}

          {overviewErrorMessage ? (
            <OverviewErrorState
              compact
              description={`${overviewErrorMessage} Freshness cues remain visible so delayed figures are not mistaken for live data.`}
              title='Using the latest successful overview snapshot'
              tone='partial-failure'
            />
          ) : overview?.freshness.status === 'stale' ? (
            <Alert className='border-amber-200 bg-amber-50 text-amber-950 [&>svg]:text-amber-700'>
              <Clock3 className='h-4 w-4' aria-hidden='true' />
              <AlertTitle>Stale fallback active</AlertTitle>
              <AlertDescription>
                Live counters are delayed, so the overview is rendering the latest fallback snapshot
                instead of presenting frozen figures as live.
              </AlertDescription>
            </Alert>
          ) : null}

          <OverviewKpiGrid
            isLoading={isOverviewLoading}
            overview={overview}
            state={overviewKpiState}
          />

          <RevenueTrendPanel
            isLoading={isOverviewLoading}
            onOpenAnalytics={() => navigate('/manager/analytics')}
            onRetry={handleRefresh}
            overview={overview}
            overviewHasActivity={overviewHasActivity}
          />

          <div className='grid gap-4 xl:grid-cols-5'>
            <div className='xl:col-span-3'>
              <RecentOrdersPanel
                isLoading={isOverviewLoading}
                onRetry={() => {
                  void overviewQuery.refetch()
                }}
                orders={overview?.recentOrders}
                state={recentOrdersState}
              />
            </div>
            <div className='xl:col-span-2'>
              <PopularItemsPanel
                isLoading={isOverviewLoading}
                items={overview?.popularItems}
                onRetry={() => {
                  void overviewQuery.refetch()
                }}
                state={popularItemsState}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
