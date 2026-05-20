import { skipToken } from '@reduxjs/toolkit/query'
import { BarChart3, Clock3, Loader2, RefreshCw } from 'lucide-react'
import { startTransition, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import {
  formatCurrency,
  getFreshnessBadgeClass,
  getFreshnessBadgeLabel,
  getFreshnessSummary,
} from '@/components/manager/manager-dashboard-helpers'
import { OrdersByHourChart } from '@/components/owner/charts/orders-by-hour-chart'
import { OrdersStatusChart } from '@/components/owner/charts/orders-status-chart'
import { RevenueTrendChart } from '@/components/owner/charts/revenue-trend-chart'
import { PerformanceHighlights } from '@/components/owner/performance-highlights'
import { RestaurantComparisonTable } from '@/components/owner/restaurant-comparison-table'
import { TopItemsTable } from '@/components/owner/top-items-table'
import {
  ContentActivationStoppedState,
  ContentEmptyState,
  ContentForbiddenState,
  SectionUnavailableCard,
  StateBanner,
} from '@/components/state/read-state'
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
import { Skeleton } from '@/components/ui/skeleton'
import type { AnalyticsFreshness } from '@/contracts/rest/manager-analytics.contract'
import type {
  OwnerAnalyticsOverviewResponse,
  OwnerAnalyticsOverviewRestaurantComparisonRow,
  OwnerAnalyticsStatsAggregateContractResponse,
  OwnerAnalyticsStatsPerformanceHighlights,
  OwnerAnalyticsStatsResponse,
  OwnerAnalyticsStatsRestaurantContractResponse,
} from '@/contracts/rest/owner-analytics.contract'
import { resolveActiveRoleProtectedRestGateFailure } from '@/lib/active-role-protected-rest'
import { cn } from '@/lib/utils'
import { useGetOwnerOverviewQuery, useGetOwnerStatsQuery } from '@/services/api/analytics-api'

export type DashboardPeriod = 'today' | 'week' | 'month'

export const ownerAnalyticsPeriodOptions: ReadonlyArray<{
  label: string
  value: DashboardPeriod
}> = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
]

export type OwnerAnalyticsPanelState = {
  analyticsTitle: string
  controlsDisabled: boolean
  currentFreshness?: AnalyticsFreshness
  hasAnyData: boolean
  hasOverviewData: boolean
  hasStatsData: boolean
  handlePeriodChange: (nextPeriod: DashboardPeriod) => void
  handleRefresh: () => void
  handleRestaurantChange: (restaurantId: string | undefined) => void
  handleRestaurantFocus: (restaurantId: string) => void
  isForbidden: boolean
  isLiveActivationStopped: boolean
  isAnalyticsSwitching: boolean
  isOverviewLoading: boolean
  isRefreshing: boolean
  isStatsLoading: boolean
  isOverviewForbidden: boolean
  isStatsForbidden: boolean
  overview?: OwnerAnalyticsOverviewResponse
  overviewErrorMessage: string | null
  period: DashboardPeriod
  restaurants: ReadonlyArray<OwnerAnalyticsOverviewRestaurantComparisonRow>
  selectedRestaurant?: OwnerAnalyticsOverviewRestaurantComparisonRow
  selectedRestaurantId?: string
  stats?: OwnerAnalyticsStatsResponse
  statsErrorMessage: string | null
}

type UseOwnerAnalyticsPanelStateOptions = {
  includeStats?: boolean
  initialPeriod?: DashboardPeriod
  initialRestaurantId?: string
}

type OwnerAnalyticsPanelProps = {
  sectionId?: string
  state: OwnerAnalyticsPanelState
  variant?: 'embedded' | 'standalone'
}

