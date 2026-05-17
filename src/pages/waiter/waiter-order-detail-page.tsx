import { ArrowLeft, CheckCircle2, Clock, Loader2, ShoppingBag, Utensils } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useGetWaiterOrderDetailQuery, useServeOrderMutation } from '@/services/api/waiter-api'
import { formatCurrency } from '@/lib/order-grouping-display'

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  PENDING: { label: 'Pending', color: 'bg-amber-500', icon: Clock },
  ACCEPTED: { label: 'Accepted', color: 'bg-cyan-500', icon: CheckCircle2 },
  PREPARING: { label: 'Preparing', color: 'bg-blue-500', icon: Utensils },
  READY: { label: 'Ready', color: 'bg-emerald-500', icon: ShoppingBag },
  SERVED: { label: 'Served', color: 'bg-green-600', icon: CheckCircle2 },
  PAID: { label: 'Paid', color: 'bg-emerald-700', icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelled', color: 'bg-red-400', icon: Clock },
}

const PRIMARY_TIMELINE_STATUS_ORDER = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
] as const

function getTimelineStatuses(order: {
  acceptedAt?: string | null
  preparingStartedAt?: string | null
  readyAt?: string | null
  servedAt?: string | null
  status: string
  paidAt?: string | null
  cancelledAt?: string | null
}) {
  const statuses: string[] = ['PENDING']

  if (
    order.acceptedAt ||
    ['ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'PAID'].includes(order.status)
  ) {
    statuses.push('ACCEPTED')
  }

  if (order.preparingStartedAt || ['PREPARING', 'READY', 'SERVED', 'PAID'].includes(order.status)) {
    statuses.push('PREPARING')
  }

  if (order.readyAt || ['READY', 'SERVED', 'PAID'].includes(order.status)) {
    statuses.push('READY')
  }

  if (order.servedAt || ['SERVED', 'PAID'].includes(order.status)) {
    statuses.push('SERVED')
  }

  if (order.paidAt || order.status === 'PAID') {
    statuses.push('PAID')
  }

  if (order.cancelledAt || order.status === 'CANCELLED') {
    statuses.push('CANCELLED')
  }

  return statuses
}

export function WaiterOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const [serveError, setServeError] = useState<string | null>(null)

  const {
    data: order,
    isLoading,
    isError,
    refetch,
  } = useGetWaiterOrderDetailQuery(orderId ?? '', { skip: !orderId })

  const [serveOrder, { isLoading: isServing }] = useServeOrderMutation()

  const handleServe = async () => {
    if (!orderId) return
    setServeError(null)
    try {
      await serveOrder(orderId).unwrap()
    } catch (err) {
      setServeError(
        (err as { data?: { error?: { message?: string } } })?.data?.error?.message ??
          'Failed to serve order.',
      )
    }
  }

  if (isLoading) {
    return (
      <div className='mx-auto max-w-md space-y-4 py-4'>
        <Skeleton className='h-8 w-1/3' />
        <Skeleton className='h-32 rounded-2xl' />
        <Skeleton className='h-48 rounded-2xl' />
      </div>
    )
  }

  if (isError || !order) {
    return (
      <div className='mx-auto max-w-md py-12 text-center'>
        <Alert variant='destructive'>
          <AlertDescription>
            Failed to load order details.{' '}
            <button className='underline' onClick={() => void refetch()} type='button'>
              Retry
            </button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const config = STATUS_CONFIG[order.status] ?? {
    label: order.status,
    color: 'bg-neutral-500',
    icon: Clock,
  }

  const timelineSteps = getTimelineStatuses(order).map((step) => {
    const timestamp =
      step === 'PENDING'
        ? order.createdAt
        : step === 'ACCEPTED'
          ? order.acceptedAt
          : step === 'PREPARING'
            ? order.preparingStartedAt
            : step === 'READY'
              ? order.readyAt
              : step === 'SERVED'
                ? order.servedAt
                : step === 'PAID'
                  ? order.paidAt
                  : step === 'CANCELLED'
                    ? order.cancelledAt
                    : null

    const isCompleted = timestamp != null && timestamp !== ''
    const isCurrent = order.status === step

    return { step, label: STATUS_CONFIG[step]?.label ?? step, timestamp, isCompleted, isCurrent }
  })

  return (
    <div className='mx-auto max-w-md space-y-4'>
      <div className='flex items-center gap-2'>
        <Button asChild size='sm' variant='ghost'>
          <Link to='/waiter/orders'>
            <ArrowLeft className='mr-1 h-4 w-4' />
            Back
          </Link>
        </Button>
      </div>

      <Card className='border border-neutral-200'>
        <CardContent className='space-y-4 p-4'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <h1 className='text-lg font-semibold text-neutral-dark'>
                Order #{order.id.slice(0, 8)}
              </h1>
              <p className='text-xs text-neutral-500'>
                Table {order.tableNumber || order.tableId.slice(0, 8)}
              </p>
            </div>
            <Badge
              className={`${config.color.replace('bg-', 'bg-').replace('500', '100')} ${config.color.replace('bg-', 'text-').replace('500', '700')}`}
            >
              <config.icon className='mr-1 h-3 w-3' />
              {config.label}
            </Badge>
          </div>

          <div className='grid grid-cols-2 gap-3 text-sm'>
            <div>
              <span className='text-xs text-neutral-400'>Total</span>
              <p className='font-semibold text-neutral-dark'>
                {formatCurrency(order.tableTotal ?? order.totalPrice)}
              </p>
            </div>
            <div>
              <span className='text-xs text-neutral-400'>Created</span>
              <p className='font-medium text-neutral-dark'>
                {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
            {order.acceptedAt && (
              <div>
                <span className='text-xs text-neutral-400'>Accepted</span>
                <p className='font-medium text-neutral-dark'>
                  {new Date(order.acceptedAt).toLocaleString()}
                </p>
              </div>
            )}
            {order.preparingStartedAt && (
              <div>
                <span className='text-xs text-neutral-400'>Preparing</span>
                <p className='font-medium text-neutral-dark'>
                  {new Date(order.preparingStartedAt).toLocaleString()}
                </p>
              </div>
            )}
            {order.readyAt && (
              <div>
                <span className='text-xs text-neutral-400'>Ready</span>
                <p className='font-medium text-neutral-dark'>
                  {new Date(order.readyAt).toLocaleString()}
                </p>
              </div>
            )}
            {order.servedAt && (
              <div>
                <span className='text-xs text-neutral-400'>Served</span>
                <p className='font-medium text-neutral-dark'>
                  {new Date(order.servedAt).toLocaleString()}
                </p>
              </div>
            )}
            {order.cancelledAt && (
              <div>
                <span className='text-xs text-neutral-400'>Cancelled</span>
                <p className='font-medium text-neutral-dark'>
                  {new Date(order.cancelledAt).toLocaleString()}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className='border border-neutral-200'>
        <CardContent className='space-y-3 p-4'>
          <h2 className='text-sm font-semibold text-neutral-dark'>Status Timeline</h2>
          <div className='space-y-3'>
            {timelineSteps.map((step, index) => (
              <div className='flex items-center gap-3' key={step.step}>
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    step.isCompleted ? 'bg-primary text-white' : 'bg-neutral-100 text-neutral-400'
                  } ${step.isCurrent ? 'ring-2 ring-primary/30' : ''}`}
                >
                  {step.isCompleted && !step.isCurrent ? (
                    <CheckCircle2 className='h-4 w-4' />
                  ) : (
                    index + 1
                  )}
                </div>
                <div className='flex-1'>
                  <p
                    className={`text-sm font-medium ${
                      step.isCompleted ? 'text-neutral-dark' : 'text-neutral-400'
                    }`}
                  >
                    {step.label}
                  </p>
                  {step.timestamp && (
                    <p className='text-xs text-neutral-400'>
                      {new Date(step.timestamp).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className='border border-neutral-200'>
        <CardContent className='space-y-3 p-4'>
          <h2 className='text-sm font-semibold text-neutral-dark'>Items</h2>
          <div className='space-y-2'>
            {order.items.map((item) => (
              <div
                className='flex items-start justify-between gap-3 rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2'
                key={item.id}
              >
                <div>
                  <p className='text-sm font-medium text-neutral-dark'>
                    {item.quantity}x {item.name}
                  </p>
                  {item.notes && <p className='text-xs text-neutral-400'>Note: {item.notes}</p>}
                  {item.extras.length > 0 && (
                    <p className='text-xs text-neutral-400'>
                      Extras: {item.extras.map((e) => e.name).join(', ')}
                    </p>
                  )}
                </div>
                <span className='text-sm font-semibold text-primary'>
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>
          <div className='flex items-center justify-between border-t border-neutral-100 pt-2'>
            <span className='text-sm font-medium text-neutral-dark'>Total</span>
            <span className='text-base font-bold text-primary'>
              {formatCurrency(order.totalPrice)}
            </span>
          </div>
        </CardContent>
      </Card>

      {order.participantSections && order.participantSections.length > 0 && (
        <Card className='border border-neutral-200'>
          <CardContent className='space-y-3 p-4'>
            <h2 className='text-sm font-semibold text-neutral-dark'>Participant Sections</h2>
            <div className='space-y-2'>
              {order.participantSections.map((section) => (
                <div
                  className='rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2'
                  key={section.participantId || section.displayName}
                >
                  <div className='flex items-center justify-between gap-3'>
                    <div className='flex min-w-0 items-center gap-2'>
                      <p className='truncate text-sm font-semibold text-neutral-dark'>
                        {section.displayName}
                      </p>
                      <Badge className='shrink-0' variant='outline'>
                        {section.role}
                      </Badge>
                    </div>
                    <span className='text-sm font-semibold text-neutral-dark'>
                      {formatCurrency(section.subtotal)}
                    </span>
                  </div>
                  <div className='mt-1 space-y-1'>
                    {section.lines.map((line) => (
                      <p className='text-xs text-neutral-500' key={line.id}>
                        {line.quantity}x {line.menuItemName}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {serveError && (
        <Alert variant='destructive'>
          <AlertDescription>{serveError}</AlertDescription>
        </Alert>
      )}

      {order.status === 'READY' && (
        <Button
          className='w-full gap-2 bg-emerald-500 hover:bg-emerald-600'
          disabled={isServing}
          onClick={() => void handleServe()}
        >
          {isServing ? (
            <Loader2 className='h-4 w-4 animate-spin' />
          ) : (
            <ShoppingBag className='h-4 w-4' />
          )}
          {isServing ? 'Serving...' : 'Serve Order'}
        </Button>
      )}
    </div>
  )
}
