import { ArrowRightLeft, ClipboardList, LogOut, QrCode, User } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { useGetWaiterStatsQuery } from '@/services/api/waiter-api'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/hooks/use-logout'
import { useRoleSwitch } from '@/hooks/use-role-switch'
import { WaiterSelfServicePage } from '@/pages/waiter/waiter-self-service-page'
import { WaiterOrderToast } from '@/components/waiter/waiter-order-toast'

export function WaiterLayout() {
  const { activeRole, userName } = useAuthSession()
  const location = useLocation()
  const { isLoggingOut, logout } = useLogout()
  const { isSwitchingRole, switchRole } = useRoleSwitch()

  const { data: stats, isLoading: statsLoading } = useGetWaiterStatsQuery()

  const isSelfService = stats?.serviceMode === 'SELF_SERVICE'

  const restaurantName = activeRole?.selectedRole.contextName ?? 'Restaurant'

  const navItems = [
    { icon: ClipboardList, label: 'Orders', path: '/waiter' },
    { icon: QrCode, label: 'Scan', path: '/waiter/assist' },
    { icon: User, label: 'Profile', path: '/waiter/profile' },
  ] as const

  const isNavActive = (path: string) => {
    if (path === '/waiter') {
      return location.pathname === '/waiter' || location.pathname === '/waiter/orders'
    }
    return location.pathname === path
  }

  if (statsLoading) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-background'>
        <div className='h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent' />
      </div>
    )
  }

  if (isSelfService) {
    return <WaiterSelfServicePage />
  }

  return (
    <div className='flex min-h-screen flex-col bg-background pb-20 md:pb-0 md:grid md:grid-cols-[12rem_1fr]'>
      <aside className='hidden h-screen border-r border-neutral-200 bg-surface md:flex'>
        <div className='flex w-full flex-col'>
          <div className='border-b border-neutral-200 px-4 py-4'>
            <p className='text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
              Waiter
            </p>
            <p className='truncate text-xs font-semibold text-neutral-dark'>
              {restaurantName}
            </p>
          </div>
          <nav className='flex-1 space-y-1 px-2 py-3'>
            {navItems.map((item) => (
              <NavLink
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive || isNavActive(item.path)
                      ? 'bg-primary/10 text-primary'
                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-dark'
                  }`
                }
                key={item.path}
                to={item.path}
              >
                <item.icon className='h-4 w-4' />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className='border-t border-neutral-200 p-3'>
            <Button
              className='mb-2 w-full justify-start gap-2'
              disabled={isSwitchingRole}
              onClick={() => switchRole()}
              size='sm'
              variant='ghost'
            >
              <ArrowRightLeft className='h-4 w-4' />
              {isSwitchingRole ? 'Switching...' : 'Switch role'}
            </Button>
            <Button
              className='w-full justify-start gap-2 text-red-600 hover:text-red-700'
              disabled={isLoggingOut}
              onClick={() => logout()}
              size='sm'
              variant='ghost'
            >
              <LogOut className='h-4 w-4' />
              {isLoggingOut ? 'Signing out...' : 'Sign out'}
            </Button>
          </div>
        </div>
      </aside>

      <div className='min-w-0 flex-1'>
        <header className='sticky top-0 z-20 border-b border-neutral-200 bg-background/95 backdrop-blur'>
          <div className='flex items-center justify-between px-4 py-3'>
            <div className='min-w-0'>
              <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
                Waiter
              </p>
              <p className='truncate text-sm font-semibold text-neutral-dark'>
                {userName ?? 'Waiter'}
              </p>
            </div>
            <span className='rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary'>
              {activeRole?.selectedRole.role ?? 'WAITER'}
            </span>
          </div>
        </header>

        <main className='px-4 py-6 sm:px-6'>
                <div className='mx-auto max-w-2xl'>
                  <Outlet />
                </div>
              </main>
              <WaiterOrderToast />
      </div>

      <nav className='fixed bottom-4 left-4 right-4 z-40 md:hidden'>
        <div className='mx-auto flex max-w-sm items-center justify-around rounded-2xl border border-neutral-200 bg-white/80 px-2 py-2 shadow-lg backdrop-blur-xl'>
          {navItems.map((item) => {
            const active = isNavActive(item.path)
            return (
              <NavLink
                className={`flex flex-col items-center gap-0.5 rounded-xl px-4 py-2 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-primary'
                    : 'text-neutral-400 hover:text-neutral-600'
                }`}
                key={item.path}
                to={item.path}
              >
                <item.icon
                  className={`h-5 w-5 ${active ? 'text-primary' : ''}`}
                  strokeWidth={active ? 2.5 : 2}
                />
                {item.label}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
