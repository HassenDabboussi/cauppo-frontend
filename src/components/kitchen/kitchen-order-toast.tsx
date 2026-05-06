import { useEffect, useState, useCallback } from 'react'

import type { KitchenToastPayload } from '@/services/ws/kitchen-notifications'
import { KITCHEN_ORDER_TOAST_EVENT } from '@/services/ws/kitchen-notifications'

type KitchenOrderToastProps = {
  onToast?: (payload: KitchenToastPayload) => void
}

export function KitchenOrderToast({ onToast }: KitchenOrderToastProps) {
  const [toasts, setToasts] = useState<Array<KitchenToastPayload & { id: number }>>([])

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  useEffect(() => {
    const handleToast = (event: Event) => {
      const customEvent = event as CustomEvent<KitchenToastPayload>
      const payload = customEvent.detail
      const id = Date.now() + Math.random()

      onToast?.(payload)
      setToasts((prev) => [...prev, { ...payload, id }])

      setTimeout(() => {
        removeToast(id)
      }, 5000)
    }

    window.addEventListener(KITCHEN_ORDER_TOAST_EVENT, handleToast)
    return () => window.removeEventListener(KITCHEN_ORDER_TOAST_EVENT, handleToast)
  }, [onToast, removeToast])

  if (toasts.length === 0) return null

  return (
    <div className='pointer-events-none fixed left-0 right-0 top-0 max-w-150 flex flex-col items-center gap-2 px-4 pt-4'>
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className='pointer-events-auto flex items-center gap-3 rounded-xl bg-blue-600 px-5 py-3 shadow-lg animate-in slide-in-from-top fade-in'
        >
          <span className='text-xl'>🍳</span>
          <div className='flex flex-col'>
            <span className='text-sm font-bold text-white'>
              NEW ORDER — Table {toast.tableNumber}
            </span>
            {toast.itemCount != null && (
              <span className='text-xs text-blue-200'>
                {toast.itemCount} item{toast.itemCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
