import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ManagerSidebar } from '@/components/manager/manager-sidebar'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useLogoutMutation } from '@/services/api/auth-api'
import { clearCredentials } from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'

export function ManagerLayout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { primaryRoleLabel, roles, userName } = useAuthSession()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation()

  const restaurantName =
    roles.find((role) => role.role === 'MANAGER')?.contextName ?? primaryRoleLabel

  const handleLogout = async () => {
    try {
      await logout().unwrap()
    } catch {
      // The local session still needs to clear even if the API call fails.
    }

    dispatch(clearCredentials())
    navigate('/login', {
      replace: true,
      state: {
        authNotice: 'You have been logged out.',
      },
    })
  }

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false)
  }

  return (
    <div className='min-h-screen bg-background md:grid md:grid-cols-[14rem_1fr] lg:grid-cols-[15rem_1fr]'>
      <aside className='hidden h-screen border-r border-neutral-200 bg-surface md:flex'>
        <ManagerSidebar
          isLoggingOut={isLoggingOut}
          managerName={userName ?? 'Manager'}
          onLogout={handleLogout}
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
            onLogout={handleLogout}
            onNavigate={closeMobileSidebar}
            restaurantName={restaurantName}
          />
        </SheetContent>
      </Sheet>

      <div className='min-w-0'>
        <header className='sticky top-0 z-20 border-b border-neutral-200 bg-background/95 backdrop-blur md:hidden'>
          <div className='flex items-center gap-3 px-4 py-3'>
            <Button
              aria-label='Open manager navigation'
              className='border-neutral-200 bg-surface text-neutral-dark'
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
