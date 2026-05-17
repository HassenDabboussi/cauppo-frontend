import { Receipt, RefreshCcw } from 'lucide-react'

import type { CashierQueueOrder } from '../../../contracts/rest/cashier.contract'
import { CashierOrderCard, CashierOrderCardSkeleton } from '@/components/cashier/cashier-order-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type CashierAwaitingTabProps = {
  orders: ReadonlyArray<CashierQueueOrder>
  isLoading: boolean
  isError: boolean
  errorMessage: string | null
  onOpenTicket: (order: CashierQueueOrder) => void
  onRetry: () => void
}

export function CashierAwaitingTab({
  orders,
  isLoading,
  isError,
  errorMessage,
  onOpenTicket,
  onRetry,
}: CashierAwaitingTabProps) {
  if (isLoading) {
    return (
      <div className='grid gap-4 xl:grid-cols-2'>
        {[
          'cashier-order-skeleton-1',
          'cashier-order-skeleton-2',
          'cashier-order-skeleton-3',
          'cashier-order-skeleton-4',
        ].map((skeletonId) => (
          <CashierOrderCardSkeleton key={skeletonId} />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <Alert className='rounded-[28px] border-destructive/30 bg-destructive/5'>
        <AlertTitle>Unable to load the cashier queue</AlertTitle>
        <AlertDescription className='space-y-4'>
          <p>{errorMessage ?? 'The payable-order queue could not be loaded.'}</p>
          <Button className='min-h-12 gap-2' onClick={onRetry} type='button' variant='outline'>
            <RefreshCcw className='h-4 w-4' />
            Retry queue
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (orders.length === 0) {
    return (
      <Card className='rounded-[28px] border-border/70 bg-background/90 shadow-none'>
        <CardContent className='flex flex-col items-center justify-center gap-4 px-6 py-16 text-center'>
          <div className='flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
            <Receipt className='h-6 w-6' />
          </div>
          <div className='space-y-2'>
            <h4 className='text-xl font-semibold tracking-tight text-neutral-dark'>
              No orders awaiting payment
            </h4>
            <p className='max-w-md text-sm leading-6 text-neutral-500'>
              All caught up for now. New payable orders will appear here as they move into the
              cashier queue.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='grid gap-4 xl:grid-cols-2'>
      {orders.map((order) => (
        <CashierOrderCard
          key={order.id}
          onOpenTicket={onOpenTicket}
          order={order}
          showInlineSessionChip={Boolean(order.tableSessionId)}
        />
      ))}
    </div>
  )
}
