import { CheckCircle2, RefreshCcw } from 'lucide-react'

import type { CashierQueueOrder } from '../../../contracts/rest/cashier.contract'
import { CashierPaidCard, CashierPaidCardSkeleton } from '@/components/cashier/cashier-paid-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useCashierPaidOrdersQuery } from '@/services/api/cashier-api'

type CashierPaidTabProps = {
  averageOrderValue: number
  onOpenTicket: (order: CashierQueueOrder) => void
  paidTodayCount: number
  totalRevenue: number
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

const resolveErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error !== 'object' || error === null) {
    return fallback
  }

  if ('message' in error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message
  }

  if ('status' in error) {
    return `${fallback} (${String(error.status)})`
  }

  return fallback
}

export function CashierPaidTab({
  averageOrderValue,
  onOpenTicket,
  paidTodayCount,
  totalRevenue,
}: CashierPaidTabProps) {
  const {
    data: paidOrdersResponse,
    isError,
    isLoading,
    error,
    refetch,
  } = useCashierPaidOrdersQuery()

  const paidOrders = paidOrdersResponse?.orders ?? []
  const errorMessage = isError
    ? resolveErrorMessage(error, 'The paid-order history could not be loaded.')
    : null

  if (isLoading) {
    return (
      <div className='space-y-3'>
        {[
          'cashier-paid-skeleton-1',
          'cashier-paid-skeleton-2',
          'cashier-paid-skeleton-3',
          'cashier-paid-skeleton-4',
          'cashier-paid-skeleton-5',
        ].map((skeletonId) => (
          <CashierPaidCardSkeleton key={skeletonId} />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <Alert className='rounded-[28px] border-destructive/30 bg-destructive/5'>
        <AlertTitle>Unable to load paid orders</AlertTitle>
        <AlertDescription className='space-y-4'>
          <p>{errorMessage ?? 'The paid-order history could not be loaded.'}</p>
          <Button
            className='min-h-12 gap-2'
            onClick={() => void refetch()}
            type='button'
            variant='outline'
          >
            <RefreshCcw className='h-4 w-4' />
            Retry paid history
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (paidOrders.length === 0) {
    return (
      <Card className='rounded-[28px] border-border/70 bg-background/90 shadow-none'>
        <CardContent className='flex flex-col items-center justify-center gap-4 px-6 py-16 text-center'>
          <div className='flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700'>
            <CheckCircle2 className='h-6 w-6' />
          </div>
          <div className='space-y-2'>
            <h4 className='text-xl font-semibold tracking-tight text-neutral-dark'>
              No payments collected yet
            </h4>
            <p className='max-w-md text-sm leading-6 text-neutral-500'>
              Settled orders will appear here once the cashier starts marking payable orders as
              paid.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='space-y-4'>
      <div className='space-y-3'>
        {paidOrders.map((order) => (
          <CashierPaidCard key={order.id} onOpenTicket={onOpenTicket} order={order} />
        ))}
      </div>

      <Card className='rounded-[28px] border-border/70 bg-background/90 shadow-none'>
        <CardHeader className='space-y-2'>
          <CardTitle className='text-xl tracking-tight text-neutral-dark'>
            Today's summary
          </CardTitle>
        </CardHeader>
        <CardContent className='grid gap-3 text-sm text-neutral-500 sm:grid-cols-3'>
          <div className='rounded-2xl border border-border/70 bg-surface/80 p-4'>
            <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
              Orders paid
            </p>
            <p className='mt-2 text-2xl font-semibold tracking-tight text-neutral-dark'>
              {paidTodayCount}
            </p>
          </div>
          <div className='rounded-2xl border border-border/70 bg-surface/80 p-4'>
            <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
              Revenue
            </p>
            <p className='mt-2 text-2xl font-semibold tracking-tight text-neutral-dark'>
              {formatCurrency(totalRevenue)}
            </p>
          </div>
          <div className='rounded-2xl border border-border/70 bg-surface/80 p-4'>
            <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
              Average order
            </p>
            <p className='mt-2 text-2xl font-semibold tracking-tight text-neutral-dark'>
              {formatCurrency(averageOrderValue)}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
