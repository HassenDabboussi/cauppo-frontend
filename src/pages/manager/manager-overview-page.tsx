import { Clock3, DollarSign, Loader2, RefreshCw, ShoppingBag, TrendingUp } from 'lucide-react'
import { startTransition, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { getApiErrorMessage } from '@/components/auth/auth-helpers'
import { OrdersByHourChart } from '@/components/manager/charts/orders-by-hour-chart'
import { RevenueByCategoryChart } from '@/components/manager/charts/revenue-by-category-chart'
import { RevenueTrendChart } from '@/components/manager/charts/revenue-trend-chart'
import {
  ContentActivationStoppedState,
} from '@/components/state/read-state'
import {
  formatCurrency,
  formatDashboardDate,
  getFreshnessBadgeClass,
  getFreshnessBadgeLabel,
  getFreshnessSummary,
} from '@/components/manager/manager-dashboard-helpers'
import { OverviewKpis } from '@/components/manager/overview-kpis'
import { PeriodInsights } from '@/components/manager/period-insights'
import { PopularItemsTable } from '@/components/manager/popular-items-table'
import { RecentOrdersTable } from '@/components/manager/recent-orders-table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  AnalyticsFreshness,
  AnalyticsPeriod,
} from '@/contracts/rest/manager-analytics.contract'
import { resolveActiveRoleProtectedRestGateFailure } from '@/lib/active-role-protected-rest'
import { useGetManagerOverviewQuery, useGetManagerStatsQuery } from '@/services/api/analytics-api'

type DashboardPeriod = Exclude<AnalyticsPeriod, 'year'>

function FreshnessBadge({ freshness }: { freshness?: AnalyticsFreshness }) {
  if (!freshness) {
    return null
  }

  return (
    <div className='flex items-center gap-2'>
      <Badge className={getFreshnessBadgeClass(freshness.status)}>
        {getFreshnessBadgeLabel(freshness.status)}
      </Badge>
      <span className='text-xs text-neutral-500'>{getFreshnessSummary(freshness)}</span>
    </div>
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
  const isLiveActivationStopped =
    !overview && !stats && Boolean(overviewLiveGateFailure || statsLiveGateFailure)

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
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <h1 className='text-2xl font-semibold text-neutral-dark'>Overview</h1>
          <p className='mt-0.5 text-sm text-neutral-500'>{formatDashboardDate(overview?.date)}</p>
        </div>

        <div className='flex flex-col items-stretch gap-3 sm:flex-row sm:items-center'>
          <FreshnessBadge freshness={overview?.freshness} />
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
            Refresh
          </Button>
        </div>
      </div>

      {overviewErrorMessage && !overview ? (
        <Alert variant='destructive'>
          <AlertTitle>Overview unavailable</AlertTitle>
          <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <span>{overviewErrorMessage}</span>
            <Button
              className='border-red-200 bg-white text-red-700 hover:bg-red-50'
              onClick={() => void overviewQuery.refetch()}
              type='button'
              variant='outline'
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className='space-y-4'>
          {overviewErrorMessage ? (
            <Alert variant='destructive'>
              <AlertTitle>Using the latest overview snapshot</AlertTitle>
              <AlertDescription>{overviewErrorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <OverviewKpis isLoading={isOverviewLoading} overview={overview} />

          <div className='grid gap-4 xl:grid-cols-5'>
            <div className='xl:col-span-3'>
              <RecentOrdersTable isLoading={isOverviewLoading} orders={overview?.recentOrders} />
            </div>
            <div className='xl:col-span-2'>
              <PopularItemsTable isLoading={isOverviewLoading} items={overview?.popularItems} />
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
