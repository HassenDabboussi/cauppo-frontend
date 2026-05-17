import { CreditCard, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ActiveRoleSummaryMenu } from '@/components/auth/active-role-summary-menu'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/hooks/use-logout'
import { useRoleSwitch } from '@/hooks/use-role-switch'

function formatCashierDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
    year: 'numeric',
  }).format(date)
}

function formatCashierTime(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function CashierLayout() {
  const { activeRole, primaryRoleLabel, roles, userName } = useAuthSession()
  const { isLoggingOut, logout } = useLogout()
  const { isSwitchingRole, switchRole } = useRoleSwitch()
  const navigate = useNavigate()
  const [currentTime, setCurrentTime] = useState(() => new Date())

  useEffect(() => {
    let intervalId: number | null = null
    const timeoutId = window.setTimeout(
      () => {
        setCurrentTime(new Date())
        intervalId = window.setInterval(() => {
          setCurrentTime(new Date())
        }, 60_000)
      },
      60_000 - (Date.now() % 60_000),
    )

    return () => {
      window.clearTimeout(timeoutId)
      if (intervalId !== null) {
        window.clearInterval(intervalId)
      }
    }
  }, [])

  const cashierName = userName ?? 'Cashier'
  const restaurantName =
    activeRole?.selectedRole.contextName ??
    roles.find((role) => role.role === 'CASHIER')?.contextName ??
    primaryRoleLabel
  const shiftDate = formatCashierDate(currentTime)
  const shiftTime = formatCashierTime(currentTime)

  return (
    <div className='min-h-screen bg-[linear-gradient(180deg,rgba(120,134,74,0.08)_0%,rgba(248,247,242,0)_32%),radial-gradient(circle_at_top,rgba(214,177,90,0.16),transparent_36%)]'>
      <header className='sticky top-0 z-20 border-b border-neutral-200 bg-background/90 backdrop-blur-xl'>
        <div className='mx-auto grid max-w-7xl gap-4 px-4 py-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center lg:px-8'>
          <div className='flex min-w-0 items-center gap-3'>
            <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary shadow-sm'>
              <CreditCard className='h-6 w-6' />
            </div>
            <div className='min-w-0'>
              <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
                {restaurantName}
              </p>
              <h1 className='truncate text-xl font-semibold tracking-tight text-neutral-dark sm:text-2xl'>
                Cashier dashboard
              </h1>
              <p className='mt-1 text-sm text-neutral-500 lg:hidden'>
                {shiftDate} · {shiftTime}
              </p>
            </div>
          </div>

          <div className='hidden rounded-3xl border border-white/70 bg-white/75 px-5 py-3 text-center shadow-sm backdrop-blur lg:block'>
            <p className='text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500'>
              Live service time
            </p>
            <p className='mt-1 text-sm font-medium text-neutral-600'>{shiftDate}</p>
            <p className='mt-2 text-2xl font-semibold tracking-tight text-neutral-dark'>
              {shiftTime}
            </p>
          </div>

          <div className='flex items-center gap-2 justify-self-start lg:justify-self-end'>
            <Button
              className='h-10 w-10 rounded-full p-0'
              onClick={() => navigate('/cashier/profile')}
              size='icon'
              variant='ghost'
            >
              <User className='h-5 w-5' />
              <span className='sr-only'>Profile</span>
            </Button>
            <ActiveRoleSummaryMenu
              contextName={restaurantName}
              isLoggingOut={isLoggingOut}
              isSwitchingRole={isSwitchingRole}
              onLogout={logout}
              onSwitchRole={switchRole}
              roleLabel={activeRole?.selectedRole.role ?? 'CASHIER'}
              userName={cashierName}
            />
          </div>
        </div>
      </header>

      <main className='px-4 py-6 sm:px-6 lg:px-8'>
        <div className='mx-auto max-w-7xl'>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
