import { Bell, ChefHat, ShoppingBag } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import {
  WAITER_ORDER_TOAST_EVENT,
  type WaiterToastPayload,
} from '@/services/ws/waiter-notifications'

const toastSoundLabels: Record<string, string> = {
  ORDER_PLACED: 'New order at ',
  ORDER_ACCEPTED: 'Order accepted at ',
  ORDER_READY: 'Order ready at ',
}

const toastIcons: Record<string, typeof Bell> = {
  ORDER_PLACED: Bell,
  ORDER_ACCEPTED: ChefHat,
  ORDER_READY: ShoppingBag,
}

const toastColors: Record<string, string> = {
  ORDER_PLACED: 'border-primary/30 bg-primary/5',
  ORDER_ACCEPTED: 'border-cyan-200 bg-cyan-50',
  ORDER_READY: 'border-emerald-200 bg-emerald-50',
}

type EnqueuedToast = WaiterToastPayload & { id: string; createdAt: number }

export function WaiterOrderToast() {
  const [toasts, setToasts] = useState<EnqueuedToast[]>([])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<WaiterToastPayload>).detail
      if (!detail) return

      const enqueued: EnqueuedToast = {
        ...detail,
        id: `${detail.eventId}-${Date.now()}`,
        createdAt: Date.now(),
      }

      setToasts((prev) => {
        const isDuplicate = prev.some(
          (t) => t.eventId === detail.eventId && Date.now() - t.createdAt < 5000,
        )
        if (isDuplicate) return prev
        return [...prev.slice(-2), enqueued]
      })

      setTimeout(() => {
        dismissToast(enqueued.id)
      }, 6000)
    }

    window.addEventListener(WAITER_ORDER_TOAST_EVENT, handler)
    return () => window.removeEventListener(WAITER_ORDER_TOAST_EVENT, handler)
  }, [dismissToast])

  if (toasts.length === 0) return null

  return (
    <div className='fixed right-4 top-16 z-50 flex w-full max-w-xs flex-col gap-2'>
      {toasts.map((toast) => {
        const Icon = toastIcons[toast.type] ?? Bell
        const label = toastSoundLabels[toast.type] ?? 'Order update'
        const color = toastColors[toast.type] ?? 'border-neutral-200 bg-white'

        return (
          <button
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left shadow-lg transition-all animate-slide-down ${color}`}
            key={toast.id}
            onClick={() => dismissToast(toast.id)}
            type='button'
          >
            <div className='flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-white'>
              <Icon className='h-4 w-4 text-neutral-700' />
            </div>
            <div className='min-w-0 flex-1'>
              <p className='text-xs font-semibold text-neutral-dark'>
                {label}
                <span className='font-bold'>Table {toast.tableNumber}</span>
              </p>
              <p className='truncate text-[11px] text-neutral-500'>
                {toast.type === 'ORDER_READY'
                  ? 'Order is ready for pickup'
                  : toast.type === 'ORDER_ACCEPTED'
                    ? 'Order has been claimed'
                    : 'A new order has been placed'}
              </p>
            </div>
          </button>
        )
      })}
    </div>
  )
}
