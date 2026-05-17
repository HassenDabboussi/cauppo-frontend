import { CheckCircle2, CreditCard, RefreshCcw, StickyNote, X } from 'lucide-react'
import { useEffect, useState } from 'react'

import type {
  CashierQueueOrder,
  CashierTableOrderParticipantSection,
  CashierTicketItem,
  CashierTicketResponse,
} from '../../../contracts/rest/cashier.contract'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useGetCashierOrderTicketQuery,
  usePayCashierOrderMutation,
} from '@/services/api/cashier-api'
import { useAppSelector } from '@/store/store'

type CashierTicketModalProps = {
  open: boolean
  order: CashierQueueOrder | null
  onOpenChange: (open: boolean) => void
}

type SettlementNotice = {
  tone: 'warning' | 'destructive'
  title: string
  description: string
}

const cashierTicketSkeletonRows = ['summary', 'items', 'totals'] as const

const formatCurrency = (amount: number | null) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount ?? 0)

const resolveTableLabel = (order: CashierQueueOrder) =>
  order.tableNumber && order.tableNumber.trim().length > 0
    ? order.tableNumber.trim()
    : `Table ${order.tableId.slice(0, 6)}`

const formatExtraSummary = (item: CashierTicketItem) =>
  item.extras
    .map((extra) => {
      const quantityPrefix = extra.quantity && extra.quantity > 1 ? `${extra.quantity}x ` : ''
      const priceSuffix = extra.price != null ? ` · ${formatCurrency(extra.price)}` : ''
      return `${quantityPrefix}${extra.name}${priceSuffix}`
    })
    .join(', ')

function CashierTicketRow({ item }: { item: CashierTicketItem }) {
  const quantity = item.quantity ?? 0
  const unitPrice = item.unitPrice ?? 0
  const lineTotal = quantity * unitPrice

  return (
    <div className='space-y-2 py-3'>
      <div className='flex items-start justify-between gap-4'>
        <div className='min-w-0 space-y-1'>
          <p className='text-sm font-semibold text-neutral-dark'>
            {quantity}x {item.name}
          </p>
          <p className='text-xs text-neutral-500'>Unit price {formatCurrency(unitPrice)}</p>
        </div>
        <p className='shrink-0 text-sm font-semibold text-neutral-dark'>
          {formatCurrency(lineTotal)}
        </p>
      </div>

      {item.extras.length > 0 ? (
        <p className='text-xs text-neutral-500'>Extras: {formatExtraSummary(item)}</p>
      ) : null}

      {item.notes.trim().length > 0 ? (
        <p className='inline-flex items-start gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-xs text-amber-800'>
          <StickyNote className='mt-0.5 h-3.5 w-3.5 shrink-0' />
          <span>{item.notes}</span>
        </p>
      ) : null}
    </div>
  )
}

