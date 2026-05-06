import type { KitchenCompletedOrder } from '../../../contracts/rest/kitchen.contract'
import { cn } from '@/lib/utils'

type KitchenCompletedCardProps = {
  order: KitchenCompletedOrder
  onClick?: () => void
  index?: number
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function KitchenCompletedCard({
  order,
  onClick,
  index = 0,
}: KitchenCompletedCardProps) {
  const label =
    order.status === 'PAID'
      ? `Paid at ${formatTime(order.completionTime)}`
      : `Served at ${formatTime(order.completionTime)}`

  if (onClick) {
    return (
      <button
        className={cn(
          'flex w-full items-center gap-3 rounded-lg border border-[#333333] bg-[#1E1E1E] px-3 py-2 text-left transition-all duration-300 animate-in fade-in slide-in-from-left-2 hover:border-white/20',
        )}
        onClick={onClick}
        style={{
          animationDelay: `${index * 30}ms`,
          borderLeftWidth: 3,
          borderLeftColor: '#6B7280',
        }}
        type='button'
      >
        <span className='text-[20px] font-semibold leading-none text-white/70'>
          {order.tableNumber}
        </span>
        <div className='flex flex-1 items-center justify-between gap-2'>
          <span className='text-xs text-white/50'>
            {order.itemCount} item{order.itemCount !== 1 ? 's' : ''}
          </span>
          <span className='text-[10px] font-medium text-white/40'>
            {label}
          </span>
        </div>
      </button>
    )
  }

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border border-[#333333] bg-[#1E1E1E] px-3 py-2 transition-all duration-300 animate-in fade-in slide-in-from-left-2',
      )}
      style={{
        animationDelay: `${index * 30}ms`,
        borderLeftWidth: 3,
        borderLeftColor: '#6B7280',
      }}
    >
      <span className='text-[20px] font-semibold leading-none text-white/70'>
        {order.tableNumber}
      </span>
      <div className='flex flex-1 items-center justify-between gap-2'>
        <span className='text-xs text-white/50'>
          {order.itemCount} item{order.itemCount !== 1 ? 's' : ''}
        </span>
        <span className='text-[10px] font-medium text-white/40'>
          {label}
        </span>
      </div>
    </div>
  )
}
