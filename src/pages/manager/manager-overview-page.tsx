import { Clock3, DollarSign, Loader2, RefreshCw, ShoppingBag, TrendingUp } from 'lucide-react'
import { startTransition, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import { OrdersByHourChart } from '@/components/manager/charts/orders-by-hour-chart'
import { RevenueByCategoryChart } from '@/components/manager/charts/revenue-by-category-chart'
import { RevenueTrendChart } from '@/components/manager/charts/revenue-trend-chart'
import { ContentActivationStoppedState } from '@/components/state/read-state'
import { formatCurrency, formatDashboardDate } from '@/components/manager/manager-dashboard-helpers'
import { OverviewEmptyState } from '@/components/manager/overview/overview-empty-state'
import { OverviewErrorState } from '@/components/manager/overview/overview-error-state'
import { OverviewFreshnessBadge } from '@/components/manager/overview/overview-freshness-badge'
import { OverviewKpiGrid } from '@/components/manager/overview/overview-kpi-grid'
import { PopularItemsPanel } from '@/components/manager/overview/popular-items-panel'
import { RecentOrdersPanel } from '@/components/manager/overview/recent-orders-panel'
import { PeriodInsights } from '@/components/manager/period-insights'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type {
  AnalyticsFreshness,
  AnalyticsPeriod,
} from '@/contracts/rest/manager-analytics.contract'
import { resolveActiveRoleProtectedRestGateFailure } from '@/lib/active-role-protected-rest'
import { useGetManagerOverviewQuery, useGetManagerStatsQuery } from '@/services/api/analytics-api'

type DashboardPeriod = Exclude<AnalyticsPeriod, 'year'>

function hasOverviewActivity(overview: {
  activeOrdersCount: number
  popularItems: ReadonlyArray<unknown>
  recentOrders: ReadonlyArray<unknown>
  servedOrdersCount: number
  todayOrdersCount: number
  todayRevenue: number
}) {
  return (
    overview.todayRevenue > 0 ||
    overview.todayOrdersCount > 0 ||
    overview.activeOrdersCount > 0 ||
    overview.servedOrdersCount > 0 ||
    overview.recentOrders.length > 0 ||
    overview.popularItems.length > 0
  )
}

function AnalyticsSummaryCards({
  freshness,
  isLoading,
  averageOrderValue,
  peakDay,
  peakHour,
  totalOrders,
  totalRevenue,
}: {
  freshness?: AnalyticsFreshness
  isLoading: boolean
  averageOrderValue?: number
  peakDay?: string
  peakHour?: string
  totalOrders?: number
  totalRevenue?: number
}) {
  const isUnavailable = freshness?.status === 'unavailable'
  const cards = [
    {
      description: undefined,
      icon: DollarSign,
      label: 'Revenue',
      value:
        isUnavailable || totalRevenue === undefined ? 'Unavailable' : formatCurrency(totalRevenue),
    },
    {
      description: undefined,
      icon: ShoppingBag,
      label: 'Orders',
      value: isUnavailable || totalOrders === undefined ? 'Unavailable' : String(totalOrders),
    },
    {
      description: undefined,
      icon: TrendingUp,
      label: 'Avg Order Value',
      value:
        isUnavailable || averageOrderValue === undefined
          ? 'Unavailable'
          : formatCurrency(averageOrderValue),
    },
    {
      description: isUnavailable ? undefined : peakDay,
      icon: Clock3,
      label: 'Peak Service',
      value: isUnavailable || !peakHour ? 'Unavailable' : peakHour,
    },
  ] as const

  return (
    <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
      {cards.map((card) => {
        const Icon = card.icon

        return (
          <Card className='border-neutral-200 bg-surface shadow-sm' key={card.label}>
            <CardContent className='p-5'>
              <div className='flex items-start justify-between gap-4'>
                <div className='space-y-1'>
                  <p className='text-sm text-neutral-500'>{card.label}</p>
                  {isLoading ? (
                    <Skeleton className='h-8 w-24 bg-neutral-200' />
                  ) : (
                    <p className='text-2xl font-bold text-neutral-dark'>{card.value}</p>
                  )}
                  {card.description ? (
                    isLoading ? (
                      <Skeleton className='h-4 w-24 bg-neutral-200' />
                    ) : (
                      <p className='text-sm text-neutral-500'>{card.description}</p>
                    )
                  ) : null}
                </div>
                <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                  <Icon className='h-5 w-5' />
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export function ManagerOverviewPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [period, setPeriod] = useState<DashboardPeriod>('today')

  const overviewQuery = useGetManagerOverviewQuery()
  const statsQuery = useGetManagerStatsQuery({ period })

  const overview = overviewQuery.data
  const stats = statsQuery.data
  const overviewLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(overviewQuery.error)
  const statsLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(statsQuery.error)
  const isOverviewLoading = overviewQuery.isLoading && !overview
  const isStatsLoading = statsQuery.isLoading && !stats
  const isRefreshing = overviewQuery.isFetching || statsQuery.isFetching
  const overviewErrorMessage = overviewQuery.error
    ? getApiErrorMessage(overviewQuery.error, 'Unable to load the manager overview right now.')
    : null
  const statsErrorMessage = statsQuery.error
    ? getApiErrorMessage(statsQuery.error, 'Unable to load analytics right now.')
    : null
  const isOverviewForbidden =
    isApiError(overviewQuery.error) && overviewQuery.error.code === 'FORBIDDEN'
  const isStatsForbidden = isApiError(statsQuery.error) && statsQuery.error.code === 'FORBIDDEN'
  const isLiveActivationStopped =
    !overview && !stats && Boolean(overviewLiveGateFailure || statsLiveGateFailure)
  const activeWorkspace = location.hash === '#analytics' ? 'analytics' : 'overview'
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

  useEffect(() => {
    if (location.hash !== '#analytics') {
      return
    }

    const target = document.getElementById('analytics')

    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash])

  const handleRefresh = () => {
    void Promise.all([overviewQuery.refetch(), statsQuery.refetch()])
  }

  const handleWorkspaceChange = (nextWorkspace: string) => {
    if (nextWorkspace === activeWorkspace) {
      return
    }

    if (nextWorkspace === 'analytics') {
      navigate('/manager/overview#analytics', { replace: false })
      return
    }

    navigate('/manager/overview', { replace: false })
  }

  const handlePeriodChange = (nextPeriod: DashboardPeriod) => {
    if (nextPeriod === period) {
      return
    }

    startTransition(() => {
      setPeriod(nextPeriod)
    })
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

          <Tabs onValueChange={handleWorkspaceChange} value={activeWorkspace}>
            <TabsList className='w-full justify-start rounded-2xl bg-surface/90 p-1 shadow-sm sm:w-auto'>
              <TabsTrigger
                className='data-[state=active]:bg-primary data-[state=active]:text-primary-foreground'
                value='overview'
              >
                Live overview
              </TabsTrigger>
              <TabsTrigger
                className='data-[state=active]:bg-primary data-[state=active]:text-primary-foreground'
                value='analytics'
              >
                Historical analytics
              </TabsTrigger>
            </TabsList>
          </Tabs>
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

      <Separator className='bg-neutral-200' />

      <PeriodInsights
        errorMessage={statsErrorMessage}
        freshness={stats?.freshness}
        isError={Boolean(statsErrorMessage)}
        isLoading={isStatsLoading}
        onPeriodChange={handlePeriodChange}
        onRetry={() => void statsQuery.refetch()}
        period={period}
        topItems={stats?.freshness.status === 'unavailable' ? [] : stats?.topItems}
      >
        <AnalyticsSummaryCards
          averageOrderValue={stats?.summary.averageOrderValue}
          freshness={stats?.freshness}
          isLoading={isStatsLoading}
          peakDay={stats?.summary.peakDay}
          peakHour={stats?.summary.peakHour}
          totalOrders={stats?.summary.totalOrders}
          totalRevenue={stats?.summary.totalRevenue}
        />

        {isStatsForbidden ? (
          <OverviewErrorState
            compact
            description='Historical analytics is outside the current role scope for this active session.'
            title='Historical analytics is restricted'
            tone='forbidden'
          />
        ) : null}

        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardHeader className='pb-3'>
            <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
              Revenue Trend
            </CardTitle>
          </CardHeader>
          <CardContent className='h-64 p-5 pt-0'>
            {isStatsLoading ? (
              <Skeleton className='h-full w-full rounded-lg bg-neutral-200' />
            ) : (
              <RevenueTrendChart
                data={
                  stats?.freshness.status === 'unavailable'
                    ? []
                    : stats?.revenueByDay.map((point) => ({
                        label: point.date,
                        value: point.revenue,
                      }))
                }
                height={256}
              />
            )}
          </CardContent>
        </Card>

        <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]'>
          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardHeader className='pb-3'>
              <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
                Orders by Hour
              </CardTitle>
            </CardHeader>
            <CardContent className='h-48 p-5 pt-0'>
              {isStatsLoading ? (
                <Skeleton className='h-full w-full rounded-lg bg-neutral-200' />
              ) : (
                <OrdersByHourChart
                  data={stats?.freshness.status === 'unavailable' ? [] : stats?.ordersByHour}
                  height={192}
                />
              )}
            </CardContent>
          </Card>

          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardHeader className='pb-3'>
              <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
                Revenue by Category
              </CardTitle>
            </CardHeader>
            <CardContent className='h-48 p-5 pt-0'>
              {isStatsLoading ? (
                <Skeleton className='h-full w-full rounded-lg bg-neutral-200' />
              ) : (
                <RevenueByCategoryChart
                  data={stats?.freshness.status === 'unavailable' ? [] : stats?.revenueByCategory}
                  height={192}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </PeriodInsights>
    </div>
  )
}
