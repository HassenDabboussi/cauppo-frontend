import { ArrowRight, Building2 } from 'lucide-react'

import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { OwnerAnalyticsOverviewRestaurantComparisonRow } from '@/contracts/rest/owner-analytics.contract'

type RestaurantSummaryGridProps = {
  restaurants?: ReadonlyArray<OwnerAnalyticsOverviewRestaurantComparisonRow>
  isLoading: boolean
  onSelectRestaurant?: (restaurantId: string) => void
}

export function RestaurantSummaryGrid({
  restaurants,
  isLoading,
  onSelectRestaurant,
}: RestaurantSummaryGridProps) {
  if (isLoading) {
    return (
      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {Array.from({ length: 3 }, (_, index) => `restaurant-summary-skeleton-${index + 1}`).map(
          (key) => (
            <Card className='border-neutral-200 bg-surface shadow-sm' key={key}>
              <CardHeader className='space-y-3'>
                <Skeleton className='h-5 w-2/3 bg-neutral-200' />
                <Skeleton className='h-4 w-1/3 bg-neutral-200' />
              </CardHeader>
              <CardContent className='space-y-4'>
                <Skeleton className='h-16 w-full bg-neutral-200' />
                <Skeleton className='h-10 w-full bg-neutral-200' />
              </CardContent>
            </Card>
          ),
        )}
      </div>
    )
  }

  if (!restaurants || restaurants.length === 0) {
    return (
      <Alert>
        <AlertDescription>
          No restaurants are connected to this owner portfolio yet.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
      {restaurants.map((restaurant) => (
        <Card className='border-neutral-200 bg-surface shadow-sm' key={restaurant.restaurantId}>
          <CardHeader className='space-y-3'>
            <div className='flex items-start justify-between gap-3'>
              <div className='flex items-center gap-3'>
                <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                  <Building2 className='h-5 w-5' />
                </div>
                <div className='min-w-0'>
                  <CardTitle className='max-w-30 truncate text-base text-neutral-dark'>
                    {restaurant.name}
                  </CardTitle>
                  <p className='text-xs text-neutral-500'>Portfolio snapshot</p>
                </div>
              </div>
              <Badge
                className={
                  restaurant.activeOrdersCount > 0
                    ? 'bg-primary/10 text-primary'
                    : 'bg-neutral-100 text-neutral-500'
                }
              >
                {restaurant.activeOrdersCount} active
              </Badge>
            </div>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='grid grid-cols-3 gap-3'>
              <div>
                <p className='text-xs text-neutral-500'>Revenue</p>
                <p className='text-sm font-semibold text-neutral-dark'>
                  {formatCurrency(restaurant.todayRevenue)}
                </p>
              </div>
              <div>
                <p className='text-xs text-neutral-500'>Orders</p>
                <p className='text-sm font-semibold text-neutral-dark'>
                  {restaurant.todayOrdersCount}
                </p>
              </div>
              <div>
                <p className='text-xs text-neutral-500'>Avg Rating</p>
                <p className='text-sm font-semibold text-neutral-dark'>
                  {typeof restaurant.averageRating === 'number'
                    ? `${restaurant.averageRating.toFixed(1)} / 5.0`
                    : '—'}
                </p>
              </div>
            </div>
            {onSelectRestaurant ? (
              <Button
                className='w-full justify-between border-neutral-200 bg-surface text-neutral-dark hover:bg-background'
                onClick={() => onSelectRestaurant(restaurant.restaurantId)}
                type='button'
                variant='outline'
              >
                Focus analytics
                <ArrowRight className='h-4 w-4' />
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
