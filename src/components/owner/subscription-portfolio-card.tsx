import { AlertTriangle, Building2, CalendarClock, CheckCircle2, CreditCard } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
  OwnerSubscriptionPortfolioResponse,
  OwnerSubscriptionPortfolioRestaurant,
  OwnerSubscriptionStatus,
} from '@/contracts/rest/owner.contract'
import { cn } from '@/lib/utils'

type SubscriptionPortfolioCardProps = {
  isLoading?: boolean
  onSelectRestaurant: (restaurantId: string) => void
  selectedRestaurantId: string | null
  portfolio?: OwnerSubscriptionPortfolioResponse
}

const statusMeta: Record<
  OwnerSubscriptionStatus,
  { badgeClassName: string; helperText: string | null; label: string; rowClassName?: string }
> = {
  TRIALING: {
    badgeClassName: 'border-amber-300 bg-amber-50 text-amber-800',
    helperText: 'Trial window still active',
    label: 'TRIALING',
  },
  ACTIVE: {
    badgeClassName: 'bg-primary/10 text-primary',
    helperText: 'In good standing',
    label: 'ACTIVE',
  },
  PAST_DUE: {
    badgeClassName: 'border-red-200 bg-red-50 text-red-700',
    helperText: 'Read-only access limited',
    label: 'PAST_DUE',
    rowClassName: 'bg-red-50/40',
  },
  CANCELLED: {
    badgeClassName: 'border-neutral-300 bg-neutral-100 text-neutral-700',
    helperText: 'Will not renew',
    label: 'CANCELLED',
    rowClassName: 'bg-neutral-100/70',
  },
}

const dateFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const compactCurrencyFormatter = new Intl.NumberFormat('en', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})

const formatDate = (value: string | null) => {
  if (!value) {
    return 'Not scheduled'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not scheduled'
  }

  return dateFormatter.format(date)
}

const formatLatestPayment = (restaurant: OwnerSubscriptionPortfolioRestaurant) => {
  if (!restaurant.latestPayment) {
    return 'No payment history yet'
  }

  return `${compactCurrencyFormatter.format(restaurant.latestPayment.amount)} ${restaurant.latestPayment.currency}`
}

const resolveRenewalLabel = (restaurant: OwnerSubscriptionPortfolioRestaurant) => {
  if (restaurant.subscription.status === 'PAST_DUE') {
    return 'Retry needed'
  }

  if (restaurant.subscription.status === 'CANCELLED') {
    return 'Will not renew'
  }

  return formatDate(restaurant.subscription.nextPaymentDate)
}

const resolvePortfolioSummary = (
  restaurants: ReadonlyArray<OwnerSubscriptionPortfolioRestaurant>,
) => {
  const summary = {
    restaurantCount: restaurants.length,
    activeCount: 0,
    trialingCount: 0,
    pastDueCount: 0,
    cancelledCount: 0,
    nextRenewalLabel: 'No renewal scheduled',
    latestSuccessfulPaymentLabel: 'No successful payments yet',
  }

  let nextRenewal: { name: string; date: Date } | null = null
  let latestSuccessfulPayment: { date: Date } | null = null

  for (const restaurant of restaurants) {
    if (restaurant.subscription.status === 'ACTIVE') {
      summary.activeCount += 1
    }

    if (restaurant.subscription.status === 'TRIALING') {
      summary.trialingCount += 1
    }

    if (restaurant.subscription.status === 'PAST_DUE') {
      summary.pastDueCount += 1
    }

    if (restaurant.subscription.status === 'CANCELLED') {
      summary.cancelledCount += 1
    }

    if (restaurant.subscription.nextPaymentDate) {
      const nextDate = new Date(restaurant.subscription.nextPaymentDate)

      if (!Number.isNaN(nextDate.getTime()) && (!nextRenewal || nextDate < nextRenewal.date)) {
        nextRenewal = {
          name: restaurant.restaurantName,
          date: nextDate,
        }
      }
    }

    if (restaurant.latestPayment?.status === 'SUCCEEDED' && restaurant.latestPayment.paidAt) {
      const paidAt = new Date(restaurant.latestPayment.paidAt)

      if (
        !Number.isNaN(paidAt.getTime()) &&
        (!latestSuccessfulPayment || paidAt > latestSuccessfulPayment.date)
      ) {
        latestSuccessfulPayment = { date: paidAt }
      }
    }
  }

  if (nextRenewal) {
    summary.nextRenewalLabel = `${nextRenewal.name} on ${dateFormatter.format(nextRenewal.date)}`
  }

  if (latestSuccessfulPayment) {
    summary.latestSuccessfulPaymentLabel = dateFormatter.format(latestSuccessfulPayment.date)
  }

  return summary
}

