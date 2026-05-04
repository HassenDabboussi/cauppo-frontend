import { ChefHat, AlertTriangle } from 'lucide-react'

import type { KitchenQueueOrder } from '../../../contracts/rest/kitchen.contract'
import { useGetKitchenQueueQuery, usePrepareOrderMutation } from '@/services/api/kitchen-api'
import { KitchenOrderCard } from '@/components/kitchen/kitchen-order-card'

const QUEUE_COLOR = '#3B82F6'

type KitchenQueuePanelProps = {
  onSelectOrder?: (order: KitchenQueueOrder) => void
}

export function KitchenQueuePanel({ onSelectOrder }: KitchenQueuePanelProps) {
  const { data, isLoading, isError } = useGetKitchenQueueQuery()
  const [prepareOrder, { isLoading: isPreparing }] = usePrepareOrderMutation()

  const orders = data?.orders ?? []
  const count = data?.count ?? 0

  const handleStartCooking = (orderId: string) => {
    prepareOrder(orderId)
  }

  return (
    <div className='flex h-full flex-1 min-w-0 flex-col rounded-xl border border-[#333333] bg-[#1E1E1E]'>
      {/* Header */}
      <div className='flex h-12 shrink-0 items-center justify-between border-b-2 border-blue-500 px-4'>
        <div className='flex items-center gap-2'>
          <ChefHat className='h-5 w-5 text-blue-400' />
          <span className='text-sm font-bold uppercase tracking-wider'>Queue</span>
        </div>
        <span className='rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs font-bold text-blue-400'>
          {count}
        </span>
      </div>

      {/* Content */}
      <div className='flex-1 overflow-y-auto p-3'>
        {isLoading && (
          <div className='flex h-full flex-col items-center justify-center gap-2 text-white/30'>
            <div className='h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white/60' />
            <p className='text-sm'>Loading queue...</p>
          </div>
        )}

        {isError && !isLoading && (
          <div className='flex h-full flex-col items-center justify-center gap-2 text-white/30'>
            <AlertTriangle className='h-12 w-12 opacity-40' />
            <p className='text-sm'>Could not load queue</p>
            <p className='text-xs text-white/20'>Showing last known data if available</p>
          </div>
        )}

        {!isLoading && orders.length === 0 && (
          <div className='flex h-full flex-col items-center justify-center text-white/30'>
            <ChefHat className='mb-2 h-12 w-12 opacity-40' />
            <p className='text-sm'>No orders waiting</p>
          </div>
        )}

        <div className='flex flex-col gap-3'>
          {orders.map((order, index) => (
            <KitchenOrderCard
              key={order.id}
              order={order}
              statusColor={QUEUE_COLOR}
              isNext={index === 0}
              index={index}
              onAction={() => handleStartCooking(order.id)}
              actionLabel='Start Cooking'
              actionIcon={<span className='text-lg'>🔥</span>}
              onClick={() => onSelectOrder?.(order)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
