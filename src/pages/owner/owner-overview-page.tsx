import { Loader2, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import {
  formatDashboardDate,
  getFreshnessSummary,
} from '@/components/manager/manager-dashboard-helpers'
import { OverviewKpis } from '@/components/owner/overview-kpis'
import {
  FreshnessBadge,
  useOwnerAnalyticsPanelState,
} from '@/components/owner/owner-analytics-panel'
import { RecentActivityPanel } from '@/components/owner/recent-activity-panel'
import { RestaurantComparisonTable } from '@/components/owner/restaurant-comparison-table'
import { RestaurantSummaryGrid } from '@/components/owner/restaurant-summary-grid'
import {
  ContentActivationStoppedState,
  ContentEmptyState,
  ContentForbiddenState,
  SectionUnavailableCard,
  StateBanner,
} from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export function OwnerOverviewPage() {
  const navigate = useNavigate()
  const analyticsState = useOwnerAnalyticsPanelState({ includeStats: false })
  const restaurantCount =
    analyticsState.overview?.totalRestaurants ?? analyticsState.restaurants.length
  const showOverviewEmptyState =
    analyticsState.overview?.freshness.status === 'unavailable' && restaurantCount === 0
  const showOverviewUnavailableState =
    Boolean(analyticsState.overviewErrorMessage) &&
    !analyticsState.overview &&
    analyticsState.hasStatsData
  const showOverviewFreshnessWarning =
    analyticsState.overview?.freshness.status === 'stale' ||
    (analyticsState.overview?.freshness.status === 'unavailable' && !showOverviewEmptyState)

  const handleOpenAnalytics = (restaurantId?: string) => {
    if (!restaurantId) {
      navigate('/owner/analytics')
      return
    }

    navigate(`/owner/analytics?restaurantId=${encodeURIComponent(restaurantId)}`)
  }

  if (analyticsState.isLiveActivationStopped) {
    return (
      <ContentActivationStoppedState
        description='The owner overview depends on the approved lane B analytics reads. This route stops explicitly until the live active-role REST gate is restored after a disablement or rollback.'
        redirectPath='/owner/restaurants'
        retryAction={{ label: 'Retry', onClick: analyticsState.handleRefresh }}
        title='Owner overview paused'
      />
    )
  }

  if (analyticsState.isForbidden) {
    return (
      <ContentForbiddenState description='Your current session cannot read the owner overview for this organization. Switch roles or return to a route that matches your access scope.' />
    )
  }

  return (
    <div className='space-y-8'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <h1 className='text-2xl font-semibold text-neutral-dark'>Portfolio Overview</h1>
          <p className='mt-0.5 text-sm text-neutral-500'>
            {restaurantCount} restaurant{restaurantCount === 1 ? '' : 's'} ·{' '}
            {formatDashboardDate(analyticsState.overview?.date)}
          </p>
        </div>

        <div className='flex flex-col items-stretch gap-3 sm:flex-row sm:items-center'>
          <FreshnessBadge freshness={analyticsState.currentFreshness} />
          <Button className='gap-2' onClick={() => handleOpenAnalytics()} size='sm' type='button'>
            Open analytics
          </Button>
          <Button
            className='gap-2 border-neutral-200 bg-surface text-neutral-dark'
            disabled={analyticsState.isRefreshing}
            onClick={analyticsState.handleRefresh}
            size='sm'
            type='button'
            variant='outline'
          >
            {analyticsState.isRefreshing ? (
              <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
            ) : (
              <RefreshCw className='h-4 w-4' aria-hidden='true' />
            )}
            Refresh
          </Button>
        </div>
      </div>

      <div className='space-y-6'>
        {showOverviewUnavailableState ? (
          <StateBanner
            action={{ label: 'Retry', onClick: analyticsState.handleRefresh }}
            description='The owner overview is temporarily unavailable, but the analytics section below is still available.'
            title='Overview data is temporarily unavailable'
          />
        ) : null}

        {analyticsState.overviewErrorMessage && analyticsState.overview ? (
          <StateBanner
            action={{ label: 'Retry', onClick: analyticsState.handleRefresh }}
            description={analyticsState.overviewErrorMessage}
            title='Using the latest overview snapshot'
          />
        ) : null}

        {showOverviewFreshnessWarning && analyticsState.overview?.freshness ? (
          <StateBanner
            description={
              analyticsState.overview.freshness.status === 'stale'
                ? `The overview is using a delayed snapshot. ${getFreshnessSummary(analyticsState.overview.freshness)}.`
                : 'Overview freshness is currently unavailable. Empty placeholders stay in place so you can continue navigating safely.'
            }
            title={
              analyticsState.overview.freshness.status === 'stale'
                ? 'Overview may be lagging'
                : 'Overview freshness unavailable'
            }
          />
        ) : null}

        <OverviewKpis
          isLoading={analyticsState.isOverviewLoading}
          overview={analyticsState.overview}
        />

        <section className='space-y-4'>
          <div className='flex items-center justify-between gap-3'>
            <div>
              <h2 className='text-xl font-semibold text-neutral-dark'>Restaurant Snapshot</h2>
              <p className='text-sm text-neutral-500'>
                Quick performance cards for every restaurant in the portfolio.
              </p>
            </div>
          </div>

          {showOverviewEmptyState ? (
            <ContentEmptyState
              description='Analytics will populate here once restaurants are added and start processing orders.'
              title='No overview data available'
            />
          ) : analyticsState.overviewErrorMessage && !analyticsState.overview ? (
            <SectionUnavailableCard
              action={{ label: 'Retry', onClick: analyticsState.handleRefresh }}
              description={analyticsState.overviewErrorMessage}
              title='Restaurant snapshot unavailable'
            />
          ) : (
            <>
              <RestaurantSummaryGrid
                isLoading={analyticsState.isOverviewLoading}
                onSelectRestaurant={handleOpenAnalytics}
                restaurants={analyticsState.overview?.byRestaurant}
              />

              <RestaurantComparisonTable
                caption='Owner portfolio restaurant comparison'
                emptyMessage='Restaurant comparison appears once portfolio data is available.'
                isLoading={analyticsState.isOverviewLoading}
                onSelectRestaurant={handleOpenAnalytics}
                rows={analyticsState.overview?.byRestaurant}
                title='Restaurant Comparison'
                variant='overview'
              />
            </>
          )}
        </section>

        <section className='space-y-4'>
          <div className='flex items-center justify-between gap-3'>
            <div>
              <h2 className='text-xl font-semibold text-neutral-dark'>Recent Activity</h2>
              <p className='text-sm text-neutral-500'>
                Orders, feedback, and staffing changes across the organization.
              </p>
            </div>
          </div>

          {showOverviewEmptyState ? (
            <ContentEmptyState
              description='Recent activity will populate after the first owner-scoped analytics events arrive.'
              title='No activity yet'
            />
          ) : analyticsState.overviewErrorMessage && !analyticsState.overview ? (
            <SectionUnavailableCard
              action={{ label: 'Retry', onClick: analyticsState.handleRefresh }}
              description={analyticsState.overviewErrorMessage}
              title='Recent activity unavailable'
            />
          ) : (
            <RecentActivityPanel
              activities={analyticsState.overview?.recentActivity}
              isLoading={analyticsState.isOverviewLoading}
            />
          )}
        </section>
      </div>
    </div>
  )
}
