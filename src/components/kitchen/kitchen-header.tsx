import { useEffect, useState } from 'react'
import { useGetKitchenStatsQuery } from '@/services/api/kitchen-api'
import { useAuthSession } from '@/app/providers/auth-session-provider'
import { useLogout } from '@/hooks/use-logout'
import { Skeleton } from '@/components/ui/skeleton'
import { getSoundMuted, setSoundMuted } from '@/lib/sound-utils'
import { Volume2, VolumeX, LogOut } from 'lucide-react'

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function KitchenHeader() {
  const { activeRole } = useAuthSession()
  const { logout } = useLogout()
  const [clock, setClock] = useState(() => formatClockTime(new Date()))
  const [soundEnabled, setSoundEnabled] = useState(() => !getSoundMuted())

  const { data: stats, isLoading } = useGetKitchenStatsQuery(undefined, {
    pollingInterval: 30000,
    refetchOnFocus: true,
  })

  useEffect(() => {
    const tick = () => setClock(formatClockTime(new Date()))
    tick()
    const interval = setInterval(tick, 60000)
    return () => clearInterval(interval)
  }, [])

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev
      setSoundMuted(!next)
      return next
    })
  }

  const restaurantName = activeRole?.selectedRole.contextName ?? 'Restaurant'

  const statItems = [
    { label: 'Queue', value: stats?.queueCount ?? 0, color: 'text-blue-400', bg: 'bg-blue-500/20' },
    { label: 'Cooking', value: stats?.preparingCount ?? 0, color: 'text-amber-400', bg: 'bg-amber-500/20' },
    { label: 'Ready', value: stats?.readyCount ?? 0, color: 'text-green-400', bg: 'bg-green-500/20' },
    { label: 'Done', value: stats?.completedToday ?? 0, color: 'text-gray-400', bg: 'bg-gray-500/20' },
  ]

  return (
    <header className='flex h-16 shrink-0 items-center justify-between border-b border-[#333333] px-4'>
      <div className='flex items-center gap-3'>
        <div className='flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 text-primary'>
          <span className='text-lg font-bold'>C</span>
        </div>
        <div>
          <h2 className='text-sm font-semibold leading-tight'>{restaurantName}</h2>
          <span className='rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary'>
            Kitchen
          </span>
        </div>
      </div>

      {/* Stats badges */}
      <div className='flex items-center gap-2'>
        {statItems.map((stat) => (
          <div
            key={stat.label}
            className={`flex items-center gap-1.5 rounded-lg ${stat.bg} px-2.5 py-1`}
          >
            {isLoading ? (
              <Skeleton className='h-3.5 w-4 bg-white/10' />
            ) : (
              <span className={`text-xs font-bold ${stat.color}`}>
                {stat.value}
              </span>
            )}
            <span className='text-[10px] font-medium text-white/50'>{stat.label}</span>
          </div>
        ))}
      </div>

      <div className='flex items-center gap-3'>
        <div className='text-4xl font-light tracking-wider text-white/90' style={{ fontFamily: 'monospace' }}>
          {clock}
        </div>

        <button
          type='button'
          onClick={toggleSound}
          className='flex h-12 w-12 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white'
          aria-label={soundEnabled ? 'Mute notifications' : 'Unmute notifications'}
          title={soundEnabled ? 'Sound on' : 'Sound muted'}
        >
          {soundEnabled ? <Volume2 className='h-5 w-5' /> : <VolumeX className='h-5 w-5' />}
        </button>

        <button
          type='button'
          onClick={() => logout()}
          className='flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white/80 transition-colors hover:bg-white/20'
          title='Log out'
        >
          <LogOut className='h-5 w-5' />
        </button>
      </div>
    </header>
  )
}
