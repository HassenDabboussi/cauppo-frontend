import { useEffect, useCallback } from 'react'
import { X, Flame, Check } from 'lucide-react'

import type {
  KitchenQueueOrder,
  KitchenPreparingOrder,
  KitchenReadyOrder,
  KitchenCompletedOrder,
  KitchenOrderItem,
  KitchenTableOrderParticipantSection,
} from '../../../contracts/rest/kitchen.contract'
import { usePrepareOrderMutation, useReadyOrderMutation } from '@/services/api/kitchen-api'
import { cn } from '@/lib/utils'

type KitchenOrder =
  | KitchenQueueOrder
  | KitchenPreparingOrder
  | KitchenReadyOrder
  | KitchenCompletedOrder

type KitchenOrderDetailModalProps = {
  order: KitchenOrder | null
  onClose: () => void
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  ACCEPTED: { label: 'Queue', color: 'text-blue-400', bg: 'bg-blue-500/20' },
  PREPARING: { label: 'Cooking', color: 'text-amber-400', bg: 'bg-amber-500/20' },
  READY: { label: 'Ready', color: 'text-green-400', bg: 'bg-green-500/20' },
  SERVED: { label: 'Served', color: 'text-gray-400', bg: 'bg-gray-500/20' },
  PAID: { label: 'Paid', color: 'text-gray-400', bg: 'bg-gray-500/20' },
}

function ModalItemRow({ item }: { item: KitchenOrderItem }) {
  return (
    <div className='flex items-start gap-3 py-2'>
      <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-700'>
        {item.quantity}
      </div>
      <div className='flex-1'>
        <p className='text-lg font-semibold text-gray-900'>{item.menuItemName}</p>
        {item.selectedExtras.length > 0 && (
          <p className='mt-0.5 text-sm text-gray-500'>
            {item.selectedExtras.map((e) => e.name).join(', ')}
          </p>
        )}
        {item.notes && <p className='mt-1 text-sm italic text-amber-700'>"{item.notes}"</p>}
      </div>
    </div>
  )
}

function ParticipantSections({
  sections,
}: {
  sections: ReadonlyArray<KitchenTableOrderParticipantSection>
}) {
  if (sections.length === 0) {
    return null
  }

  return (
    <div className='mt-4 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3'>
      <h4 className='mb-2 text-xs font-bold uppercase tracking-wider text-gray-500'>
        Participant sections
      </h4>
      <div className='space-y-2'>
        {sections.map((section) => (
          <div className='rounded-lg bg-white px-3 py-2' key={section.participantId}>
            <div className='flex items-center justify-between gap-3'>
              <p className='font-semibold text-gray-900'>{section.displayName}</p>
              <p className='text-xs uppercase tracking-wider text-gray-400'>
                {section.role.toLowerCase()}
              </p>
            </div>
            {section.lines.length > 0 ? (
              <div className='mt-1 space-y-1 text-sm text-gray-500'>
                {section.lines.map((line) => (
                  <p key={line.id}>
                    {line.quantity}x {line.menuItemName}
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

export function KitchenOrderDetailModal({ order, onClose }: KitchenOrderDetailModalProps) {
  const [prepareOrder, { isLoading: isPreparing }] = usePrepareOrderMutation()
  const [readyOrder, { isLoading: isMarkingReady }] = useReadyOrderMutation()

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    },
    [onClose],
  )

  useEffect(() => {
    if (order) {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [order, handleKeyDown])

  if (!order) return null

  const status = STATUS_CONFIG[order.status] ?? {
    label: order.status,
    color: 'text-gray-400',
    bg: 'bg-gray-500/20',
  }
  const hasItems = 'items' in order && order.items.length > 0
  const participantSections = order.participantSections ?? []

  const handleAction = () => {
    if (order.status === 'ACCEPTED') {
      prepareOrder(order.id)
    } else if (order.status === 'PREPARING') {
      readyOrder(order.id)
    }
  }

  const actionConfig =
    order.status === 'ACCEPTED'
      ? {
          label: 'Start Cooking',
          icon: <Flame className='h-4 w-4' />,
          color: 'bg-orange-600 hover:bg-orange-500',
        }
      : order.status === 'PREPARING'
        ? {
            label: 'Mark Ready',
            icon: <Check className='h-4 w-4' />,
            color: 'bg-primary hover:bg-primary/90',
          }
        : null

  return (
    <dialog
      aria-labelledby='kitchen-order-detail-title'
      aria-modal='true'
      className='fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4'
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
      open
    >
      <div
        className='flex max-h-[80vh] w-full max-w-150 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl'
        onMouseDown={(e) => {
          e.stopPropagation()
        }}
      >
        {/* Modal header */}
        <div className='flex items-center justify-between border-b border-gray-100 px-6 py-4'>
          <div className='flex items-center gap-4'>
            <span
              className='text-[40px] font-bold leading-none text-gray-900'
              id='kitchen-order-detail-title'
            >
              {order.tableNumber}
            </span>
            <div className='flex flex-col gap-1'>
              <span
                className={cn(
                  'w-fit rounded-full px-2.5 py-0.5 text-xs font-bold',
                  status.bg,
                  status.color,
                )}
              >
                {status.label}
              </span>
              <span className='text-xs text-gray-400'>Order #{order.id.slice(-6)}</span>
            </div>
          </div>
          <button
            type='button'
            onClick={onClose}
            className='flex h-12 w-12 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600'
            aria-label='Close modal'
          >
            <X className='h-5 w-5' />
          </button>
        </div>

        {/* Modal body */}
        <div className='flex-1 overflow-y-auto px-6 py-4'>
          {/* Items */}
          {hasItems && (
            <div className='flex flex-col divide-y divide-gray-100'>
              {order.items.map((item) => (
                <ModalItemRow key={item.id} item={item} />
              ))}
            </div>
          )}

          <ParticipantSections sections={participantSections} />

          {/* Notes */}
          {hasItems && order.items.some((i) => i.notes) && (
            <div className='mt-4 rounded-lg bg-amber-50 px-4 py-3'>
              <h4 className='mb-1 text-xs font-bold uppercase tracking-wider text-amber-700'>
                Customer Notes
              </h4>
              <div className='flex flex-col gap-1'>
                {order.items
                  .filter((i) => i.notes)
                  .map((item) => (
                    <p key={item.id} className='text-sm text-amber-800'>
                      <span className='font-semibold'>{item.menuItemName}:</span> {item.notes}
                    </p>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal footer */}
        {actionConfig && (
          <div className='border-t border-gray-100 px-6 py-4'>
            <button
              type='button'
              onClick={handleAction}
              disabled={isPreparing || isMarkingReady}
              className={cn(
                'flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold text-white transition-colors disabled:opacity-50',
                actionConfig.color,
              )}
            >
              {actionConfig.icon}
              {isPreparing || isMarkingReady ? 'Processing...' : actionConfig.label}
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
