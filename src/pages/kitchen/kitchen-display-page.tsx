import { useState } from 'react'

import type {
  KitchenQueueOrder,
  KitchenPreparingOrder,
  KitchenReadyOrder,
  KitchenCompletedOrder,
} from '../../../contracts/rest/kitchen.contract'
import { KitchenQueuePanel } from '@/pages/kitchen/kitchen-queue-panel'
import { KitchenPreparingPanel } from '@/pages/kitchen/kitchen-preparing-panel'
import { KitchenReadyPanel } from '@/pages/kitchen/kitchen-ready-panel'
import { KitchenCompletionPanel } from '@/pages/kitchen/kitchen-completion-panel'
import { KitchenOrderDetailModal } from '@/components/kitchen/kitchen-order-detail-modal'

type KitchenOrder =
  | KitchenQueueOrder
  | KitchenPreparingOrder
  | KitchenReadyOrder
  | KitchenCompletedOrder

export function KitchenDisplayPage() {
  const [selectedOrder, setSelectedOrder] = useState<KitchenOrder | null>(null)

  return (
    <>
      <div className='flex h-full gap-4 p-4'>
        <KitchenQueuePanel onSelectOrder={setSelectedOrder} />
        <KitchenPreparingPanel onSelectOrder={setSelectedOrder} />
        <KitchenReadyPanel onSelectOrder={setSelectedOrder} />
        <KitchenCompletionPanel onSelectOrder={setSelectedOrder} />
      </div>
      <KitchenOrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </>
  )
}
