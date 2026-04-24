import { AlertTriangle, CreditCard, Lock, SearchX } from 'lucide-react'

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type {
  OwnerRestaurantSubscriptionResponse,
  OwnerSubscriptionStatus,
} from '@/contracts/rest/owner.contract'
import { cn } from '@/lib/utils'

export type SubscriptionDetailCardReadState = 'idle' | 'forbidden' | 'not-found' | 'error'

type SubscriptionDetailCardProps = {
  detail?: OwnerRestaurantSubscriptionResponse
  errorMessage?: string | null
  isLoading?: boolean
  onRetry?: () => void
  readState?: SubscriptionDetailCardReadState
  restaurantName?: string | null
  warningMessage?: string | null
}

const statusMeta: Record<
  OwnerSubscriptionStatus,
  {
    badgeClassName: string
    description: string
    label: string
    tone: 'default' | 'destructive'
    title: string
  }
> = {
  TRIALING: {
    badgeClassName: 'border-amber-300 bg-amber-50 text-amber-800',
    description:
      'This restaurant is still in a trial period. Billing history will remain read only here.',
    label: 'TRIALING',
    tone: 'default',
    title: 'Trial subscription in progress',
  },
  ACTIVE: {
    badgeClassName: 'bg-primary/10 text-primary',
    description: 'The restaurant subscription is active and within its current billing period.',
    label: 'ACTIVE',
    tone: 'default',
    title: 'Subscription active',
  },
  PAST_DUE: {
    badgeClassName: 'border-red-200 bg-red-50 text-red-700',
    description:
      'Access stays read only here while the latest renewal remains overdue or a payment retry is needed.',
    label: 'PAST_DUE',
    tone: 'destructive',
    title: 'Subscription past due',
  },
  CANCELLED: {
    badgeClassName: 'border-neutral-300 bg-neutral-100 text-neutral-700',
    description:
      'The subscription was cancelled. Historical billing information remains visible for owner review.',
    label: 'CANCELLED',
    tone: 'destructive',
    title: 'Subscription cancelled',
  },
}

const dateFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const currencyFormatter = new Intl.NumberFormat('en', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
})

const formatDate = (value: string | null) => {
  if (!value) {
    return 'Unavailable'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unavailable'
  }

  return dateFormatter.format(date)
}

const formatAmount = (amount: number, currency: string) =>
  `${currencyFormatter.format(amount)} ${currency}`

function DetailSkeleton() {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-3'>
        <Skeleton className='h-6 w-56' />
        <Skeleton className='h-4 w-80 max-w-full' />
      </CardHeader>
      <CardContent className='space-y-6'>
        <Skeleton className='h-14 w-full rounded-2xl' />
        <div className='grid gap-4 md:grid-cols-2'>
          {[
            'subscription-detail-skeleton-1',
            'subscription-detail-skeleton-2',
            'subscription-detail-skeleton-3',
            'subscription-detail-skeleton-4',
          ].map((skeletonKey) => (
            <div className='rounded-2xl border border-neutral-200/80 p-4' key={skeletonKey}>
              <Skeleton className='h-4 w-24' />
              <Skeleton className='mt-3 h-7 w-32' />
              <Skeleton className='mt-2 h-4 w-28' />
            </div>
          ))}
        </div>
        <Skeleton className='h-56 w-full rounded-2xl' />
      </CardContent>
    </Card>
  )
}

