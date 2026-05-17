import { MessageCircleWarning, Star } from 'lucide-react'
import { NavLink, useParams } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { CustomerOrderDetail } from '@/contracts/rest/customer-orders.contract'
import {
  isCustomerOrderFeedbackEligible,
  useGetCustomerOrderDetailQuery,
} from '@/services/api/customer-api'

const timelineDescriptions = {
  ACCEPTED: 'Kitchen confirmed the order.',
  CANCELLED: 'The order was cancelled before completion.',
  PAID: 'Payment was completed at the end of the visit.',
  PENDING: 'You submitted the order.',
  PREPARING: 'The kitchen started preparing the items.',
  READY: 'The order was ready for pickup or table delivery.',
  SERVED: 'The order reached you successfully.',
} as const

function formatPrice(value: number) {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

function getItemSubtotal(order: CustomerOrderDetail) {
  return (
    order.participantSections?.reduce(
      (sum, section) =>
        sum +
        (section.lines ?? []).reduce(
          (lineSum, line) => lineSum + line.itemPrice * line.quantity,
          0,
        ),
      0,
    ) ?? 0
  )
}

function getExtrasSubtotal(order: CustomerOrderDetail) {
  return (
    order.participantSections?.reduce(
      (sum, section) =>
        sum + (section.lines ?? []).reduce((lineSum, line) => lineSum + line.extrasPrice, 0),
      0,
    ) ?? 0
  )
}

export function CustomerProfileOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const { data, isLoading, isError, error } = useGetCustomerOrderDetailQuery(orderId ?? '', {
    skip: !orderId,
  })

  if (!orderId) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>Missing order id.</AlertDescription>
      </Alert>
    )
  }

  if (isLoading) {
    return <div className='text-sm text-neutral-500'>Loading order details...</div>
  }

  if (isError || !data) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {typeof error === 'object' && error && 'message' in error
            ? String(error.message)
            : 'Order detail could not be loaded.'}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className='space-y-4'>
      <Card>
        <CardHeader>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <CardTitle>{data.restaurantName}</CardTitle>
              <p className='mt-2 text-sm text-neutral-500'>
                {new Date(data.createdAt).toLocaleString()}
              </p>
            </div>
            <Badge
              className={`border-0 ${
                data.status === 'CANCELLED'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {data.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className='space-y-2 text-sm text-neutral-600'>
          <p>Order #{data.id.slice(-6).toUpperCase()}</p>
          <p>{data.tableNumber}</p>
          <p>{data.serviceMode === 'SELF_SERVICE' ? 'Self-service pickup' : 'Waiter service'}</p>
          <p>Total: {formatPrice(data.totalPrice)}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Status journey</CardTitle>
        </CardHeader>
        <CardContent className='space-y-2'>
          {data.timeline.map((step, index) => (
            <div
              className='flex gap-4 rounded-2xl border border-neutral-100 p-3 text-sm'
              key={`${step.status}-${step.timestamp}`}
            >
              <div className='w-20 shrink-0 text-xs text-neutral-500'>
                {new Date(step.timestamp).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </div>
              <div className='space-y-1'>
                <span className='font-medium text-neutral-dark'>{step.status}</span>
                <p className='text-xs text-neutral-500'>{timelineDescriptions[step.status]}</p>
                {index > 0 ? (
                  <p className='text-[11px] text-neutral-400'>
                    +
                    {Math.max(
                      1,
                      Math.round(
                        (new Date(step.timestamp).getTime() -
                          new Date(
                            data.timeline[index - 1]?.timestamp ?? step.timestamp,
                          ).getTime()) /
                          60_000,
                      ),
                    )}{' '}
                    min since previous update
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Order items</CardTitle>
        </CardHeader>
        <CardContent className='space-y-3'>
          {data.participantSections?.map((section) => (
            <section
              className='space-y-2 rounded-lg border border-neutral-200 p-3'
              key={section.participantId}
            >
              <div className='flex items-center justify-between gap-3'>
                <div>
                  <p className='font-medium text-neutral-dark'>{section.displayName}</p>
                  <p className='text-xs text-neutral-500'>{section.role}</p>
                </div>
                <p className='text-sm text-neutral-600'>{formatPrice(section.subtotal)}</p>
              </div>
              {section.lines?.map((item) => (
                <div className='rounded-lg bg-neutral-50 px-3 py-2' key={item.id}>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='text-sm font-medium text-neutral-dark'>
                      {item.quantity}x {item.menuItemName}
                    </p>
                    <p className='text-sm text-neutral-600'>{formatPrice(item.lineTotal)}</p>
                  </div>
                  {item.notes ? (
                    <p className='mt-1 text-xs text-neutral-500'>Note: {item.notes}</p>
                  ) : null}
                  {item.selectedExtras?.length > 0 ? (
                    <p className='mt-1 text-xs text-neutral-500'>
                      Extras: {item.selectedExtras.map((extra) => extra.name).join(', ')}
                    </p>
                  ) : null}
                </div>
              ))}
            </section>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment summary</CardTitle>
        </CardHeader>
        <CardContent className='space-y-2 text-sm text-neutral-600'>
          <div className='flex items-center justify-between gap-3'>
            <span>Items</span>
            <span>{formatPrice(getItemSubtotal(data))}</span>
          </div>
          <div className='flex items-center justify-between gap-3'>
            <span>Extras</span>
            <span>{formatPrice(getExtrasSubtotal(data))}</span>
          </div>
          <div className='flex items-center justify-between gap-3 border-t border-neutral-100 pt-2 font-semibold text-neutral-dark'>
            <span>Total</span>
            <span>{formatPrice(data.totalPrice)}</span>
          </div>
        </CardContent>
      </Card>

      <div className='space-y-2'>
        {isCustomerOrderFeedbackEligible(data) && !data.feedbackSubmitted ? (
          <Button asChild className='w-full' type='button'>
            <NavLink to={`/order/${data.id}/feedback`}>
              <Star aria-hidden='true' className='size-4' />
              Rate this order
            </NavLink>
          </Button>
        ) : null}
        <Button className='w-full' type='button' variant='ghost'>
          <MessageCircleWarning aria-hidden='true' className='size-4' />
          Report an issue with this order
        </Button>
      </div>
    </div>
  )
}
