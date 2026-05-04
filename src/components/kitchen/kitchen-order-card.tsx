import { useState, useEffect } from 'react'
import { Flame } from 'lucide-react'

import type {
  KitchenOrderItem,
  KitchenQueueOrder,
  KitchenPreparingOrder,
  KitchenReadyOrder,
  KitchenCompletedOrder,
} from '../../../contracts/rest/kitchen.contract'
import { cn } from '@/lib/utils'

type KitchenOrder =
  | KitchenQueueOrder
  | KitchenPreparingOrder
  | KitchenReadyOrder
  | KitchenCompletedOrder

type KitchenOrderCardProps = {
  order: KitchenOrder
  statusColor: string
  isNext?: boolean
  onAction?: () => void
  actionLabel?: string
  actionIcon?: React.ReactNode
  onClick?: () => void
  index?: number
  glow?: boolean
  helperCopy?: string
  exiting?: boolean
}

function useElapsedTimer(iso: string | null): string {
  const [elapsed, setElapsed] = useState(() => {
    if (!iso) return '—'
    const ms = Date.now() - new Date(iso).getTime()
    const mins = Math.floor(ms / 60000)
    if (mins < 60) return `${mins}m`
    const hours = Math.floor(mins / 60)
    const rem = mins % 60
    return `${hours}h ${rem}m`
  })

  useEffect(() => {
    if (!iso) {
      setElapsed('—')
      return
    }
    const tick = () => {
      const ms = Date.now() - new Date(iso).getTime()
      const mins = Math.floor(ms / 60000)
      if (mins < 60) {
        setElapsed(`${mins}m`)
      } else {
        const hours = Math.floor(mins / 60)
        const rem = mins % 60
        setElapsed(`${hours}h ${rem}m`)
      }
    }
    tick()
    const interval = setInterval(tick, 60000)
    return () => clearInterval(interval)
  }, [iso])

  return elapsed
}

function OrderItemRow({ item }: { item: KitchenOrderItem }) {
  return (
    <div className='flex items-start justify-between gap-2'>
      <div className='min-w-0 flex-1'>
        <div className='flex items-center gap-2'>
          <span className='rounded bg-white/10 px-1.5 py-0.5 text-xs font-bold text-white/80'>
            {item.quantity}x
          </span>
          <span className='truncate text-sm font-medium text-white/90'>
            {item.menuItemName}
          </span>
        </div>
        {item.selectedExtras.length > 0 && (
          <p className='mt-0.5 truncate text-xs text-white/50'>
            {item.selectedExtras.map((e) => e.name).join(', ')}
          </p>
        )}
        {item.notes && (
          <p className='mt-0.5 text-xs italic text-amber-400/80'>
            "{item.notes}"
          </p>
        )}
      </div>
    </div>
  )
}

export function KitchenOrderCard({
  order,
  statusColor,
  isNext = false,
  onAction,
  actionLabel,
  actionIcon,
  onClick,
  index = 0,
  glow = false,
  helperCopy,
  exiting = false,
}: KitchenOrderCardProps) {
  const [isEntering] = useState(true)

  const hasItems = 'items' in order && order.items.length > 0
  const itemCount = hasItems ? order.items.length : ('itemCount' in order ? order.itemCount : 0)

  const isReadyOrder = order.status === 'READY'

  const timerIso =
    'preparing_started_at' in order
      ? order.preparing_started_at
      : 'completionTime' in order
        ? order.completionTime
        : order.createdAt

  const elapsed = useElapsedTimer(timerIso)

  return (
    <div
      className={cn(
        'relative flex flex-col overflow-hidden rounded-xl border border-[#333333] bg-[#1E1E1E] transition-all duration-300',
        isEntering && !exiting && 'animate-in slide-in-from-top-2 fade-in',
        exiting && 'animate-out slide-out-right fade-out',
        onClick && 'cursor-pointer hover:border-white/20',
      )}
      style={{
        animationDelay: `${index * 50}ms`,
        borderLeftWidth: 4,
        borderLeftColor: statusColor,
        boxShadow: glow ? '0 0 30px rgba(201, 162, 39, 0.2)' : undefined,
      }}
      onClick={onClick}
      role='button'
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
    >
      {/* Next badge */}
      {isNext && (
        <div className='absolute right-2 top-2 z-10 rounded bg-red-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400'>
          Next
        </div>
      )}

      {/* Header */}
      <div className='flex items-center justify-between px-4 pt-4 pb-2'>
        <div className='flex items-center gap-3'>
          <span className='text-[32px] font-bold leading-none text-white/90'>
            {order.tableNumber}
          </span>
          {'sessionDinerCount' in order && order.sessionDinerCount != null && order.sessionDinerCount > 1 && (
            <span className='rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/60'>
              Session • {order.sessionDinerCount} diners
            </span>
          )}
        </div>
        {!isReadyOrder && (
          <span className='text-xs font-mono text-white/40'>
            {elapsed}
          </span>
        )}
      </div>

      {/* Items */}
      {hasItems && (
        <div className='flex flex-col gap-2 px-4 pb-3'>
          {order.items.map((item) => (
            <OrderItemRow key={item.id} item={item} />
          ))}
        </div>
      )}

      {/* Helper copy */}
      {helperCopy && (
        <div className='px-4 pb-2 text-xs font-medium text-emerald-400/80'>
          {helperCopy}
        </div>
      )}

      {/* Completed summary */}
      {'itemCount' in order && !hasItems && (
        <div className='px-4 pb-3 text-sm text-white/60'>
          {itemCount} item{itemCount !== 1 ? 's' : ''}
        </div>
      )}

      {/* Action button */}
      {onAction && actionLabel && (
        <div className='px-4 pb-4 pt-1'>
          <button
            type='button'
            onClick={(e) => {
              e.stopPropagation()
              onAction()
            }}
            className={cn(
              'flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold text-white transition-colors',
              actionLabel === 'Start Cooking'
                ? 'bg-orange-600 hover:bg-orange-500'
                : 'bg-primary hover:bg-primary/90',
            )}
          >
            {actionIcon ?? <Flame className='h-4 w-4' />}
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  )
}