function DetailStateCard({
  description,
  icon,
  onRetry,
  title,
}: {
  description: string
  icon: 'forbidden' | 'not-found' | 'unavailable'
  onRetry?: () => void
  title: string
}) {
  const Icon = icon === 'forbidden' ? Lock : icon === 'not-found' ? SearchX : AlertTriangle

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-2'>
        <CardTitle className='text-xl text-neutral-dark'>Selected restaurant detail</CardTitle>
        <CardDescription className='text-sm leading-6 text-neutral-500'>
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <Alert variant={icon === 'unavailable' ? 'destructive' : 'default'}>
          <Icon className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>{description}</AlertDescription>
        </Alert>
        {onRetry ? (
          <div className='flex justify-end'>
            <Button onClick={onRetry} type='button' variant='outline'>
              Retry detail read
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function SubscriptionDetailCard({
  detail,
  errorMessage,
  isLoading = false,
  onRetry,
  readState = 'idle',
  restaurantName,
  warningMessage,
}: SubscriptionDetailCardProps) {
  if (isLoading) {
    return <DetailSkeleton />
  }

  if (readState === 'forbidden') {
    return (
      <DetailStateCard
        description={
          restaurantName
            ? `${restaurantName} is outside the current owner scope or the session no longer has access to this restaurant billing read.`
            : 'The current session no longer has access to the selected restaurant billing read.'
        }
        icon='forbidden'
        onRetry={onRetry}
        title='Restaurant detail forbidden'
      />
    )
  }

  if (readState === 'not-found') {
    return (
      <DetailStateCard
        description={
          restaurantName
            ? `${restaurantName} no longer has a readable subscription record in the current owner organization, or the restaurant detail was removed.`
            : 'The selected restaurant billing record could not be found in the current owner organization.'
        }
        icon='not-found'
        onRetry={onRetry}
        title='Restaurant detail not found'
      />
    )
  }

  if (errorMessage) {
    return (
      <DetailStateCard
        description={
          restaurantName
            ? `We could not load the current billing detail for ${restaurantName}. ${errorMessage}`
            : `We could not load the current billing detail for the selected restaurant. ${errorMessage}`
        }
        icon='unavailable'
        onRetry={onRetry}
        title='Billing detail unavailable'
      />
    )
  }

  if (!detail) {
    return (
      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='space-y-2'>
          <CardTitle className='text-xl text-neutral-dark'>Selected restaurant detail</CardTitle>
          <CardDescription className='text-sm leading-6 text-neutral-500'>
            Select a restaurant from the portfolio list to inspect its current billing cycle and
            payment history.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const status = statusMeta[detail.subscription.status]
  const latestPaymentMethod = detail.paymentHistory.find(
    (payment) => payment.paymentMethodType || payment.paymentMethodLast4,
  )
  const isDegraded =
    detail.subscription.status === 'PAST_DUE' || detail.subscription.status === 'CANCELLED'

  return (
    <Card
      className={cn(
        'border-neutral-200 bg-surface shadow-sm',
        detail.subscription.status === 'PAST_DUE' && 'border-red-200',
        detail.subscription.status === 'CANCELLED' && 'border-neutral-300',
      )}
    >
      <CardHeader className='gap-4 md:flex-row md:items-start md:justify-between'>
        <div className='space-y-2'>
          <div className='flex items-center gap-2 text-sm font-medium text-primary'>
            <CreditCard className='h-4 w-4' aria-hidden='true' />
            Selected restaurant detail
          </div>
          <CardTitle className='text-2xl text-neutral-dark'>{detail.restaurant.name}</CardTitle>
          <CardDescription className='max-w-2xl text-sm leading-6 text-neutral-500'>
            Review the current plan, billing cadence, and restaurant-scoped payment history without
            exposing any payment execution controls.
          </CardDescription>
        </div>
        <Badge className={status.badgeClassName} variant='outline'>
          {status.label}
        </Badge>
      </CardHeader>
      <CardContent className='space-y-6'>
        {warningMessage ? (
          <Alert className='border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'>
            <AlertTriangle className='h-4 w-4' aria-hidden='true' />
            <AlertTitle>Showing the latest preserved detail snapshot</AlertTitle>
            <AlertDescription>{warningMessage}</AlertDescription>
          </Alert>
        ) : null}

        {isDegraded ? (
          <Alert variant={status.tone === 'destructive' ? 'destructive' : 'default'}>
            <AlertTriangle className='h-4 w-4' aria-hidden='true' />
            <AlertTitle>{status.title}</AlertTitle>
            <AlertDescription>{status.description}</AlertDescription>
          </Alert>
        ) : null}

        <Tabs defaultValue='overview'>
          <TabsList className='grid w-full grid-cols-2 md:w-auto'>
            <TabsTrigger value='overview'>Overview</TabsTrigger>
            <TabsTrigger value='billing-history'>Billing history</TabsTrigger>
          </TabsList>

          <TabsContent className='space-y-4 pt-4' value='overview'>
            <div className='grid gap-4 md:grid-cols-2'>
              <div className='rounded-3xl border border-neutral-200/80 bg-background p-5'>
                <p className='text-sm font-medium text-neutral-500'>Plan</p>
                <p className='mt-2 text-xl font-semibold text-neutral-dark'>
                  {detail.subscription.plan.name}
                </p>
                <p className='mt-2 text-sm text-neutral-500'>
                  {formatAmount(detail.subscription.plan.price, detail.subscription.plan.currency)}{' '}
                  / {detail.subscription.plan.billingCycle === 'YEARLY' ? 'year' : 'month'}
                </p>
              </div>

              <div
                className={cn(
                  'rounded-3xl border border-neutral-200/80 bg-background p-5',
                  detail.subscription.status === 'PAST_DUE' && 'border-red-200 bg-red-50/60',
                  detail.subscription.status === 'CANCELLED' &&
                    'border-neutral-300 bg-neutral-100/80',
                )}
              >
                <p className='text-sm font-medium text-neutral-500'>Current status</p>
                <div className='mt-2 flex flex-wrap items-center gap-3'>
                  <Badge className={status.badgeClassName} variant='outline'>
                    {status.label}
                  </Badge>
                  <p className='text-base font-semibold text-neutral-dark'>{status.title}</p>
                </div>
                <p className='mt-2 text-sm text-neutral-500'>{status.description}</p>
              </div>

              <div className='rounded-3xl border border-neutral-200/80 bg-background p-5'>
                <p className='text-sm font-medium text-neutral-500'>Current billing period</p>
                <p className='mt-2 text-base font-semibold text-neutral-dark'>
                  {formatDate(detail.subscription.currentPeriodStart)} to{' '}
                  {formatDate(detail.subscription.currentPeriodEnd)}
                </p>
                <p className='mt-2 text-sm text-neutral-500'>
                  Next payment date: {formatDate(detail.subscription.nextPaymentDate)}
                </p>
              </div>

              <div className='rounded-3xl border border-neutral-200/80 bg-background p-5'>
                <p className='text-sm font-medium text-neutral-500'>Payment method summary</p>
                <p className='mt-2 text-base font-semibold text-neutral-dark'>
                  {latestPaymentMethod?.paymentMethodType === 'CARD'
                    ? `Konnect card ${latestPaymentMethod.paymentMethodLast4 ? `•••• ${latestPaymentMethod.paymentMethodLast4}` : ''}`
                    : 'No saved payment method on record'}
                </p>
                <p className='mt-2 text-sm text-neutral-500'>
                  Last billed on{' '}
                  {formatDate(
                    detail.paymentHistory[0]?.paidAt ?? detail.subscription.currentPeriodStart,
                  )}
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent className='pt-4' value='billing-history'>
            <div className='rounded-3xl border border-neutral-200/80 bg-background'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Method</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detail.paymentHistory.length > 0 ? (
                    detail.paymentHistory.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>{formatDate(payment.paidAt)}</TableCell>
                        <TableCell>{detail.subscription.plan.name}</TableCell>
                        <TableCell>{formatAmount(payment.amount, payment.currency)}</TableCell>
                        <TableCell>
                          <Badge
                            className={
                              payment.status === 'SUCCEEDED'
                                ? 'bg-primary/10 text-primary'
                                : payment.status === 'FAILED'
                                  ? 'bg-destructive/10 text-destructive'
                                  : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                            }
                            variant='outline'
                          >
                            {payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {payment.paymentMethodType === 'CARD'
                            ? `Card ${payment.paymentMethodLast4 ? `•••• ${payment.paymentMethodLast4}` : ''}`
                            : 'Unavailable'}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell className='py-10 text-center text-sm text-neutral-500' colSpan={5}>
                        No payment history is available for this restaurant yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
