import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ActiveRoleSummaryMenu } from '@/components/auth/active-role-summary-menu'
import { OwnerSidebar } from '@/components/owner/owner-sidebar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useLogout } from '@/hooks/use-logout'
import { useRoleSwitch } from '@/hooks/use-role-switch'
import { cn } from '@/lib/utils'

export function OwnerLayout() {
  const { activeRole, primaryRoleLabel, roles, userName } = useAuthSession()
  const location = useLocation()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const { isLoggingOut, logout } = useLogout()
  const { isSwitchingRole, switchRole } = useRoleSwitch()

  const ownerName = userName ?? 'Owner'
  const organizationName =
    activeRole?.selectedRole.contextName ??
    roles.find((role) => role.role === 'OWNER')?.contextName ??
    primaryRoleLabel
  const activeTab = location.pathname.startsWith('/owner/restaurants')
    ? 'restaurants'
    : location.pathname.startsWith('/owner/managers')
      ? 'managers'
      : location.pathname === '/owner/analytics'
        ? 'analytics'
        : location.pathname === '/owner/feedback'
          ? 'feedback'
          : location.pathname.startsWith('/owner/profile')
            ? 'profile'
            : 'overview'

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false)
  }

  return (
    <div className='min-h-screen bg-background md:grid md:grid-cols-[15rem_1fr] lg:grid-cols-[16rem_1fr]'>
      <aside className='hidden h-screen border-r border-neutral-200 bg-surface md:flex'>
        <OwnerSidebar
          organizationName={organizationName}
          isLoggingOut={isLoggingOut}
          onLogout={logout}
          onNavigate={closeMobileSidebar}
          ownerName={ownerName}
        />
      </aside>

      <Sheet onOpenChange={setIsMobileSidebarOpen} open={isMobileSidebarOpen}>
        <SheetContent
          className='w-64 border-r border-neutral-200 bg-surface p-0 sm:max-w-none'
          side='left'
        >
          <OwnerSidebar
            organizationName={organizationName}
            isLoggingOut={isLoggingOut}
            onLogout={logout}
            onNavigate={closeMobileSidebar}
            ownerName={ownerName}
          />
        </SheetContent>
      </Sheet>

      <div className='min-w-0'>
        <header className='sticky top-0 z-20 border-b border-neutral-200 bg-background/95 backdrop-blur'>
          <div className='flex items-center justify-between gap-3 px-4 py-3 sm:px-6'>
            <div className='flex min-w-0 items-center gap-3'>
              <Button
                aria-label='Open owner navigation'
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
                  Owner
                </p>
                <p className='max-w-40 truncate text-sm font-semibold text-neutral-dark'>
                  {organizationName}
                </p>
              </div>
            </div>
            <ActiveRoleSummaryMenu
              contextName={activeRole?.selectedRole.contextName ?? organizationName}
              isLoggingOut={isLoggingOut}
              isSwitchingRole={isSwitchingRole}
              onLogout={logout}
              onSwitchRole={switchRole}
              roleLabel={activeRole?.selectedRole.role ?? 'OWNER'}
              userName={ownerName}
            />
          </div>
        </header>

        <main className='min-w-0 px-4 py-6 sm:px-6 lg:px-8'>
          <div className='mx-auto max-w-7xl space-y-6'>
            <section className='rounded-3xl border border-neutral-200 bg-surface/95 p-4 shadow-sm'>
              <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
                <div className='space-y-2'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
                      Owner workspace
                    </p>
                    <Badge variant='outline'>Sprint 10 shell</Badge>
                  </div>
                  <div className='flex flex-wrap items-center gap-2'>
                    <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>
                      {organizationName}
                    </h1>
                    <Badge variant='secondary'>{ownerName}</Badge>
                  </div>
                  <p className='text-sm text-neutral-500'>
                    Overview, restaurants, managers, analytics, feedback, and the owner profile now
                    use dedicated route slots inside the Sprint 10 shell.
                  </p>
                </div>

                <Tabs className='w-full lg:w-auto' value={activeTab}>
                  <TabsList className='h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-background p-1 lg:w-auto'>
                    <TabsTrigger
                      asChild
                      className={cn(
                        'rounded-xl px-3 py-2 text-sm',
                        activeTab === 'overview'
                          ? 'bg-surface text-neutral-dark shadow-sm'
                          : 'text-neutral-500',
                      )}
                      value='overview'
                    >
                      <Link to='/owner'>Overview</Link>
                    </TabsTrigger>
                    <TabsTrigger
                      asChild
                      className={cn(
                        'rounded-xl px-3 py-2 text-sm',
                        activeTab === 'restaurants'
                          ? 'bg-surface text-neutral-dark shadow-sm'
                          : 'text-neutral-500',
                      )}
                      value='restaurants'
                    >
                      <Link to='/owner/restaurants'>Restaurants</Link>
                    </TabsTrigger>
                    <TabsTrigger
                      asChild
                      className={cn(
                        'rounded-xl px-3 py-2 text-sm',
                        activeTab === 'managers'
                          ? 'bg-surface text-neutral-dark shadow-sm'
                          : 'text-neutral-500',
                      )}
                      value='managers'
                    >
                      <Link to='/owner/managers'>Managers</Link>
                    </TabsTrigger>
                    <TabsTrigger
                      asChild
                      className={cn(
                        'rounded-xl px-3 py-2 text-sm',
                        activeTab === 'analytics'
                          ? 'bg-surface text-neutral-dark shadow-sm'
                          : 'text-neutral-500',
                      )}
                      value='analytics'
                    >
                      <Link to='/owner/analytics'>Analytics</Link>
                    </TabsTrigger>
                    <TabsTrigger
                      asChild
                      className={cn(
                        'rounded-xl px-3 py-2 text-sm',
                        activeTab === 'feedback'
                          ? 'bg-surface text-neutral-dark shadow-sm'
                          : 'text-neutral-500',
                      )}
                      value='feedback'
                    >
                      <Link className='flex items-center gap-2' to='/owner/feedback'>
                        <span>Feedback</span>
                        <Badge className='pointer-events-none' variant='outline'>
                          Read only
                        </Badge>
                      </Link>
                    </TabsTrigger>
                    <TabsTrigger
                      asChild
                      className={cn(
                        'rounded-xl px-3 py-2 text-sm',
                        activeTab === 'profile'
                          ? 'bg-surface text-neutral-dark shadow-sm'
                          : 'text-neutral-500',
                      )}
                      value='profile'
                    >
                      <Link to='/owner/profile'>Profile</Link>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <Separator className='mt-4 bg-neutral-200' />
            </section>

            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
