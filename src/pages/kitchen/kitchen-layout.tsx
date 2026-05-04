import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'

import { KitchenHeader } from '@/components/kitchen/kitchen-header'
import { KitchenOrderToast } from '@/components/kitchen/kitchen-order-toast'
import { KITCHEN_ORDER_TOAST_EVENT } from '@/services/ws/kitchen-notifications'

export function KitchenLayout() {
  const [flash, setFlash] = useState(false)

  useEffect(() => {
    const handleFlash = () => {
      if (typeof document !== 'undefined' && document.hidden) return
      setFlash(true)
      setTimeout(() => setFlash(false), 200)
    }

    window.addEventListener(KITCHEN_ORDER_TOAST_EVENT, handleFlash)
    return () => window.removeEventListener(KITCHEN_ORDER_TOAST_EVENT, handleFlash)
  }, [])

  return (
    <div className='relative flex h-screen flex-col bg-[#121212] text-white'>
      <KitchenHeader />

      {/* Main Content */}
      <main className='flex-1 overflow-hidden'>
        <Outlet />
      </main>

      <KitchenOrderToast />

      {/* Screen flash */}
      {flash && (
        <div className='pointer-events-none fixed inset-0 z-[70] animate-in fade-out duration-200' style={{ backgroundColor: 'rgba(255,255,255,0.1)' }} />
      )}
    </div>
  )
}
