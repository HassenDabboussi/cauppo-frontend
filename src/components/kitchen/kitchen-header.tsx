import { useEffect, useState } from 'react'
import { useGetKitchenStatsQuery } from '@/services/api/kitchen-api'
import { useAuthSession } from '@/app/providers/auth-session-provider'
import { useLogout } from '@/hooks/use-logout'
import { Skeleton } from '@/components/ui/skeleton'
import { getKitchenAlertsMuted, setKitchenAlertsMuted } from '@/lib/sound-utils'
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
  const [alertsMuted, setAlertsMuted] = useState(() => getKitchenAlertsMuted())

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

  const toggleAlerts = () => {
    setAlertsMuted((prev) => {
      const next = !prev
      setKitchenAlertsMuted(next)
      return next
    })
  }

  const restaurantName = activeRole?.selectedRole.contextName ?? 'Restaurant'

  const statItems = [
    { label: 'Queue', value: stats?.queueCount ?? 0, color: 'text-blue-400', bg: 'bg-blue-500/20' },
    {
      label: 'Cooking',
      value: stats?.preparingCount ?? 0,
      color: 'text-amber-400',
      bg: 'bg-amber-500/20',
    },
    {
      label: 'Ready',
      value: stats?.readyCount ?? 0,
      color: 'text-green-400',
      bg: 'bg-green-500/20',
    },
    {
      label: 'Done',
      value: stats?.completedToday ?? 0,
      color: 'text-gray-400',
      bg: 'bg-gray-500/20',
    },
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
              <span className={`text-xs font-bold ${stat.color}`}>{stat.value}</span>
            )}
            <span className='text-[10px] font-medium text-white/50'>{stat.label}</span>
          </div>
        ))}
      </div>

      <div className='flex items-center gap-3'>
        <div
          className='text-4xl font-light tracking-wider text-white/90'
          style={{ fontFamily: 'monospace' }}
        >
          {clock}
        </div>

        <button
          type='button'
          onClick={toggleAlerts}
          className={`flex h-12 items-center gap-2 rounded-lg border px-3 transition-colors ${
            alertsMuted
              ? 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10 hover:text-white/75'
              : 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 hover:text-emerald-100'
          }`}
          aria-label={alertsMuted ? 'Unmute kitchen alerts' : 'Mute kitchen alerts'}
          title={
            alertsMuted ? 'Alerts muted: sound and flash off' : 'Alerts on: sound and flash on'
          }
        >
          {alertsMuted ? <VolumeX className='h-5 w-5' /> : <Volume2 className='h-5 w-5' />}
          <span className='text-[11px] font-semibold uppercase tracking-[0.18em]'>
            {alertsMuted ? 'Alerts muted' : 'Alerts on'}
          </span>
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
