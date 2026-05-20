import { BellRing, Clock3, CookingPot, ReceiptText, ScanLine, Utensils, Users2 } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/lib/currency'
import { useGetCustomerOrdersQuery, type CustomerOrderSummary } from '@/services/api/customer-api'
import { useCustomerSessionExit } from '@/hooks/use-customer-session-exit'

const statusIconMap = {
  ACCEPTED: ReceiptText,
  PENDING: Clock3,
  PREPARING: CookingPot,
  READY: BellRing,
} as const

function formatRelativeTime(timestamp: string) {
  const elapsedMs = Date.now() - new Date(timestamp).getTime()

  if (Number.isNaN(elapsedMs) || elapsedMs < 60_000) {
    return 'Just now'
  }

  const elapsedMinutes = Math.max(1, Math.floor(elapsedMs / 60_000))

  if (elapsedMinutes < 60) {
    return `${elapsedMinutes} min ago`
  }

  return `${Math.floor(elapsedMinutes / 60)} hr ago`
}

function getOrderGroupLabel(order: CustomerOrderSummary) {
  if (order.participationMode === 'SHARED_ORDER') {
    return 'Shared table order'
  }

  return 'Table order'
}

export function CustomerProfileActiveOrdersPage() {
  const { data, isLoading, isError, error } = useGetCustomerOrdersQuery({
    tab: 'active',
    limit: 20,
  })
  const { activeWorkspace, exitDialog, requestScanToOrder } = useCustomerSessionExit()

  if (isLoading) {
    return <div className='text-sm text-neutral-500'>Loading active orders...</div>
  }

  if (isError) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {typeof error === 'object' && error && 'message' in error
            ? String(error.message)
            : 'Active orders could not be loaded.'}
        </AlertDescription>
      </Alert>
    )
  }

  if (!data || data.orders.length === 0) {
    return (
      <>
        <Card>
          <CardContent className='space-y-4 p-6 text-center'>
            <div className='mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <ScanLine aria-hidden='true' className='size-5' />
            </div>
            <div className='space-y-1'>
              <h2 className='text-lg font-semibold text-neutral-dark'>Live Now</h2>
              <p className='text-sm font-medium text-neutral-700'>No live orders right now.</p>
              <p className='text-sm text-neutral-500'>
                Scan a table to start ordering or check back here after placing an order.
              </p>
            </div>
            <Button onClick={requestScanToOrder} type='button'>
              Scan to Order
            </Button>
            {activeWorkspace ? (
              <Button asChild type='button' variant='outline'>
                <NavLink to={`/table/${activeWorkspace.tableId}/menu`} replace>
                  Back to table {activeWorkspace.tableNumber ?? ''}
                </NavLink>
              </Button>
            ) : null}
          </CardContent>
        </Card>
        {exitDialog}
      </>
    )
  }

  return (
    <div className='space-y-4'>
      <div>
        <p className='text-xs font-semibold uppercase tracking-[0.18em] text-primary'>
          Customer Hub
        </p>
        <h2 className='text-2xl font-semibold text-neutral-dark'>Live Now</h2>
        <p className='text-sm text-neutral-500'>
          Track active orders by table visit while each order remains its own record.
        </p>
      </div>
      {data.orders.map((order) => (
        <Card className='overflow-hidden border-l-4 border-l-primary shadow-sm' key={order.id}>
          <CardContent className='space-y-4 p-4'>
            <div className='flex items-start justify-between gap-4'>
              <div className='flex min-w-0 items-start gap-3'>
                <div className='flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                  {(() => {
                    const Icon =
                      statusIconMap[order.status as keyof typeof statusIconMap] ?? Utensils

                    return (
                      <Icon
                        aria-hidden='true'
                        className={`size-5 ${order.status === 'PREPARING' ? 'animate-pulse' : ''}`}
                      />
                    )
                  })()}
                </div>
                <div className='min-w-0 space-y-2'>
                  <div>
                    <p className='truncate text-sm font-semibold text-neutral-dark'>
                      {order.restaurantName}
                    </p>
                    <p className='text-xs text-neutral-500'>
                      Order #{order.id.slice(-6).toUpperCase()} · {formatRelativeTime(order.createdAt)}
                    </p>
                  </div>
                  <div className='flex flex-wrap gap-2 text-xs text-neutral-600'>
                    <span className='rounded-full bg-neutral-100 px-2 py-1'>
                      {order.tableNumber}
                    </span>
                    <span className='rounded-full bg-primary/10 px-2 py-1 text-primary'>
                      {getOrderGroupLabel(order)}
                    </span>
                    {order.participantCount ? (
                      <span className='inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-1'>
                        <Users2 aria-hidden='true' className='size-3' />
                        {order.participantCount} diners in this visit
                      </span>
                    ) : null}
                  </div>
                  <p className='text-xs text-neutral-500'>
                    {order.itemCount} item{order.itemCount === 1 ? '' : 's'} ·{' '}
                    {formatCurrency(order.totalPrice)}
                  </p>
                  {order.organizerDisplayName ? (
                    <p className='text-xs text-neutral-500'>
                      Organizer: {order.organizerDisplayName}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className='space-y-2 text-right'>
                <Badge className='border-0 bg-primary/10 text-primary'>{order.status}</Badge>
                {order.status === 'PREPARING' ? (
                  <p className='text-[11px] font-medium text-amber-600'>Live kitchen update</p>
                ) : null}
              </div>
            </div>
            <Button asChild className='w-full' type='button'>
              <NavLink to={`/order/${order.id}`}>Track Order</NavLink>
            </Button>
          </CardContent>
        </Card>
      ))}
      {exitDialog}
    </div>
  )
}
