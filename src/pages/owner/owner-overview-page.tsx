import { Clock3, Loader2, RefreshCw } from 'lucide-react'
import { startTransition, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { getApiErrorMessage } from '@/components/auth/auth-helpers'
import {
  formatCurrency,
  formatDashboardDate,
  getFreshnessBadgeClass,
  getFreshnessBadgeLabel,
  getFreshnessSummary,
} from '@/components/manager/manager-dashboard-helpers'
import { OrdersByHourChart } from '@/components/owner/charts/orders-by-hour-chart'
import { OrdersStatusChart } from '@/components/owner/charts/orders-status-chart'
import { RevenueTrendChart } from '@/components/owner/charts/revenue-trend-chart'
import { OverviewKpis } from '@/components/owner/overview-kpis'
import { PerformanceHighlights } from '@/components/owner/performance-highlights'
import { RestaurantComparisonTable } from '@/components/owner/restaurant-comparison-table'
import { RestaurantSummaryGrid } from '@/components/owner/restaurant-summary-grid'
import { TopItemsTable } from '@/components/owner/top-items-table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import type { AnalyticsFreshness } from '@/contracts/rest/manager-analytics.contract'
import type {
  OwnerAggregateStats,
  OwnerAnalyticsOverviewSuccessResponse,
  OwnerAnalyticsStatsSuccessResponse,
  OwnerRestaurantStats,
} from '@/contracts/rest/owner-analytics.contract'
import { cn } from '@/lib/utils'
import { useGetOwnerOverviewQuery, useGetOwnerStatsQuery } from '@/services/api/analytics-api'

type DashboardPeriod = 'today' | 'week' | 'month'

const periodOptions: ReadonlyArray<{ label: string; value: DashboardPeriod }> = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
]