function CashierParticipantSections({
  sections,
}: {
  sections: ReadonlyArray<CashierTableOrderParticipantSection>
}) {
  if (sections.length === 0) {
    return null
  }

  return (
    <div className='space-y-3 rounded-3xl border border-border/70 bg-surface/70 px-4 py-3 font-sans'>
      <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
        Participant sections
      </p>
      <div className='space-y-2'>
        {sections.map((section) => (
          <div className='rounded-2xl bg-white px-3 py-2' key={section.participantId}>
            <div className='flex items-center justify-between gap-3'>
              <div>
                <p className='text-sm font-semibold text-neutral-dark'>{section.displayName}</p>
                <p className='text-[11px] uppercase tracking-[0.14em] text-neutral-400'>
                  {section.role.toLowerCase()}
                </p>
              </div>
              <p className='text-sm font-semibold text-neutral-dark'>
                {formatCurrency(section.subtotal)}
              </p>
            </div>
            {section.lines.length > 0 ? (
              <div className='mt-2 space-y-1 text-xs text-neutral-500'>
                {section.lines.map((line) => (
                  <p key={line.id}>
                    {line.quantity ?? 0}x {line.name}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

function CashierTicketSkeleton() {
  return (
    <div className='space-y-4'>
      <div className='space-y-2'>
        <Skeleton className='h-5 w-28' />
        <Skeleton className='h-4 w-36' />
      </div>
      <Separator />
      <div className='space-y-3'>
        {cashierTicketSkeletonRows.map((rowKey) => (
          <div className='space-y-2' key={rowKey}>
            <Skeleton className='h-4 w-full' />
            <Skeleton className='h-4 w-32' />
          </div>
        ))}
      </div>
      <Separator />
      <div className='space-y-2'>
        <Skeleton className='h-4 w-32' />
        <Skeleton className='h-4 w-28' />
        <Skeleton className='h-12 w-40' />
      </div>
    </div>
  )
}

const resolveTicketErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error !== 'object' || error === null) {
    return fallback
  }

  if ('message' in error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message
  }

  if ('status' in error) {
    return `${fallback} (${String(error.status)}).`
  }

  return fallback
}

const resolveSettlementNotice = (
  error: unknown,
  authoritativeTicket: CashierTicketResponse | null,
): SettlementNotice => {
  const fallbackTitle = 'Unable to settle this ticket'
  const fallbackDescription =
    'Payment could not be recorded right now. Review the ticket status and try again.'

  if (typeof error !== 'object' || error === null) {
    return {
      tone: 'destructive',
      title: fallbackTitle,
      description: fallbackDescription,
    }
  }

  const status = 'status' in error ? error.status : null
  const message =
    'message' in error && typeof error.message === 'string' && error.message.length > 0
      ? error.message
      : fallbackDescription

  if (status === 409 || authoritativeTicket?.status === 'PAID') {
    return {
      tone: 'warning',
      title: 'Ticket state changed',
      description:
        authoritativeTicket?.status === 'PAID'
          ? 'The backend reports this order is already PAID. The dashboard will refresh from the authoritative state.'
          : message,
    }
  }

  return {
    tone: 'destructive',
    title: fallbackTitle,
    description: message,
  }
}

export function CashierTicketModal({ open, order, onOpenChange }: CashierTicketModalProps) {
  const cashierActorId = useAppSelector(
    (state) => state.auth.binding?.subject ?? state.auth.user?.id ?? null,
  )
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [settlementNotice, setSettlementNotice] = useState<SettlementNotice | null>(null)
  const {
    data: ticket,
    isError,
    isLoading,
    error,
    refetch,
  } = useGetCashierOrderTicketQuery(order?.id ?? '', {
    skip: !open || !order,
  })
  const [payOrder, { isLoading: isPaying }] = usePayCashierOrderMutation()

  useEffect(() => {
    if (!open) {
      setIsConfirmOpen(false)
      setSettlementNotice(null)
      return
    }

    setIsConfirmOpen(false)
    setSettlementNotice(null)
  }, [open])

  const errorMessage = isError
    ? resolveTicketErrorMessage(error, 'Ticket details could not be loaded')
    : null
  const authoritativeStatus = ticket?.status ?? order?.status ?? null
  const isAlreadyPaid = authoritativeStatus === 'PAID'
  const canSettle = Boolean(
    order && ticket && cashierActorId && !isAlreadyPaid && !isLoading && !isPaying,
  )
  const tableTotal =
    ticket?.tableTotal ?? ticket?.total ?? order?.tableTotal ?? order?.totalPrice ?? null

  const handleSettlement = async () => {
    if (!order) {
      return
    }

    if (!cashierActorId) {
      setSettlementNotice({
        tone: 'destructive',
        title: 'Cashier session is unavailable',
        description:
          'Payment cannot be submitted until the active cashier session is restored. Sign in again if this persists.',
      })
      setIsConfirmOpen(false)
      return
    }

    setSettlementNotice(null)

    try {
      await payOrder({
        orderId: order.id,
        queueOrder: order,
        body: {
          paid_by: cashierActorId,
        },
      }).unwrap()

      setIsConfirmOpen(false)
      onOpenChange(false)
    } catch (settlementError) {
      const authoritativeTicket = await refetch()
        .unwrap()
        .then((response) => response)
        .catch(() => null)

      setSettlementNotice(resolveSettlementNotice(settlementError, authoritativeTicket))
      setIsConfirmOpen(false)
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='flex max-h-[85vh] max-w-full flex-col overflow-hidden rounded-none border-0 p-0 sm:max-w-100 sm:rounded-3xl sm:border sm:border-border'>
        {order ? (
          <>
            <DialogHeader className='border-b border-border/70 bg-background px-5 py-4 text-left'>
              <div className='flex items-start justify-between gap-4'>
                <div className='space-y-1'>
                  <DialogTitle className='text-xl tracking-tight text-neutral-dark'>
                    Order ticket
                  </DialogTitle>
                  <DialogDescription>
                    {resolveTableLabel(order)} · #{order.id}
                  </DialogDescription>
                </div>
                <DialogClose asChild>
                  <Button className='h-10 w-10 rounded-full p-0' type='button' variant='ghost'>
                    <X className='h-4 w-4' />
                    <span className='sr-only'>Close ticket</span>
                  </Button>
                </DialogClose>
              </div>
            </DialogHeader>

            <div className='min-h-0 flex-1 overflow-y-auto bg-white px-5 py-4'>
              <div className='mb-4 rounded-3xl border border-dashed border-border bg-surface/50 px-4 py-3'>
                <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
                  Cashier receipt view
                </p>
                <p className='mt-2 text-sm text-neutral-500'>
                  {order.serviceMode} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                </p>
              </div>

              {settlementNotice ? (
                <Alert
                  className={
                    settlementNotice.tone === 'warning'
                      ? 'mb-4 rounded-3xl border-amber-200 bg-amber-50/80 text-amber-950'
                      : 'mb-4 rounded-3xl border-destructive/30 bg-destructive/5'
                  }
                >
                  <AlertTitle>{settlementNotice.title}</AlertTitle>
                  <AlertDescription>{settlementNotice.description}</AlertDescription>
                </Alert>
              ) : null}

              {isAlreadyPaid ? (
                <Alert className='mb-4 rounded-3xl border-emerald-200 bg-emerald-50/80 text-emerald-950'>
                  <AlertTitle>Payment already recorded</AlertTitle>
                  <AlertDescription>
                    The authoritative ticket state is PAID. This receipt stays read-only while the
                    dashboard refreshes around it.
                  </AlertDescription>
                </Alert>
              ) : null}

              {isLoading ? (
                <CashierTicketSkeleton />
              ) : isError ? (
                <div className='space-y-4 rounded-3xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-neutral-600'>
                  <p>{errorMessage}</p>
                  <div className='flex flex-wrap gap-2'>
                    <Button
                      className='min-h-11 gap-2'
                      onClick={() => void refetch()}
                      type='button'
                      variant='outline'
                    >
                      <RefreshCcw className='h-4 w-4' />
                      Retry ticket
                    </Button>
                    <DialogClose asChild>
                      <Button className='min-h-11' type='button' variant='ghost'>
                        Close
                      </Button>
                    </DialogClose>
                  </div>
                </div>
              ) : !ticket ? (
                <div className='space-y-4 rounded-3xl border border-border/70 bg-surface/60 p-4 text-sm text-neutral-600'>
                  <p>Order details are unavailable for this ticket.</p>
                  <DialogClose asChild>
                    <Button className='min-h-11' type='button' variant='outline'>
                      Close
                    </Button>
                  </DialogClose>
                </div>
              ) : (
                <div className='space-y-4 font-mono'>
                  <div className='space-y-1 text-xs uppercase tracking-[0.18em] text-neutral-500'>
                    <p>Itemized breakdown</p>
                  </div>
                  <div className='divide-y divide-border/70'>
                    {ticket.items.map((item) => (
                      <CashierTicketRow
                        item={item}
                        key={`${ticket.id}-${item.menuItemId}-${item.name}`}
                      />
                    ))}
                  </div>

                  <CashierParticipantSections sections={ticket.participantSections ?? []} />

                  <Separator />

                  <div className='space-y-3 text-sm text-neutral-dark'>
                    <div className='flex items-center justify-between'>
                      <span>Subtotal</span>
                      <span>{formatCurrency(ticket.subtotal)}</span>
                    </div>
                    <div className='flex items-center justify-between'>
                      <span>Discount</span>
                      <span>{formatCurrency(ticket.discount)}</span>
                    </div>
                    <div className='rounded-3xl bg-neutral-dark px-4 py-4 text-white'>
                      <p className='text-[11px] uppercase tracking-[0.18em] text-white/70'>
                        Table total
                      </p>
                      <p className='mt-2 text-5xl font-extrabold tracking-tight'>
                        {formatCurrency(tableTotal)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className='border-t border-border/70 bg-background px-5 py-4'>
              <div className='flex flex-col gap-3 sm:flex-row'>
                <DialogClose asChild>
                  <Button className='min-h-12 gap-2 sm:flex-1' type='button' variant='outline'>
                    Close ticket
                  </Button>
                </DialogClose>
                <Button
                  className='min-h-12 gap-2 bg-[linear-gradient(135deg,#D6B15A,#8A6A20)] text-white hover:opacity-95 sm:flex-1'
                  disabled={!canSettle}
                  onClick={() => setIsConfirmOpen(true)}
                  type='button'
                >
                  {isAlreadyPaid ? (
                    <CheckCircle2 className='h-4 w-4' />
                  ) : (
                    <CreditCard className='h-4 w-4' />
                  )}
                  {isPaying ? 'Recording payment...' : isAlreadyPaid ? 'Already paid' : 'Mark paid'}
                </Button>
              </div>
            </div>
          </>
        ) : null}
      </DialogContent>

      <AlertDialog onOpenChange={setIsConfirmOpen} open={isConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm payment collection</AlertDialogTitle>
            <AlertDialogDescription>
              This will settle #{order?.id} for{' '}
              {order ? resolveTableLabel(order) : 'the selected table'} and send the canonical
              `paid_by` cashier actor to order-service.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className='rounded-3xl border border-border/70 bg-surface/70 px-4 py-3 text-sm text-neutral-600'>
            <p className='font-semibold text-neutral-dark'>
              {ticket ? formatCurrency(ticket.total) : formatCurrency(order?.totalPrice ?? 0)}
            </p>
            <p className='mt-1'>
              The order will move from Awaiting Payment to Paid Today immediately after
              confirmation.
            </p>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPaying}>Keep ticket open</AlertDialogCancel>
            <AlertDialogAction
              className='min-h-12 bg-[linear-gradient(135deg,#D6B15A,#8A6A20)] text-white hover:opacity-95'
              disabled={!canSettle}
              onClick={(event) => {
                event.preventDefault()
                void handleSettlement()
              }}
            >
              {isPaying ? 'Recording payment...' : 'Confirm mark paid'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  )
}
