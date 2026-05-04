import { ClipboardList, AlertTriangle } from 'lucide-react'

import type { KitchenCompletedOrder } from '../../../contracts/rest/kitchen.contract'
import { useGetKitchenCompletedQuery } from '@/services/api/kitchen-api'
import { KitchenCompletedCard } from '@/components/kitchen/kitchen-completed-card'

type KitchenCompletionPanelProps = {
  onSelectOrder?: (order: KitchenCompletedOrder) => void
}

export function KitchenCompletionPanel({ onSelectOrder }: KitchenCompletionPanelProps) {
  const { data, isLoading, isError } = useGetKitchenCompletedQuery()

  const orders = data?.orders ?? []
  const count = data?.count ?? 0

  // Infer service mode from first order, or default to WAITER for empty state
  const serviceMode = orders[0]?.serviceMode ?? 'WAITER'

  const emptyText =
    serviceMode === 'SELF_SERVICE'
      ? 'No orders completed yet'
      : 'No orders served yet'

  return (
    <div className='flex h-full flex-1 min-w-0 flex-col rounded-xl border border-[#333333] bg-[#1E1E1E]'>
      {/* Header */}
      <div className='flex h-12 shrink-0 items-center justify-between border-b-2 border-gray-500 px-4'>
        <div className='flex items-center gap-2'>
          <ClipboardList className='h-5 w-5 text-gray-400' />
          <span className='text-sm font-bold uppercase tracking-wider'>Done</span>
        </div>
        <span className='rounded-full bg-gray-500/20 px-2.5 py-0.5 text-xs font-bold text-gray-400'>
          {count}
        </span>
      </div>

      {/* Content */}
      <div className='flex-1 overflow-y-auto p-3'>
        {isLoading && (
          <div className='flex h-full flex-col items-center justify-center gap-2 text-white/30'>
            <div className='h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white/60' />
            <p className='text-sm'>Loading...</p>
          </div>
        )}

        {isError && !isLoading && (
          <div className='flex h-full flex-col items-center justify-center gap-2 text-white/30'>
            <AlertTriangle className='h-12 w-12 opacity-40' />
            <p className='text-sm'>Could not load completed orders</p>
          </div>
        )}

        {!isLoading && orders.length === 0 && (
          <div className='flex h-full flex-col items-center justify-center text-white/30'>
            <ClipboardList className='mb-2 h-12 w-12 opacity-40' />
            <p className='text-sm'>{emptyText}</p>
          </div>
        )}

        <div className='flex flex-col gap-2'>
          {orders.map((order, index) => (
            <KitchenCompletedCard
              key={order.id}
              order={order}
              index={index}
              onClick={() => onSelectOrder?.(order)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