function PortfolioOverviewSkeleton() {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-3'>
        <Skeleton className='h-6 w-44' />
        <Skeleton className='h-4 w-80 max-w-full' />
      </CardHeader>
      <CardContent className='grid gap-4 md:grid-cols-3'>
        {[
          'subscription-portfolio-stat-skeleton-1',
          'subscription-portfolio-stat-skeleton-2',
          'subscription-portfolio-stat-skeleton-3',
        ].map((skeletonKey) => (
          <div className='rounded-2xl border border-neutral-200/80 p-4' key={skeletonKey}>
            <Skeleton className='h-4 w-28' />
            <Skeleton className='mt-3 h-8 w-16' />
            <Skeleton className='mt-2 h-4 w-36' />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function PortfolioTableSkeleton() {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-3'>
        <Skeleton className='h-6 w-36' />
        <Skeleton className='h-4 w-72 max-w-full' />
      </CardHeader>
      <CardContent className='space-y-3'>
        {[
          'subscription-portfolio-table-skeleton-1',
          'subscription-portfolio-table-skeleton-2',
          'subscription-portfolio-table-skeleton-3',
          'subscription-portfolio-table-skeleton-4',
        ].map((skeletonKey) => (
          <div
            className='grid gap-3 rounded-2xl border border-neutral-200/80 p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.7fr)_auto]'
            key={skeletonKey}
          >
            <Skeleton className='h-10 w-full' />
            <Skeleton className='h-10 w-full' />
            <Skeleton className='h-10 w-full' />
            <Skeleton className='h-10 w-28' />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function SubscriptionPortfolioCard({
  isLoading = false,
  onSelectRestaurant,
  selectedRestaurantId,
  portfolio,
}: SubscriptionPortfolioCardProps) {
  if (isLoading || !portfolio) {
    return (
      <div className='space-y-6'>
        <PortfolioOverviewSkeleton />
        <PortfolioTableSkeleton />
      </div>
    )
  }

  const summary = resolvePortfolioSummary(portfolio.restaurants)
  const degradedCount = summary.pastDueCount + summary.cancelledCount

  return (
    <div className='space-y-6'>
      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='gap-4 md:flex-row md:items-start md:justify-between'>
          <div className='space-y-2'>
            <div className='flex items-center gap-2 text-sm font-medium text-primary'>
              <CreditCard className='h-4 w-4' aria-hidden='true' />
              Portfolio overview
            </div>
            <CardTitle className='text-2xl text-neutral-dark'>
              {portfolio.organizationName}
            </CardTitle>
            <CardDescription className='max-w-2xl text-sm leading-6 text-neutral-500'>
              Organization totals are derived from restaurant-scoped subscriptions. This owner
              surface stays read only in Sprint 10.
            </CardDescription>
          </div>
          <Badge className='w-fit bg-primary/10 text-primary' variant='secondary'>
            Read only
          </Badge>
        </CardHeader>
        <CardContent className='grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)]'>
          <div className='rounded-3xl border border-neutral-200/80 bg-background p-5'>
            <div className='flex items-center gap-3'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                <Building2 className='h-5 w-5' aria-hidden='true' />
              </div>
              <div>
                <p className='text-sm font-medium text-neutral-500'>Restaurants tracked</p>
                <p className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                  {summary.restaurantCount}
                </p>
              </div>
            </div>
            <p className='mt-4 text-sm text-neutral-500'>
              {summary.activeCount} active, {summary.trialingCount} trialing, {summary.pastDueCount}{' '}
              past due, {summary.cancelledCount} cancelled.
            </p>
          </div>

          <div className='rounded-3xl border border-neutral-200/80 bg-background p-5'>
            <div className='flex items-center gap-3'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-700'>
                <CalendarClock className='h-5 w-5' aria-hidden='true' />
              </div>
              <div>
                <p className='text-sm font-medium text-neutral-500'>Next renewal</p>
                <p className='text-base font-semibold text-neutral-dark'>
                  {summary.nextRenewalLabel}
                </p>
              </div>
            </div>
            <p className='mt-4 text-sm text-neutral-500'>
              Upcoming renewal dates stay restaurant scoped and do not create a separate
              organization billing record.
            </p>
          </div>

          <div className='rounded-3xl border border-neutral-200/80 bg-background p-5'>
            <div className='flex items-center gap-3'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700'>
                <CheckCircle2 className='h-5 w-5' aria-hidden='true' />
              </div>
              <div>
                <p className='text-sm font-medium text-neutral-500'>Latest successful payment</p>
                <p className='text-base font-semibold text-neutral-dark'>
                  {summary.latestSuccessfulPaymentLabel}
                </p>
              </div>
            </div>
            <p className='mt-4 text-sm text-neutral-500'>
              The page remains a billing read surface only. Payment execution and renewal controls
              stay out of scope.
            </p>
          </div>
        </CardContent>
      </Card>

      {degradedCount > 0 ? (
        <Alert variant='destructive'>
          <AlertTriangle className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>
            {degradedCount} restaurant{degradedCount === 1 ? '' : 's'} in degraded billing state
          </AlertTitle>
          <AlertDescription>
            PAST_DUE and CANCELLED subscriptions remain visible so owners can inspect the read-only
            billing portfolio without exposing payment or renewal controls.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='gap-4 md:flex-row md:items-start md:justify-between'>
          <div className='space-y-2'>
            <CardTitle className='text-xl text-neutral-dark'>Restaurants</CardTitle>
            <CardDescription className='text-sm leading-6 text-neutral-500'>
              Inspect the subscription status and most recent payment snapshot for each restaurant,
              then select one location for detailed billing history.
            </CardDescription>
          </div>
          <Badge className='border-neutral-200 bg-background text-neutral-500' variant='outline'>
            {portfolio.restaurants.length} locations
          </Badge>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Restaurant</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Renewal</TableHead>
                <TableHead>Latest payment</TableHead>
                <TableHead className='text-right'>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {portfolio.restaurants.map((restaurant) => {
                const isSelected = restaurant.restaurantId === selectedRestaurantId
                const status = statusMeta[restaurant.subscription.status]

                return (
                  <TableRow
                    className={cn(status.rowClassName, isSelected ? 'bg-primary/5' : null)}
                    data-state={isSelected ? 'selected' : undefined}
                    key={restaurant.restaurantId}
                  >
                    <TableCell>
                      <div className='space-y-1'>
                        <p className='font-medium text-neutral-dark'>{restaurant.restaurantName}</p>
                        <p className='text-xs text-neutral-500'>
                          Current period ends {formatDate(restaurant.subscription.currentPeriodEnd)}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>{restaurant.subscription.planName}</TableCell>
                    <TableCell>
                      <div className='space-y-1'>
                        <Badge className={status.badgeClassName} variant='outline'>
                          {status.label}
                        </Badge>
                        {status.helperText ? (
                          <p className='text-xs text-neutral-500'>{status.helperText}</p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>{resolveRenewalLabel(restaurant)}</TableCell>
                    <TableCell>
                      <div className='space-y-1'>
                        <p>{formatLatestPayment(restaurant)}</p>
                        <p className='text-xs text-neutral-500'>
                          {restaurant.latestPayment?.paidAt
                            ? `Paid ${formatDate(restaurant.latestPayment.paidAt)}`
                            : 'Awaiting first charge'}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className='text-right'>
                      <Button
                        onClick={() => onSelectRestaurant(restaurant.restaurantId)}
                        size='sm'
                        type='button'
                        variant={isSelected ? 'secondary' : 'outline'}
                      >
                        {isSelected ? 'Selected' : 'Inspect billing'}
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
