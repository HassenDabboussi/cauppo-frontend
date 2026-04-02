import { AlertCircle } from 'lucide-react'

import { Badge } from '@/components/ui/badge'

type OrdersStatusChartProps = {
  cancelled: number
  served: number
}

export function OrdersStatusChart({ cancelled, served }: OrdersStatusChartProps) {
  const total = served + cancelled

  if (total === 0) {
    return (
      <div
        aria-label='Orders by status chart unavailable'
        className='flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-200 bg-background px-4 text-center text-sm text-neutral-500'
        role='img'
      >
        <AlertCircle className='h-4 w-4' />
        No served or cancelled orders are available for this period
      </div>
    )
  }

  const servedPercentage = (served / total) * 100
  const cancelledPercentage = (cancelled / total) * 100

  return (
    <div
      aria-label='Orders by status chart'
      className='flex h-full flex-col justify-center gap-4'
      role='img'
    >
      <div className='h-4 overflow-hidden rounded-full bg-neutral-200'>
        <div className='flex h-full w-full'>
          <div className='h-full bg-primary' style={{ width: `${servedPercentage}%` }} />
          <div className='h-full bg-red-500' style={{ width: `${cancelledPercentage}%` }} />
        </div>
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='rounded-lg border border-neutral-200 bg-background p-3'>
          <div className='mb-2 flex items-center justify-between gap-2'>
            <Badge className='bg-primary/10 text-primary'>Served</Badge>
            <span className='text-sm font-semibold text-neutral-dark'>{served}</span>
          </div>
          <p className='text-xs text-neutral-500'>
            {servedPercentage.toFixed(1)}% of tracked orders
          </p>
        </div>
        <div className='rounded-lg border border-neutral-200 bg-background p-3'>
          <div className='mb-2 flex items-center justify-between gap-2'>
            <Badge className='bg-red-100 text-red-700'>Cancelled</Badge>
            <span className='text-sm font-semibold text-neutral-dark'>{cancelled}</span>
          </div>
          <p className='text-xs text-neutral-500'>
            {cancelledPercentage.toFixed(1)}% of tracked orders
          </p>
        </div>
      </div>
    </div>
  )
}
