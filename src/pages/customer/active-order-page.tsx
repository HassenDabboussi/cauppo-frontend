import {
  CircleX,
  Clock3,
  CookingPot,
  MessageCircleMore,
  ReceiptText,
  Utensils,
  BellRing,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { NavLink, useNavigate, useParams } from 'react-router-dom'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  CUSTOMER_ORDER_CANCELLATION_GUARDRAILS,
  type CustomerOrderDetail,
} from '@/contracts/rest/customer-orders.contract'
import {
  isCustomerOrderFeedbackEligible,
  useCancelCustomerOrderMutation,
  useGetCustomerOrderDetailQuery,
} from '@/services/api/customer-api'

function formatPrice(value: number) {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

function formatRelativeTime(timestamp: string) {
  const elapsedMs = Date.now() - new Date(timestamp).getTime()

  if (Number.isNaN(elapsedMs) || elapsedMs < 60_000) {
    return 'Started just now'
  }

  const elapsedMinutes = Math.max(1, Math.floor(elapsedMs / 60_000))

  if (elapsedMinutes < 60) {
    return `Started ${elapsedMinutes} minute${elapsedMinutes === 1 ? '' : 's'} ago`
  }

  const elapsedHours = Math.floor(elapsedMinutes / 60)

  return `Started ${elapsedHours} hour${elapsedHours === 1 ? '' : 's'} ago`
}

const timelineStepsByServiceMode = {
  SELF_SERVICE: ['PENDING', 'ACCEPTED', 'PREPARING', 'READY'],
  WAITER: ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED'],
} as const

const statusDescriptions = {
  ACCEPTED: {
    SELF_SERVICE: 'The kitchen has accepted your order and will notify you when pickup is ready.',
    WAITER: 'The kitchen has accepted your order and service is underway.',
  },
  CANCELLED: {
    SELF_SERVICE: 'This order was cancelled before preparation could continue.',
    WAITER: 'This order was cancelled before the restaurant prepared it.',
  },
  PAID: {
    SELF_SERVICE: 'Payment is complete. Thanks for stopping by.',
    WAITER: 'Payment is complete. Thanks for dining with us.',
  },
  PENDING: {
    SELF_SERVICE: 'Your order is queued for the kitchen to confirm.',
    WAITER: 'Your order is queued for the kitchen to confirm.',
  },
  PREPARING: {
    SELF_SERVICE: 'The kitchen is preparing your order now.',
    WAITER: 'The kitchen is preparing your food now.',
  },
  READY: {
    SELF_SERVICE: 'Your order is ready. Head to the counter for pickup and payment.',
    WAITER: 'Your order is ready and waiting for service to the table.',
  },
  SERVED: {
    SELF_SERVICE: 'Your order has been completed.',
    WAITER: 'Your order has been served to the table.',
  },
} as const

function getStatusDescription(order: CustomerOrderDetail) {
  return statusDescriptions[order.status][order.serviceMode]
}

function getStatusIcon(status: CustomerOrderDetail['status']) {
  switch (status) {
    case 'PENDING':
      return Clock3
    case 'ACCEPTED':
      return ReceiptText
    case 'PREPARING':
      return CookingPot
    case 'READY':
      return BellRing
    default:
      return Utensils
  }
}

function getStatusTone(status: CustomerOrderDetail['status']) {
  switch (status) {
    case 'PENDING':
      return 'bg-primary/10 text-primary'
    case 'ACCEPTED':
      return 'bg-sky-100 text-sky-700'
    case 'PREPARING':
      return 'bg-amber-100 text-amber-700'
    case 'READY':
      return 'bg-emerald-100 text-emerald-700'
    case 'SERVED':
      return 'bg-emerald-100 text-emerald-700'
    case 'PAID':
      return 'bg-neutral-100 text-neutral-600'
    case 'CANCELLED':
      return 'bg-red-100 text-red-700'
  }
}

export function CustomerActiveOrderPage() {
  const navigate = useNavigate()
  const { orderId } = useParams<{ orderId: string }>()
  const [cancelMessage, setCancelMessage] = useState<string | null>(null)
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)
  const { data, isLoading, isError, error } = useGetCustomerOrderDetailQuery(orderId ?? '', {
    pollingInterval: 3_000,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
    skip: !orderId,
  })
  const [cancelCustomerOrder, cancelCustomerOrderState] = useCancelCustomerOrderMutation()

  const currentStatus = data?.status ?? null
  const canCancel =
    currentStatus !== null &&
    CUSTOMER_ORDER_CANCELLATION_GUARDRAILS.allowedStatuses.includes(
      currentStatus as (typeof CUSTOMER_ORDER_CANCELLATION_GUARDRAILS.allowedStatuses)[number],
    )

  const timeline = useMemo(() => data?.timeline ?? [], [data?.timeline])
  const timelineSteps = useMemo(
    () => timelineStepsByServiceMode[data?.serviceMode ?? 'WAITER'],
    [data?.serviceMode],
  )
  const StatusIcon = getStatusIcon(data?.status ?? 'PENDING')

  if (!orderId) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>Missing order id.</AlertDescription>
      </Alert>
    )
  }

  if (isLoading) {
    return <div className='px-4 py-6 text-sm text-neutral-500'>Loading active order...</div>
  }

  if (isError || !data) {
    return (
      <div className='px-4 py-6'>
        <Alert variant='destructive'>
          <AlertDescription>
            {typeof error === 'object' && error && 'message' in error
              ? String(error.message)
              : 'Active order could not be loaded.'}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className='mx-auto min-h-screen w-full max-w-3xl bg-background px-4 py-6'>
      <div className='space-y-4'>
        <Card className='border-0 bg-gradient-to-br from-primary/10 to-primary/5 shadow-sm'>
          <CardContent className='space-y-4 p-5'>
            <div className='flex items-center justify-between gap-3'>
              <div className='flex items-center gap-3'>
                <div className='flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary'>
                  <StatusIcon aria-hidden='true' className='size-5' />
                </div>
                <div>
                  <p className='text-sm text-neutral-500'>
                    Order #{data.id.slice(-6).toUpperCase()}
                  </p>
                  <h1 className='text-xl font-semibold text-neutral-dark'>{data.restaurantName}</h1>
                </div>
              </div>
              <Badge className={`border-0 ${getStatusTone(data.status)}`}>{data.status}</Badge>
            </div>
            <div className='grid gap-2 text-sm text-neutral-600 sm:grid-cols-3'>
              <div>
                <p className='text-xs uppercase tracking-[0.16em] text-neutral-400'>Table</p>
                <p className='mt-1 font-medium text-neutral-dark'>{data.tableNumber}</p>
              </div>
              <div>
                <p className='text-xs uppercase tracking-[0.16em] text-neutral-400'>Service</p>
                <p className='mt-1 font-medium text-neutral-dark'>
                  {data.serviceMode === 'SELF_SERVICE' ? 'Self-service pickup' : 'Waiter service'}
                </p>
              </div>
              <div>
                <p className='text-xs uppercase tracking-[0.16em] text-neutral-400'>Diners</p>
                <p className='mt-1 font-medium text-neutral-dark'>
                  {data.participantSections.length} participant
                  {data.participantSections.length === 1 ? '' : 's'}
                </p>
              </div>
              <div>
                <p className='text-xs uppercase tracking-[0.16em] text-neutral-400'>Total</p>
                <p className='mt-1 font-medium text-primary'>{formatPrice(data.totalPrice)}</p>
              </div>
            </div>
            <div className='space-y-1 rounded-2xl bg-white/80 p-3 text-sm text-neutral-600'>
              <p className='font-medium text-neutral-dark'>{getStatusDescription(data)}</p>
              <p className='text-xs text-neutral-500'>{formatRelativeTime(data.createdAt)}</p>
            </div>
          </CardContent>
        </Card>

        {data.serviceMode === 'SELF_SERVICE' ? (
          <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
            <AlertTitle>Self-service pickup</AlertTitle>
            <AlertDescription>
              We will keep this page updated. Once the order is ready, head to the counter and show
              your order number.
            </AlertDescription>
          </Alert>
        ) : null}

        {cancelMessage ? (
          <Alert>
            <AlertTitle>Order cancelled</AlertTitle>
            <AlertDescription>{cancelMessage}</AlertDescription>
          </Alert>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Status timeline</CardTitle>
          </CardHeader>
          <CardContent className='space-y-3'>
            {timelineSteps.map((step, stepIndex) => {
              const timelineEntry = timeline.find((item) => item.status === step)
              const isComplete = timelineEntry !== undefined
              const isCurrent = data.status === step

              return (
                <div
                  className='flex items-start justify-between gap-3 rounded-2xl border border-neutral-100 px-3 py-3 text-sm'
                  key={step}
                >
                  <div className='flex items-start gap-3'>
                    <span
                      className={`mt-0.5 flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isCurrent
                          ? 'bg-primary text-white'
                          : isComplete
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-neutral-100 text-neutral-400'
                      }`}
                    >
                      {isComplete ? '✓' : stepIndex + 1}
                    </span>
                    <div>
                      <p
                        className={`font-medium ${isCurrent ? 'text-primary' : 'text-neutral-dark'}`}
                      >
                        {step}
                      </p>
                      <p className='text-xs text-neutral-500'>
                        {timelineEntry
                          ? new Date(timelineEntry.timestamp).toLocaleString()
                          : 'Waiting for live update'}
                      </p>
                    </div>
                  </div>
                  {isCurrent ? (
                    <Badge className='border-0 bg-primary/10 text-primary'>Current</Badge>
                  ) : null}
                </div>
              )
            })}
            {data.status === 'PAID' || data.status === 'CANCELLED' ? (
              <div className='rounded-2xl border border-neutral-100 px-3 py-3 text-sm text-neutral-600'>
                Final status: <span className='font-medium text-neutral-dark'>{data.status}</span>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent className='space-y-3'>
            {data.participantSections?.map((section) => (
              <section
                className='space-y-2 rounded-2xl border border-neutral-200 p-3'
                key={section.participantId}
              >
                <div className='flex items-center justify-between gap-3'>
                  <div>
                    <p className='font-medium text-neutral-dark'>{section.displayName}</p>
                    <p className='text-xs text-neutral-500'>{section.role}</p>
                  </div>
                  <p className='text-sm font-semibold text-primary'>
                    {formatPrice(section.subtotal)}
                  </p>
                </div>
                {section.lines?.map((item) => (
                  <div className='rounded-xl bg-neutral-50 px-3 py-2' key={item.id}>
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

        {canCancel && !isCancelDialogOpen ? (
          <Card>
            <CardContent className='space-y-3 p-4'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>Need to change plans?</p>
                <p className='mt-1 text-xs text-neutral-500'>
                  Customer cancellation is only allowed while the order remains PENDING.
                </p>
              </div>
              <Button
                className='w-full text-red-600 hover:bg-red-50 hover:text-red-700'
                onClick={() => setIsCancelDialogOpen(true)}
                type='button'
                variant='outline'
              >
                <CircleX aria-hidden='true' className='size-4' />
                Cancel Order
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {!canCancel && ['ACCEPTED', 'PREPARING'].includes(data.status) ? (
          <Card>
            <CardContent className='space-y-3 p-4'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>Need help with this order?</p>
                <p className='mt-1 text-xs text-neutral-500'>
                  Once preparation starts, cancellation is locked. Contact the restaurant team if
                  something looks wrong.
                </p>
              </div>
              <Button className='w-full' type='button' variant='outline'>
                <MessageCircleMore aria-hidden='true' className='size-4' />
                Contact restaurant
              </Button>
            </CardContent>
          </Card>
        ) : null}

        <div className='space-y-2'>
          <Button asChild className='w-full' type='button' variant='outline'>
            <NavLink to='/profile/active-orders'>Back to Customer Hub</NavLink>
          </Button>
          {isCustomerOrderFeedbackEligible(data) && !data.feedbackSubmitted ? (
            <Button asChild type='button'>
              <NavLink to={`/order/${data.id}/feedback`}>Rate your experience</NavLink>
            </Button>
          ) : null}
        </div>
      </div>

      <AlertDialog onOpenChange={setIsCancelDialogOpen} open={isCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
            <AlertDialogDescription>
              This order totals {formatPrice(data.totalPrice)} and can only be cancelled while it
              stays in PENDING status.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep order</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  await cancelCustomerOrder(data.id).unwrap()
                  setCancelMessage(
                    'Your order was cancelled. You can return to the table and start again.',
                  )
                  setIsCancelDialogOpen(false)
                  void navigate(`/table/${data.tableId}/menu`)
                } catch (cancelError) {
                  setCancelMessage(
                    typeof cancelError === 'object' && cancelError && 'message' in cancelError
                      ? String(cancelError.message)
                      : 'The order could not be cancelled.',
                  )
                  setIsCancelDialogOpen(false)
                }
              }}
            >
              {cancelCustomerOrderState.isLoading ? 'Cancelling...' : 'Cancel order'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