function FreshnessBadge({ freshness }: { freshness?: AnalyticsFreshness }) {
  if (!freshness) {
    return (
      <div className='flex items-center gap-2'>
        <Badge className='bg-neutral-100 text-neutral-500'>Daily rollup</Badge>
        <span className='text-xs text-neutral-500'>Updated on the daily analytics refresh.</span>
      </div>
    )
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

function AggregateKpiCards({
  isLoading,
  stats,
}: { isLoading: boolean; stats?: OwnerAggregateStats }) {
  const cards = [
    {
      label: 'Total Revenue',
      value: stats ? formatCurrency(stats.aggregated.totalRevenue) : '$0.00',
    },
    {
      label: 'Total Orders',
      value: stats ? String(stats.aggregated.totalOrders) : '0',
    },
    {
      label: 'Avg Order Value',
      value: stats ? formatCurrency(stats.aggregated.averageOrderValue) : '$0.00',
    },
    {
      label: 'Total Staff',
      value: stats ? String(stats.aggregated.totalStaff) : '0',
    },
  ] as const

  return (
    <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
      {cards.map((card) => (
        <Card className='border-neutral-200 bg-surface shadow-sm' key={card.label}>
          <CardContent className='p-5'>
            <p className='text-sm text-neutral-500'>{card.label}</p>
            {isLoading ? (
              <Skeleton className='mt-2 h-8 w-28 bg-neutral-200' />
            ) : (
              <p className='mt-2 text-3xl font-bold text-neutral-dark'>{card.value}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function RestaurantKpiCards({
  isLoading,
  stats,
}: { isLoading: boolean; stats?: OwnerRestaurantStats }) {
  const cards = [
    {
      label: 'Revenue',
      value: stats ? formatCurrency(stats.totalRevenue) : '$0.00',
    },
    {
      label: 'Orders',
      value: stats ? String(stats.totalOrders) : '0',
    },
    {
      label: 'Avg Order Value',
      value: stats ? formatCurrency(stats.averageOrderValue) : '$0.00',
    },
    {
      label: 'Peak Hour',
      value: stats?.summary.peakHour ?? '—',
    },
  ] as const

  return (
    <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
      {cards.map((card) => (
        <Card className='border-neutral-200 bg-surface shadow-sm' key={card.label}>
          <CardContent className='p-5'>
            <p className='text-sm text-neutral-500'>{card.label}</p>
            {isLoading ? (
              <Skeleton className='mt-2 h-8 w-28 bg-neutral-200' />
            ) : (
              <p className='mt-2 text-3xl font-bold text-neutral-dark'>{card.value}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function SummaryCard({
  averageOrderValue,
  cancelledOrders,
  peakDay,
  peakHour,
  servedOrders,
  totalOrders,
  totalRevenue,
  title,
}: {
  averageOrderValue: number
  cancelledOrders?: number
  peakDay: string
  peakHour: string
  servedOrders?: number
  totalOrders: number
  totalRevenue: number
  title: string
}) {
  const summaryItems = [
    { label: 'Revenue', value: formatCurrency(totalRevenue) },
    { label: 'Orders', value: String(totalOrders) },
    { label: 'Avg Order', value: formatCurrency(averageOrderValue) },
    { label: 'Peak Day', value: peakDay },
    { label: 'Peak Hour', value: peakHour },
    { label: 'Served', value: servedOrders === undefined ? '—' : String(servedOrders) },
    { label: 'Cancelled', value: cancelledOrders === undefined ? '—' : String(cancelledOrders) },
  ] as const

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className='grid gap-3 sm:grid-cols-2'>
          {summaryItems.map((item) => (
            <div
              className='rounded-lg border border-neutral-200 bg-background px-3 py-3'
              key={item.label}
            >
              <p className='text-xs text-neutral-500'>{item.label}</p>
              <p className='mt-1 text-sm font-semibold text-neutral-dark'>{item.value}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function AnalyticsLoadingState() {
  return (
    <div className='space-y-4'>
      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        {Array.from({ length: 4 }, (_, index) => `owner-overview-skeleton-${index + 1}`).map(
          (key) => (
            <Card className='border-neutral-200 bg-surface shadow-sm' key={key}>
              <CardContent className='space-y-3 p-5'>
                <Skeleton className='h-4 w-24 bg-neutral-200' />
                <Skeleton className='h-8 w-28 bg-neutral-200' />
              </CardContent>
            </Card>
          ),
        )}
      </div>
      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardContent className='p-5'>
          <Skeleton className='h-64 w-full bg-neutral-200' />
        </CardContent>
      </Card>
      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardContent className='p-5'>
          <Skeleton className='h-56 w-full bg-neutral-200' />
        </CardContent>
      </Card>
    </div>
  )
}

function toOverviewComparisonRows(overview?: OwnerAnalyticsOverviewSuccessResponse) {
  return overview?.restaurantStats.map((restaurant) => ({
    averageOrderValue: restaurant.todayAverageOrderValue,
    name: restaurant.name,
    restaurantId: restaurant.restaurantId,
    totalOrders: restaurant.todayOrdersCount,
    totalRevenue: restaurant.todayRevenue,
  }))
}

function isAggregateStats(stats: OwnerAnalyticsStatsSuccessResponse): stats is OwnerAggregateStats {
  return 'aggregated' in stats
}

export function OwnerOverviewPage() {
  const location = useLocation()
  const [period, setPeriod] = useState<DashboardPeriod>('today')
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | undefined>(undefined)

  const overviewQuery = useGetOwnerOverviewQuery(undefined)
  const statsQuery = useGetOwnerStatsQuery(
    selectedRestaurantId ? { period, restaurantId: selectedRestaurantId } : { period },
  )

  const overview = overviewQuery.data
  const stats = statsQuery.data
  const restaurants = overview?.restaurantStats ?? []
  const selectedRestaurant = restaurants.find(
    (restaurant) => restaurant.restaurantId === selectedRestaurantId,
  )
  const isOverviewLoading = overviewQuery.isLoading && !overview
  const isStatsLoading = statsQuery.isLoading && !stats
  const isAnalyticsSwitching = statsQuery.isFetching && Boolean(stats)
  const isRefreshing = overviewQuery.isFetching || statsQuery.isFetching
  const overviewErrorMessage = overviewQuery.error
    ? getApiErrorMessage(overviewQuery.error, 'Unable to load the owner overview right now.')
    : null
  const statsErrorMessage = statsQuery.error
    ? getApiErrorMessage(statsQuery.error, 'Unable to load owner analytics right now.')
    : null
  const controlsDisabled = statsQuery.isError && !stats
  const currentFreshness = overview?.freshness ?? stats?.freshness
  const analyticsTitle = selectedRestaurant
    ? `${selectedRestaurant.name} · ${periodOptions.find((option) => option.value === period)?.label}`
    : `All Restaurants · ${periodOptions.find((option) => option.value === period)?.label}`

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

  const handleRestaurantChange = (restaurantId: string | undefined) => {
    startTransition(() => {
      setSelectedRestaurantId(restaurantId)
    })
  }

  const handleRestaurantFocus = (restaurantId: string) => {
    handleRestaurantChange(restaurantId)

    const target = document.getElementById('analytics')

    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className='space-y-8'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <h1 className='text-2xl font-semibold text-neutral-dark'>Portfolio Overview</h1>
          <p className='mt-0.5 text-sm text-neutral-500'>
            {restaurants.length} restaurant{restaurants.length === 1 ? '' : 's'} ·{' '}
            {formatDashboardDate(overview?.date)}
          </p>
        </div>

        <div className='flex flex-col items-stretch gap-3 sm:flex-row sm:items-center'>
          <FreshnessBadge freshness={currentFreshness} />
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
        <div className='space-y-6'>
          {overviewErrorMessage ? (
            <Alert variant='destructive'>
              <AlertTitle>Using the latest overview snapshot</AlertTitle>
              <AlertDescription>{overviewErrorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <OverviewKpis isLoading={isOverviewLoading} overview={overview} />

          <section className='space-y-4'>
            <div className='flex items-center justify-between gap-3'>
              <div>
                <h2 className='text-xl font-semibold text-neutral-dark'>Restaurant Snapshot</h2>
                <p className='text-sm text-neutral-500'>
                  Quick performance cards for every restaurant in the portfolio.
                </p>
              </div>
            </div>

            <RestaurantSummaryGrid
              isLoading={isOverviewLoading}
              onSelectRestaurant={handleRestaurantFocus}
              restaurants={overview?.restaurantStats}
            />

            <RestaurantComparisonTable
              caption='Owner portfolio restaurant comparison'
              emptyMessage='Restaurant comparison appears once portfolio data is available.'
              isLoading={isOverviewLoading}
              onSelectRestaurant={handleRestaurantFocus}
              rows={toOverviewComparisonRows(overview)}
              title='Restaurant Comparison'
            />
          </section>
        </div>
      )}

      <Separator className='bg-neutral-200' />

      <section className='space-y-4' id='analytics'>
        <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
          <div>
            <h2 className='text-xl font-semibold text-neutral-dark'>Analytics</h2>
            <p className='mt-0.5 text-sm text-neutral-500'>{analyticsTitle}</p>
            {currentFreshness ? (
              <p className='mt-1 flex items-center gap-1 text-xs text-neutral-500'>
                <Clock3 className='h-3 w-3' />
                {getFreshnessSummary(currentFreshness)}
              </p>
            ) : null}
          </div>

          <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
            <div className='flex items-center gap-2'>
              {periodOptions.map((option) => (
                <Button
                  aria-pressed={period === option.value}
                  className={
                    period === option.value
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'border-neutral-200 bg-surface text-neutral-dark hover:bg-background'
                  }
                  disabled={controlsDisabled}
                  key={option.value}
                  onClick={() => handlePeriodChange(option.value)}
                  size='sm'
                  type='button'
                  variant={period === option.value ? 'default' : 'outline'}
                >
                  {option.label}
                </Button>
              ))}
            </div>

            <Select
              onValueChange={(value) => handleRestaurantChange(value === 'all' ? undefined : value)}
              value={selectedRestaurantId ?? 'all'}
            >
              <SelectTrigger className='w-full min-w-52 sm:w-56'>
                <SelectValue placeholder='All Restaurants' />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>All Restaurants</SelectItem>
                {restaurants.map((restaurant) => (
                  <SelectItem key={restaurant.restaurantId} value={restaurant.restaurantId}>
                    {restaurant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {restaurants.length === 0 && !isOverviewLoading ? (
          <Alert>
            <AlertTitle>No portfolio analytics yet</AlertTitle>
            <AlertDescription>
              Add at least one restaurant before owner analytics can show comparisons and drill-down
              trends.
            </AlertDescription>
          </Alert>
        ) : null}

        {statsErrorMessage && !stats ? (
          <Alert variant='destructive'>
            <AlertTitle>Analytics unavailable</AlertTitle>
            <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <span>{statsErrorMessage}</span>
              <Button
                className='border-red-200 bg-white text-red-700 hover:bg-red-50'
                onClick={() => void statsQuery.refetch()}
                type='button'
                variant='outline'
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {statsErrorMessage && stats ? (
          <Alert variant='destructive'>
            <AlertTitle>Using the latest analytics snapshot</AlertTitle>
            <AlertDescription>{statsErrorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {currentFreshness?.status === 'unavailable' ? (
          <Alert>
            <AlertTitle>Daily rollup unavailable</AlertTitle>
            <AlertDescription>
              These portfolio numbers are shown without implying live accuracy. Refresh after the
              analytics rollup recovers.
            </AlertDescription>
          </Alert>
        ) : null}

        {isStatsLoading ? (
          <AnalyticsLoadingState />
        ) : stats ? (
          <div
            className={cn('space-y-6', isAnalyticsSwitching && 'pointer-events-none opacity-60')}
          >
            {isAggregateStats(stats) ? (
              <>
                <AggregateKpiCards isLoading={false} stats={stats} />

                <Card className='border-neutral-200 bg-surface shadow-sm'>
                  <CardHeader className='pb-3'>
                    <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
                      Revenue Trend
                    </CardTitle>
                  </CardHeader>
                  <CardContent className='h-72 p-5 pt-0'>
                    <RevenueTrendChart
                      data={stats.aggregated.revenueTrend.map((point) => ({
                        label: point.date,
                        value: point.revenue,
                      }))}
                      height={288}
                    />
                  </CardContent>
                </Card>

                <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]'>
                  <SummaryCard
                    averageOrderValue={stats.summary.averageOrderValue}
                    peakDay={stats.summary.peakDay}
                    peakHour={stats.summary.peakHour}
                    title='Portfolio Summary'
                    totalOrders={stats.summary.totalOrders}
                    totalRevenue={stats.summary.totalRevenue}
                  />
                  {stats.performanceHighlights && stats.performanceHighlights.length > 0 ? (
                    <PerformanceHighlights highlights={stats.performanceHighlights} />
                  ) : null}
                </div>

                <RestaurantComparisonTable
                  caption='Restaurant breakdown table'
                  emptyMessage='Restaurant breakdown data is not available for this period yet.'
                  isLoading={false}
                  onSelectRestaurant={handleRestaurantFocus}
                  rows={stats.restaurantBreakdown}
                  title='Restaurant Breakdown'
                />
              </>
            ) : (
              <>
                <RestaurantKpiCards isLoading={false} stats={stats} />

                <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]'>
                  <TopItemsTable isLoading={false} items={stats.topItems} />
                  <SummaryCard
                    averageOrderValue={stats.summary.averageOrderValue}
                    cancelledOrders={stats.ordersByStatus.CANCELLED}
                    peakDay={stats.summary.peakDay}
                    peakHour={stats.summary.peakHour}
                    servedOrders={stats.ordersByStatus.SERVED}
                    title='Restaurant Summary'
                    totalOrders={stats.summary.totalOrders}
                    totalRevenue={stats.summary.totalRevenue}
                  />
                </div>

                <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]'>
                  <Card className='border-neutral-200 bg-surface shadow-sm'>
                    <CardHeader className='pb-3'>
                      <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
                        Orders by Hour
                      </CardTitle>
                    </CardHeader>
                    <CardContent className='h-60 p-5 pt-0'>
                      <OrdersByHourChart data={stats.ordersByHour} height={240} />
                    </CardContent>
                  </Card>

                  <Card className='border-neutral-200 bg-surface shadow-sm'>
                    <CardHeader className='pb-3'>
                      <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
                        Orders by Status
                      </CardTitle>
                    </CardHeader>
                    <CardContent className='h-60 p-5 pt-0'>
                      <OrdersStatusChart
                        cancelled={stats.ordersByStatus.CANCELLED}
                        served={stats.ordersByStatus.SERVED}
                      />
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
          </div>
        ) : null}
      </section>
    </div>
  )
}
