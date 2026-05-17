import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Outlet } from 'react-router-dom'

import { KitchenHeader } from '@/components/kitchen/kitchen-header'
import { KitchenOrderToast } from '@/components/kitchen/kitchen-order-toast'
import { shouldShowKitchenAlertFlash } from '@/lib/sound-utils'

export function KitchenLayout() {
  const [flash, setFlash] = useState(false)
  const [flashCycle, setFlashCycle] = useState(0)
  const flashTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (flashTimeoutRef.current != null) {
        window.clearTimeout(flashTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (flashCycle === 0) {
      return
    }

    if (flashTimeoutRef.current != null) {
      window.clearTimeout(flashTimeoutRef.current)
    }

    flashTimeoutRef.current = window.setTimeout(() => {
      setFlash(false)
      flashTimeoutRef.current = null
    }, 200)

    return () => {
      if (flashTimeoutRef.current != null) {
        window.clearTimeout(flashTimeoutRef.current)
        flashTimeoutRef.current = null
      }
    }
  }, [flashCycle])

  const handleToast = () => {
    if (!shouldShowKitchenAlertFlash()) return

    flushSync(() => {
      setFlash(true)
      setFlashCycle((current) => current + 1)
    })
  }

  return (
    <div className='relative flex h-screen flex-col bg-[#121212] text-white'>
      <KitchenHeader />

      {/* Main Content */}
      <main className='flex-1 overflow-hidden'>
        <Outlet />
      </main>

      <KitchenOrderToast onToast={handleToast} />

      {/* Screen flash */}
      {flash && (
        <div
          data-testid='kitchen-alert-flash'
          className='pointer-events-none fixed inset-0 z-70 animate-in fade-out duration-200'
          style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
        />
      )}
    </div>
  )
}
