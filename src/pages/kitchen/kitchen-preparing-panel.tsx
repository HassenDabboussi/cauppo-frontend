import { CookingPot, Check, AlertTriangle } from 'lucide-react'

import type { KitchenPreparingOrder } from '../../../contracts/rest/kitchen.contract'
import { useGetKitchenPreparingQuery, useReadyOrderMutation } from '@/services/api/kitchen-api'
import { KitchenOrderCard } from '@/components/kitchen/kitchen-order-card'

const PREPARING_COLOR = '#F59E0B'

type KitchenPreparingPanelProps = {
  onSelectOrder?: (order: KitchenPreparingOrder) => void
}

export function KitchenPreparingPanel({ onSelectOrder }: KitchenPreparingPanelProps) {
  const { data, isLoading, isError } = useGetKitchenPreparingQuery()
  const [readyOrder, { isLoading: isMarkingReady }] = useReadyOrderMutation()

  const orders = data?.orders ?? []
  const count = data?.count ?? 0

  const handleMarkReady = (orderId: string) => {
    readyOrder(orderId)
  }

  return (
    <div className='flex h-full flex-1 min-w-0 flex-col rounded-xl border border-[#333333] bg-[#1E1E1E]'>
      {/* Header */}
      <div className='flex h-12 shrink-0 items-center justify-between border-b-2 border-amber-500 px-4'>
        <div className='flex items-center gap-2'>
          <CookingPot className='h-5 w-5 text-amber-400' />
          <span className='text-sm font-bold uppercase tracking-wider'>Cooking</span>
        </div>
        <span className='rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-400'>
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
            <p className='text-sm'>Could not load preparing orders</p>
          </div>
        )}

        {!isLoading && orders.length === 0 && (
          <div className='flex h-full flex-col items-center justify-center text-white/30'>
            <CookingPot className='mb-2 h-12 w-12 opacity-40' />
            <p className='text-sm'>Nothing cooking</p>
          </div>
        )}

        <div className='flex flex-col gap-3'>
          {orders.map((order, index) => (
            <KitchenOrderCard
              key={order.id}
              order={order}
              statusColor={PREPARING_COLOR}
              index={index}
              onAction={() => handleMarkReady(order.id)}
              actionLabel='Mark Ready'
              actionIcon={<Check className='h-4 w-4' />}
              onClick={() => onSelectOrder?.(order)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
