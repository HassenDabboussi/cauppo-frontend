import { CheckCircle2, ReceiptText } from 'lucide-react'

import type { CashierQueueOrder } from '../../../contracts/rest/cashier.contract'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

type CashierPaidCardProps = {
  order: CashierQueueOrder
  onOpenTicket: (order: CashierQueueOrder) => void
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

const formatPaidTime = (paidAt: string | null) => {
  if (!paidAt) {
    return 'Time unavailable'
  }

  const timestamp = Date.parse(paidAt)
  if (!Number.isFinite(timestamp)) {
    return 'Time unavailable'
  }

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

const resolveTableLabel = (order: CashierQueueOrder) =>
  order.tableNumber && order.tableNumber.trim().length > 0
    ? order.tableNumber.trim()
    : `Table ${order.tableId.slice(0, 6)}`

const formatItemCount = (itemCount: number) => `${itemCount} item${itemCount === 1 ? '' : 's'}`

export function CashierPaidCard({ order, onOpenTicket }: CashierPaidCardProps) {
  return (
    <Card className='overflow-hidden rounded-3xl border-border/70 bg-background/90 shadow-none'>
      <CardContent className='flex flex-col gap-4 border-l-4 border-l-emerald-500 p-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex min-w-0 items-center gap-3'>
          <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700'>
            <CheckCircle2 className='h-5 w-5' />
          </div>

          <div className='min-w-0 space-y-1'>
            <div className='flex flex-wrap items-center gap-2'>
              <p className='font-semibold tracking-tight text-neutral-dark'>{order.id}</p>
              <p className='rounded-full border border-border/70 px-2.5 py-1 text-xs font-medium text-neutral-600'>
                {resolveTableLabel(order)}
              </p>
            </div>
            <div className='flex flex-wrap items-center gap-2 text-sm text-neutral-500'>
              <span className='inline-flex items-center gap-1'>
                <ReceiptText className='h-3.5 w-3.5' />
                {formatItemCount(order.itemCount)}
              </span>
              <span>{order.serviceMode}</span>
            </div>
          </div>
        </div>

        <div className='flex shrink-0 flex-col gap-3 sm:items-end'>
          <div className='text-left sm:text-right'>
            <p className='text-2xl font-semibold tracking-tight text-neutral-dark'>
              {formatCurrency(order.totalPrice)}
            </p>
            <p className='text-sm text-neutral-500'>{formatPaidTime(order.paidAt)}</p>
          </div>
          <Button
            className='min-h-11 rounded-full px-4'
            onClick={() => onOpenTicket(order)}
            type='button'
            variant='outline'
          >
            Open ticket
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function CashierPaidCardSkeleton() {
  return (
    <Card className='overflow-hidden rounded-3xl border-border/70 bg-background/90 shadow-none'>
      <CardContent className='flex flex-col gap-4 border-l-4 border-l-neutral-200 p-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex min-w-0 items-center gap-3'>
          <Skeleton className='h-11 w-11 rounded-full' />
          <div className='space-y-2'>
            <Skeleton className='h-5 w-36' />
            <Skeleton className='h-4 w-28' />
          </div>
        </div>

        <div className='space-y-2 sm:items-end'>
          <Skeleton className='h-7 w-24' />
          <Skeleton className='h-4 w-16' />
        </div>
      </CardContent>
    </Card>
  )
}
