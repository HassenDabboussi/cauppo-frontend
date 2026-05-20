import { ArrowRightLeft, LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Outlet } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ManagerSidebar } from '@/components/manager/manager-sidebar'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/hooks/use-logout'
import { useRoleSwitch } from '@/hooks/use-role-switch'

export function ManagerLayout() {
  const { activeRole, primaryRoleLabel, roles, userName } = useAuthSession()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const { isLoggingOut, logout } = useLogout()
  const { isSwitchingRole, switchRole } = useRoleSwitch()

  const restaurantName =
    activeRole?.selectedRole.contextName ??
    roles.find((role) => role.role === 'MANAGER')?.contextName ??
    primaryRoleLabel

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false)
  }

  const handleSwitchRole = () => {
    void switchRole()
  }

  const handleLogout = () => {
    void logout()
  }

  return (
    <div className='min-h-screen bg-background md:grid md:grid-cols-[14rem_1fr] lg:grid-cols-[15rem_1fr]'>
      <aside className='hidden md:flex md:h-screen md:flex-col md:sticky md:top-0 border-r border-neutral-200 bg-surface'>
        <ManagerSidebar
          isLoggingOut={isLoggingOut}
          managerName={userName ?? 'Manager'}
          onLogout={logout}
          onNavigate={closeMobileSidebar}
          restaurantName={restaurantName}
        />
      </aside>

      {isMobileSidebarOpen ? (
        <div className='fixed inset-0 z-40 flex md:hidden'>
          <button
            aria-label='Close manager navigation'
            className='flex-1 bg-neutral-950/40'
            onClick={closeMobileSidebar}
            type='button'
          />
          <div className='relative w-56 border-r border-neutral-200 bg-surface shadow-xl'>
            <Button
              aria-label='Close manager navigation'
              className='absolute right-3 top-3 h-9 w-9 rounded-full'
              onClick={closeMobileSidebar}
              size='icon'
              type='button'
              variant='ghost'
            >
              <X className='h-4 w-4' />
            </Button>
            <ManagerSidebar
              isLoggingOut={isLoggingOut}
              managerName={userName ?? 'Manager'}
              onLogout={logout}
              onNavigate={closeMobileSidebar}
              restaurantName={restaurantName}
            />
          </div>
        </div>
      ) : null}

      <div className='min-w-0'>
        <header className='sticky top-0 z-20 border-b border-neutral-200 bg-background/95 backdrop-blur'>
          <div className='flex items-center justify-between gap-3 px-4 py-3 sm:px-6'>
            <div className='flex min-w-0 items-center gap-3'>
              <Button
                aria-label='Open manager navigation'
                className='border-neutral-200 bg-surface text-neutral-dark md:hidden'
                onClick={() => setIsMobileSidebarOpen(true)}
                size='icon'
                type='button'
                variant='outline'
              >
                <Menu className='h-4 w-4' />
              </Button>
              <div className='min-w-0'>
                <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
                  Manager
                </p>
                <p className='truncate text-sm font-semibold text-neutral-dark'>{restaurantName}</p>
              </div>
            </div>
            <div className='flex items-center gap-2'>
              <span className='hidden rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary sm:inline-flex'>
                {activeRole?.selectedRole.role ?? 'MANAGER'}
              </span>
              <Button
                className='gap-2'
                disabled={isLoggingOut || isSwitchingRole}
                onClick={handleSwitchRole}
                type='button'
                variant='outline'
              >
                <ArrowRightLeft className='h-4 w-4' />
                {isSwitchingRole ? 'Switching role...' : 'Switch role'}
              </Button>
              <Button
                className='gap-2'
                disabled={isLoggingOut || isSwitchingRole}
                onClick={handleLogout}
                type='button'
                variant='outline'
              >
                <LogOut className='h-4 w-4' />
                {isLoggingOut ? 'Signing out...' : 'Sign out'}
              </Button>
            </div>
          </div>
        </header>

        <main className='min-w-0 px-4 py-6 sm:px-6 lg:px-8'>
          <div className='mx-auto max-w-7xl'>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