export function FreshnessBadge({ freshness }: { freshness?: AnalyticsFreshness }) {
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
  overview,
  stats,
}: {
  isLoading: boolean
  overview?: OwnerAnalyticsOverviewResponse
  stats?: OwnerAnalyticsStatsAggregateContractResponse
}) {
  const cards = [
    {
      label: 'Total Revenue',
      value: stats ? formatCurrency(stats.aggregated.totalRevenue) : '--',
    },
    {
      label: 'Total Orders',
      value: stats ? String(stats.aggregated.totalOrders) : '--',
    },
    {
      label: 'Avg Order Value',
      value: stats ? formatCurrency(stats.aggregated.averageOrderValue) : '--',
    },
    {
      label: 'Total Staff',
      value: overview ? String(overview.aggregated.totalStaff) : '--',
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
              <p
                className={cn(
                  'mt-2 text-3xl font-bold tracking-tight',
                  card.value === '--' ? 'text-neutral-400' : 'text-primary',
                )}
              >
                {card.value}
              </p>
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
}: { isLoading: boolean; stats?: OwnerAnalyticsStatsRestaurantContractResponse }) {
  const cards = [
    {
      label: 'Revenue',
      value: stats ? formatCurrency(stats.summary.totalRevenue) : '--',
    },
    {
      label: 'Orders',
      value: stats ? String(stats.summary.totalOrders) : '--',
    },
    {
      label: 'Avg Order Value',
      value: stats ? formatCurrency(stats.summary.averageOrderValue) : '--',
    },
    {
      label: 'Peak Hour',
      value: stats?.summary.peakHour ?? '--',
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
              <p
                className={cn(
                  'mt-2 text-3xl font-bold tracking-tight',
                  card.value === '--' ? 'text-neutral-400' : 'text-primary',
                )}
              >
                {card.value}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function SummaryCard({
  items,
  title,
}: {
  items: ReadonlyArray<{
    label: string
    value: string
  }>
  title: string
}) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className='grid gap-3 sm:grid-cols-2'>
          {items.map((item) => (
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
        {Array.from({ length: 4 }, (_, index) => `owner-analytics-skeleton-${index + 1}`).map(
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

function OwnerAnalyticsEmptyState() {
  return (
    <div className='flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-300 bg-background px-6 py-10 text-center'>
      <div className='flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
        <BarChart3 className='h-7 w-7' aria-hidden='true' />
      </div>
      <h2 className='mt-5 text-xl font-semibold tracking-tight text-neutral-dark'>
        No Data Available
      </h2>
      <p className='mt-2 max-w-xl text-sm text-neutral-500'>
        Analytics will populate once restaurants are added and begin processing orders across your
        organization.
      </p>
    </div>
  )
}

function isAggregateStats(
  stats: OwnerAnalyticsStatsResponse,
): stats is OwnerAnalyticsStatsAggregateContractResponse {
  return 'aggregated' in stats
}

function formatTrendDelta(value?: number) {
  if (typeof value !== 'number') {
    return '--'
  }

  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`
}

function hasPerformanceHighlights(highlights?: OwnerAnalyticsStatsPerformanceHighlights) {
  return Boolean(highlights?.topPerformer || highlights?.bottomPerformer)
}

function renderRetryButton({
  isRefreshing,
  onClick,
}: {
  isRefreshing: boolean
  onClick: () => void
}) {
  return (
    <Button
      className='border-red-200 bg-white text-red-700 hover:bg-red-50'
      disabled={isRefreshing}
      onClick={onClick}
      type='button'
      variant='outline'
    >
      Retry
    </Button>
  )
}

function getUnavailableSections(state: OwnerAnalyticsPanelState) {
  const sections: string[] = []

  if (state.overviewErrorMessage && !state.overview) {
    sections.push('overview')
  }

  if (state.statsErrorMessage && !state.stats) {
    sections.push('analytics')
  }

  return sections
}

function getDegradedFreshnessCopy(freshness?: AnalyticsFreshness) {
  if (!freshness || freshness.status === 'fresh') {
    return null
  }

  if (freshness.status === 'stale') {
    return {
      description: `The latest analytics are coming from a delayed read model. ${getFreshnessSummary(freshness)}.`,
      title: 'Analytics may be lagging',
    }
  }

  return {
    description:
      'The analytics read model is temporarily unavailable. Placeholder values stay on screen so you can keep navigating safely.',
    title: 'Analytics freshness unavailable',
  }
}

export function useOwnerAnalyticsPanelState(
  options: UseOwnerAnalyticsPanelStateOptions = {},
): OwnerAnalyticsPanelState {
  const includeStats = options.includeStats ?? true
  const [period, setPeriod] = useState<DashboardPeriod>(options.initialPeriod ?? 'today')
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | undefined>(
    options.initialRestaurantId,
  )

  const overviewQuery = useGetOwnerOverviewQuery(undefined)
  const statsQuery = useGetOwnerStatsQuery(
    includeStats
      ? selectedRestaurantId
        ? { period, restaurantId: selectedRestaurantId }
        : { period }
      : skipToken,
  )

  const overview = overviewQuery.data
  const stats = includeStats ? statsQuery.data : undefined
  const restaurants = overview?.byRestaurant ?? []
  const selectedRestaurant = restaurants.find(
    (restaurant) => restaurant.restaurantId === selectedRestaurantId,
  )
  const overviewLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(overviewQuery.error)
  const statsLiveGateFailure = includeStats
    ? resolveActiveRoleProtectedRestGateFailure(statsQuery.error)
    : null
  const isOverviewForbidden =
    !overviewLiveGateFailure &&
    isApiError(overviewQuery.error) &&
    overviewQuery.error.status === 403
  const isStatsForbidden =
    includeStats &&
    !statsLiveGateFailure &&
    isApiError(statsQuery.error) &&
    statsQuery.error.status === 403
  const hasOverviewData = Boolean(overview)
  const hasStatsData = includeStats && Boolean(stats)
  const hasAnyData = hasOverviewData || hasStatsData
  const isOverviewLoading = overviewQuery.isLoading && !overview
  const isStatsLoading = includeStats && statsQuery.isLoading && !stats
  const isAnalyticsSwitching = includeStats && statsQuery.isFetching && Boolean(stats)
  const isRefreshing = overviewQuery.isFetching || (includeStats && statsQuery.isFetching)
  const overviewErrorMessage = overviewQuery.error
    ? getApiErrorMessage(overviewQuery.error, 'Unable to load the owner overview right now.')
    : null
  const statsErrorMessage = includeStats && statsQuery.error
    ? getApiErrorMessage(statsQuery.error, 'Unable to load owner analytics right now.')
    : null
  const isLiveActivationStopped =
    !hasAnyData && Boolean(overviewLiveGateFailure || statsLiveGateFailure)
  const isForbidden = !hasAnyData && (isOverviewForbidden || Boolean(isStatsForbidden))
  const controlsDisabled = isForbidden || isLiveActivationStopped
  const currentFreshness = overview?.freshness ?? (includeStats ? stats?.freshness : undefined)
  const statsRestaurantName =
    stats && !isAggregateStats(stats)
      ? (stats.restaurantName ?? selectedRestaurant?.name)
      : undefined
  const analyticsTitle = selectedRestaurant
    ? `${selectedRestaurant.name} - ${ownerAnalyticsPeriodOptions.find((option) => option.value === period)?.label}`
    : selectedRestaurantId && statsRestaurantName
      ? `${statsRestaurantName} - ${ownerAnalyticsPeriodOptions.find((option) => option.value === period)?.label}`
      : `All Restaurants - ${ownerAnalyticsPeriodOptions.find((option) => option.value === period)?.label}`

  const handleRefresh = () => {
    if (!includeStats) {
      void overviewQuery.refetch()
      return
    }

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
  }

  return {
    analyticsTitle,
    controlsDisabled,
    currentFreshness,
    hasAnyData,
    hasOverviewData,
    hasStatsData,
    handlePeriodChange,
    handleRefresh,
    handleRestaurantChange,
    handleRestaurantFocus,
    isForbidden,
    isLiveActivationStopped,
    isAnalyticsSwitching,
    isOverviewLoading,
    isRefreshing,
    isStatsLoading,
    isOverviewForbidden,
    isStatsForbidden,
    overview,
    overviewErrorMessage,
    period,
    restaurants,
    selectedRestaurant,
    selectedRestaurantId,
    stats,
    statsErrorMessage,
  }
}

export function OwnerAnalyticsPanel({
  sectionId,
  state,
  variant = 'embedded',
}: OwnerAnalyticsPanelProps) {
  const location = useLocation()

  useEffect(() => {
    if (!sectionId || location.hash !== `#${sectionId}`) {
      return
    }

    const target = document.getElementById(sectionId)

    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash, sectionId])

  const isStandalone = variant === 'standalone'
  const missingSections = getUnavailableSections(state)
  const showEmptyState =
    !state.overviewErrorMessage &&
    !state.statsErrorMessage &&
    state.currentFreshness?.status === 'unavailable' &&
    state.restaurants.length === 0 &&
    !state.isOverviewLoading &&
    !state.isStatsLoading &&
    !state.selectedRestaurantId
  const aggregateHighlights =
    state.stats && isAggregateStats(state.stats) ? state.stats.performanceHighlights : undefined
  const degradedFreshness = getDegradedFreshnessCopy(state.currentFreshness)

  if (state.isLiveActivationStopped) {
    return (
      <section className='space-y-4' id={sectionId}>
        <ContentActivationStoppedState
          description='Owner analytics remains a REST-only lane B surface. This page stops explicitly until the live active-role REST gate is re-enabled after a disablement or rollback.'
          redirectPath='/owner'
          retryAction={{ label: 'Retry', onClick: state.handleRefresh }}
          title='Owner analytics paused'
        />
      </section>
    )
  }

  if (state.isForbidden) {
    return (
      <section className='space-y-4' id={sectionId}>
        <ContentForbiddenState description='Your current session cannot read owner analytics for this organization. Switch roles or return to a route that matches your access scope.' />
      </section>
    )
  }

  return (
    <section className='space-y-4' id={sectionId}>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <h1
            className={cn(
              'font-semibold tracking-tight text-neutral-dark',
              isStandalone ? 'text-2xl' : 'text-xl',
            )}
          >
            Analytics
          </h1>
          <p className='mt-1 max-w-2xl text-sm text-neutral-500'>
            {isStandalone
              ? 'Compare performance across every restaurant in your organization and drill into a single location when you need deeper detail.'
              : state.analyticsTitle}
          </p>
          {isStandalone ? (
            <p className='mt-1 text-sm text-neutral-500'>{state.analyticsTitle}</p>
          ) : state.currentFreshness ? (
            <p className='mt-1 flex items-center gap-1 text-xs text-neutral-500'>
              <Clock3 className='h-3 w-3' />
              {getFreshnessSummary(state.currentFreshness)}
            </p>
          ) : null}
        </div>

        <div className='flex flex-col gap-3 sm:min-w-80 sm:items-stretch'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end'>
            <FreshnessBadge freshness={state.currentFreshness} />
            <Button
              className='gap-2 border-neutral-200 bg-surface text-neutral-dark'
              disabled={state.isRefreshing}
              onClick={state.handleRefresh}
              size='sm'
              type='button'
              variant='outline'
            >
              {state.isRefreshing ? (
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
              ) : (
                <RefreshCw className='h-4 w-4' aria-hidden='true' />
              )}
              Refresh
            </Button>
          </div>

          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='space-y-2'>
              <p className='text-xs font-medium uppercase tracking-[0.16em] text-neutral-500'>
                Timeframe
              </p>
              <Select
                onValueChange={(value) => state.handlePeriodChange(value as DashboardPeriod)}
                value={state.period}
              >
                <SelectTrigger className='w-full' disabled={state.controlsDisabled}>
                  <SelectValue placeholder='Select timeframe' />
                </SelectTrigger>
                <SelectContent>
                  {ownerAnalyticsPeriodOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className='space-y-2'>
              <p className='text-xs font-medium uppercase tracking-[0.16em] text-neutral-500'>
                Restaurant
              </p>
              <Select
                disabled={state.controlsDisabled || state.restaurants.length === 0}
                onValueChange={(value) =>
                  state.handleRestaurantChange(value === 'all' ? undefined : value)
                }
                value={state.selectedRestaurantId ?? 'all'}
              >
                <SelectTrigger className='w-full'>
                  <SelectValue placeholder='All Restaurants' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>All Restaurants</SelectItem>
                  {state.restaurants.map((restaurant) => (
                    <SelectItem key={restaurant.restaurantId} value={restaurant.restaurantId}>
                      {restaurant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {missingSections.length > 0 && state.hasAnyData ? (
        <StateBanner
          action={{ label: 'Retry', onClick: state.handleRefresh }}
          description={`${missingSections.join(' and ')} data is temporarily unavailable. Available owner data stays mounted so you can keep working while the read models recover.`}
          title='Some owner data is temporarily unavailable'
        />
      ) : null}

      {state.overviewErrorMessage && state.overview ? (
        <StateBanner
          action={{ label: 'Retry', onClick: state.handleRefresh }}
          description={state.overviewErrorMessage}
          title='Using the latest overview snapshot'
        />
      ) : null}

      {state.statsErrorMessage && state.stats ? (
        <StateBanner
          action={{ label: 'Retry', onClick: state.handleRefresh }}
          description={state.statsErrorMessage}
          title='Using the latest analytics snapshot'
        />
      ) : null}

      {degradedFreshness && !showEmptyState ? (
        <StateBanner description={degradedFreshness.description} title={degradedFreshness.title} />
      ) : null}

      {showEmptyState ? <OwnerAnalyticsEmptyState /> : null}

      {state.isStatsLoading ? (
        <AnalyticsLoadingState />
      ) : state.stats && !showEmptyState ? (
        <div
          className={cn(
            'space-y-6',
            state.isAnalyticsSwitching && 'pointer-events-none opacity-60',
          )}
        >
          {isAggregateStats(state.stats) ? (
            <>
              <AggregateKpiCards isLoading={false} overview={state.overview} stats={state.stats} />

              <Card className='border-neutral-200 bg-surface shadow-sm'>
                <CardHeader className='pb-3'>
                  <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
                    Revenue Trend
                  </CardTitle>
                </CardHeader>
                <CardContent className='h-72 p-5 pt-0'>
                  <RevenueTrendChart
                    data={state.stats.revenueTrend.map((point) => ({
                      label: point.date,
                      value: point.revenue,
                    }))}
                    height={288}
                  />
                </CardContent>
              </Card>

              <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]'>
                <SummaryCard
                  items={[
                    {
                      label: 'Revenue',
                      value: formatCurrency(state.stats.aggregated.totalRevenue),
                    },
                    {
                      label: 'Orders',
                      value: String(state.stats.aggregated.totalOrders),
                    },
                    {
                      label: 'Avg Order',
                      value: formatCurrency(state.stats.aggregated.averageOrderValue),
                    },
                    {
                      label: 'Revenue Trend',
                      value: formatTrendDelta(state.stats.trends?.revenueChange),
                    },
                    {
                      label: 'Orders Trend',
                      value: formatTrendDelta(state.stats.trends?.ordersChange),
                    },
                    {
                      label: 'Avg Order Trend',
                      value: formatTrendDelta(state.stats.trends?.avgOrderChange),
                    },
                  ]}
                  title='Portfolio Summary'
                />
                {aggregateHighlights && hasPerformanceHighlights(aggregateHighlights) ? (
                  <PerformanceHighlights highlights={aggregateHighlights} />
                ) : null}
              </div>

              <RestaurantComparisonTable
                caption='Restaurant breakdown table'
                emptyMessage='Restaurant breakdown data is not available for this period yet.'
                isLoading={false}
                onSelectRestaurant={state.handleRestaurantFocus}
                rows={state.stats.byRestaurant}
                title='Restaurant Comparison'
              />
            </>
          ) : (
            <>
              <RestaurantKpiCards isLoading={false} stats={state.stats} />

              <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]'>
                <TopItemsTable isLoading={false} items={state.stats.topItems} />
                <SummaryCard
                  items={[
                    {
                      label: 'Revenue',
                      value: formatCurrency(state.stats.summary.totalRevenue),
                    },
                    {
                      label: 'Orders',
                      value: String(state.stats.summary.totalOrders),
                    },
                    {
                      label: 'Avg Order',
                      value: formatCurrency(state.stats.summary.averageOrderValue),
                    },
                    {
                      label: 'Peak Day',
                      value: state.stats.summary.peakDay,
                    },
                    {
                      label: 'Peak Hour',
                      value: state.stats.summary.peakHour,
                    },
                    {
                      label: 'Served',
                      value: String(state.stats.ordersByStatus.SERVED ?? 0),
                    },
                    {
                      label: 'Cancelled',
                      value: String(state.stats.ordersByStatus.CANCELLED ?? 0),
                    },
                  ]}
                  title='Restaurant Summary'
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
                    <OrdersByHourChart data={state.stats.ordersByHour} height={240} />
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
                      cancelled={state.stats.ordersByStatus.CANCELLED ?? 0}
                      served={state.stats.ordersByStatus.SERVED ?? 0}
                    />
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      ) : !showEmptyState && !state.isStatsLoading ? (
        <div className='space-y-6'>
          {state.selectedRestaurantId ? (
            <RestaurantKpiCards isLoading={false} />
          ) : (
            <AggregateKpiCards isLoading={false} overview={state.overview} />
          )}

          <SectionUnavailableCard
            action={{ label: 'Retry', onClick: state.handleRefresh }}
            description={
              state.statsErrorMessage ??
              'This analytics section is temporarily unavailable. Placeholder values stay visible so the owner workspace remains navigable.'
            }
            title='Analytics snapshot unavailable'
          />
        </div>
      ) : null}
    </section>
  )
}

