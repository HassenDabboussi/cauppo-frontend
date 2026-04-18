import { ArrowLeft, CircleAlert, CreditCard, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import {
  SubscriptionDetailCard,
  type SubscriptionDetailCardReadState,
} from '@/components/owner/subscription-detail-card'
import { SubscriptionPortfolioCard } from '@/components/owner/subscription-portfolio-card'
import {
  ContentEmptyState,
  ContentForbiddenState,
  SectionUnavailableCard,
  StateBanner,
} from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { OwnerSubscriptionStatus } from '@/contracts/rest/owner.contract'
import {
  useGetOwnerRestaurantSubscriptionQuery,
  useGetOwnerSubscriptionPortfolioQuery,
} from '@/services/api/owner-api'

const isDegradedSubscriptionStatus = (
  status: OwnerSubscriptionStatus,
): status is 'PAST_DUE' | 'CANCELLED' => status === 'PAST_DUE' || status === 'CANCELLED'

const resolveDegradedStateCopy = (
  status: 'PAST_DUE' | 'CANCELLED',
  restaurantName: string,
) => {
  if (status === 'PAST_DUE') {
    return {
      title: `${restaurantName} is PAST_DUE`,
      description:
        'Owner access stays limited to read-only billing visibility until the overdue renewal is resolved outside the Sprint 10 subscription surface.',
    }
  }

  return {
    title: `${restaurantName} is CANCELLED`,
    description:
      'This subscription no longer renews automatically. Historical billing data remains visible here, but no payment or renewal actions are exposed in Sprint 10.',
  }
}

export function OwnerSubscriptionPage() {
  const portfolioQuery = useGetOwnerSubscriptionPortfolioQuery()
  const restaurants = portfolioQuery.data?.restaurants ?? []
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null)

  useEffect(() => {
    if (portfolioQuery.isFetching) {
      return
    }

    if (restaurants.length === 0) {
      setSelectedRestaurantId(null)
      return
    }

    setSelectedRestaurantId((current) => {
      if (current && restaurants.some((restaurant) => restaurant.restaurantId === current)) {
        return current
      }

      return restaurants[0]?.restaurantId ?? null
    })
  }, [portfolioQuery.isFetching, restaurants])

  const detailQuery = useGetOwnerRestaurantSubscriptionQuery(selectedRestaurantId ?? '', {
    skip: !selectedRestaurantId,
  })

  const selectedRestaurant = restaurants.find(
    (restaurant) => restaurant.restaurantId === selectedRestaurantId,
  )
  const selectedStatus = selectedRestaurant?.subscription.status ?? null
  const degradedRestaurants = restaurants.filter((restaurant) =>
    isDegradedSubscriptionStatus(restaurant.subscription.status),
  )
  const isForbidden = isApiError(portfolioQuery.error) && portfolioQuery.error.status === 403
  const isInitialLoading = portfolioQuery.isLoading && !portfolioQuery.data
  const portfolioErrorMessage = portfolioQuery.error
    ? getApiErrorMessage(
        portfolioQuery.error,
        'Unable to load owner subscription data right now.',
      )
    : null
  const detailErrorMessage = detailQuery.error
    ? getApiErrorMessage(
        detailQuery.error,
        'Unable to load the selected restaurant billing detail right now.',
      )
    : null
  const portfolioRefreshMessage = portfolioQuery.data && portfolioErrorMessage ? portfolioErrorMessage : null
  const detailErrorStatus = isApiError(detailQuery.error) ? detailQuery.error.status : null
  const detailReadState: SubscriptionDetailCardReadState = !selectedRestaurantId || detailQuery.data
    ? 'idle'
    : detailErrorStatus === 403
      ? 'forbidden'
      : detailErrorStatus === 404
        ? 'not-found'
        : detailQuery.error
          ? 'error'
          : 'idle'
  const detailBlockingErrorMessage = detailReadState === 'error' ? detailErrorMessage : null
  const detailWarningMessage = detailQuery.data && detailErrorMessage ? detailErrorMessage : null
  const degradedStateCopy =
    selectedStatus && isDegradedSubscriptionStatus(selectedStatus) && selectedRestaurant
      ? resolveDegradedStateCopy(selectedStatus, selectedRestaurant.restaurantName)
      : null

  const handleRefresh = () => {
    void portfolioQuery.refetch()

    if (selectedRestaurantId) {
      void detailQuery.refetch()
    }
  }

  if (isForbidden) {
    return (
      <ContentForbiddenState description='Only organization owners can access restaurant subscription status for the selected owner workspace.' />
    )
  }

  if (!portfolioQuery.data && portfolioErrorMessage) {
    return (
      <SectionUnavailableCard
        action={{ label: 'Retry', onClick: handleRefresh }}
        description={portfolioErrorMessage}
        title='Subscription portfolio unavailable'
      />
    )
  }

  if (!portfolioQuery.isLoading && restaurants.length === 0) {
    return (
      <ContentEmptyState
        action={{ label: 'Refresh', onClick: handleRefresh }}
        description='Restaurant subscription records will appear here once the selected owner organization has one or more restaurants linked to billing.'
        icon={CreditCard}
        title='No restaurant billing records yet'
      />
    )
  }

  return (
    <div className='space-y-8'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div className='space-y-3'>
          <Button asChild size='sm' variant='outline'>
            <Link to='/owner/profile'>
              <ArrowLeft className='h-4 w-4' aria-hidden='true' />
              Back to profile
            </Link>
          </Button>
          <div>
            <div className='flex flex-wrap items-center gap-3'>
              <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>
                Billing Portfolio
              </h1>
              <Badge className='bg-primary/10 text-primary' variant='secondary'>
                Read only
              </Badge>
            </div>
            <p className='mt-1 max-w-3xl text-sm leading-6 text-neutral-500'>
              Review organization-level subscription coverage, inspect one restaurant at a time,
              and keep billing-history detail scoped to the selected restaurant.
            </p>
          </div>
        </div>

        <Badge className='border-neutral-200 bg-background text-neutral-500' variant='outline'>
          Owner billing workspace
        </Badge>
      </div>

      {isInitialLoading ? (
        <Alert>
          <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          <AlertTitle>Loading subscription portfolio</AlertTitle>
          <AlertDescription>
            We are reading the owner billing portfolio and the current restaurant-scoped detail now.
          </AlertDescription>
        </Alert>
      ) : null}

      <Alert>
        <CircleAlert className='h-4 w-4' aria-hidden='true' />
        <AlertTitle>Restaurant-scoped billing only</AlertTitle>
        <AlertDescription>
          The owner portfolio aggregates restaurant subscriptions for visibility, but this page does
          not introduce a separate organization subscription record or any pay or renew controls.
        </AlertDescription>
      </Alert>

      {portfolioRefreshMessage ? (
        <StateBanner
          action={{ label: 'Retry refresh', onClick: handleRefresh }}
          description={`${portfolioRefreshMessage} Showing the latest owner subscription snapshot already on screen.`}
          title='Portfolio refresh incomplete'
        />
      ) : null}

      {degradedStateCopy ? (
        <Alert variant='destructive'>
          <CreditCard className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{degradedStateCopy.title}</AlertTitle>
          <AlertDescription>{degradedStateCopy.description}</AlertDescription>
        </Alert>
      ) : degradedRestaurants.length > 0 ? (
        <Alert variant='destructive'>
          <CreditCard className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Degraded subscription states are present</AlertTitle>
          <AlertDescription>
            {degradedRestaurants.length} restaurant
            {degradedRestaurants.length === 1 ? ' is' : 's are'} currently in a PAST_DUE or
            CANCELLED state. Those locations remain visible for read-only inspection only.
          </AlertDescription>
        </Alert>
      ) : null}

      <SubscriptionPortfolioCard
        isLoading={portfolioQuery.isLoading && !portfolioQuery.data}
        onSelectRestaurant={setSelectedRestaurantId}
        portfolio={portfolioQuery.data}
        selectedRestaurantId={selectedRestaurantId}
      />

      <SubscriptionDetailCard
        detail={detailQuery.data}
        errorMessage={detailBlockingErrorMessage}
        isLoading={Boolean(selectedRestaurantId) && detailQuery.isLoading && !detailQuery.data}
        onRetry={selectedRestaurantId ? () => void detailQuery.refetch() : undefined}
        readState={detailReadState}
        restaurantName={selectedRestaurant?.restaurantName ?? null}
        warningMessage={
          detailWarningMessage
            ? `${detailWarningMessage} Showing the most recent restaurant detail snapshot we could preserve on screen.`
            : null
        }
      />
    </div>
  )
}