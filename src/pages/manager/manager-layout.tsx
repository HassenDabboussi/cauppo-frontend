import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Outlet } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ActiveRoleSummaryMenu } from '@/components/auth/active-role-summary-menu'
import { ManagerSidebar } from '@/components/manager/manager-sidebar'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/sheet'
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

  return (
    <div className='min-h-screen bg-background md:grid md:grid-cols-[14rem_1fr] lg:grid-cols-[15rem_1fr]'>
      <aside className='hidden h-screen border-r border-neutral-200 bg-surface md:flex'>
        <ManagerSidebar
          isLoggingOut={isLoggingOut}
          managerName={userName ?? 'Manager'}
          onLogout={logout}
          onNavigate={closeMobileSidebar}
          restaurantName={restaurantName}
        />
      </aside>

      <Sheet onOpenChange={setIsMobileSidebarOpen} open={isMobileSidebarOpen}>
        <SheetContent
          className='w-56 border-r border-neutral-200 bg-surface p-0 sm:max-w-none'
          side='left'
        >
          <ManagerSidebar
            isLoggingOut={isLoggingOut}
            managerName={userName ?? 'Manager'}
            onLogout={logout}
            onNavigate={closeMobileSidebar}
            restaurantName={restaurantName}
          />
        </SheetContent>
      </Sheet>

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
            <ActiveRoleSummaryMenu
              contextName={activeRole?.selectedRole.contextName ?? restaurantName}
              isLoggingOut={isLoggingOut}
              isSwitchingRole={isSwitchingRole}
              onLogout={logout}
              onSwitchRole={switchRole}
              roleLabel={activeRole?.selectedRole.role ?? 'MANAGER'}
              userName={userName ?? 'Manager'}
            />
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
