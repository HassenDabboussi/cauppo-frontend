import type { LucideIcon } from 'lucide-react'
import {
  ChartColumnBig,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessageSquare,
  Settings2,
  SquareStack,
  Store,
  Tag,
  UserCircle2,
  Users2,
  UtensilsCrossed,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { getInitials } from '@/components/manager/manager-dashboard-helpers'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type ManagerSidebarProps = {
  restaurantName: string
  managerName: string
  onLogout: () => void | Promise<void>
  onNavigate?: () => void
  isLoggingOut?: boolean
}

type SidebarLinkItem = {
  icon: LucideIcon
  label: string
  to?: string
  active: boolean
  deferred?: boolean
}

function SidebarNavItem({ item, onNavigate }: { item: SidebarLinkItem; onNavigate?: () => void }) {
  const Icon = item.icon

  if (item.deferred || !item.to) {
    return (
      <div
        aria-disabled='true'
        className='flex items-center gap-3 rounded-md px-4 py-2.5 opacity-40 pointer-events-none'
      >
        <Icon className='h-4 w-4 shrink-0 text-neutral-500' />
        <span className='text-sm text-neutral-500'>{item.label}</span>
      </div>
    )
  }

  return (
    <Link
      className={cn(
        'flex items-center gap-3 rounded-md px-4 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        item.active
          ? 'border-l-4 border-primary bg-primary/10 pl-3 text-primary'
          : 'text-neutral-500 hover:bg-background hover:text-neutral-dark',
      )}
      onClick={onNavigate}
      to={item.to}
    >
      <Icon className='h-4 w-4 shrink-0' />
      <span>{item.label}</span>
    </Link>
  )
}

export function ManagerSidebar({
  restaurantName,
  managerName,
  onLogout,
  onNavigate,
  isLoggingOut = false,
}: ManagerSidebarProps) {
  const location = useLocation()

  const isOverviewActive =
    location.pathname === '/manager/overview' && location.hash !== '#analytics'
  const isAnalyticsActive = location.pathname === '/manager/analytics'
  const isMenuActive = location.pathname === '/manager/menu'
  const isStaffActive = location.pathname === '/manager/staff'
  const isTablesActive = location.pathname === '/manager/tables'
  const isPromotionsActive = location.pathname === '/manager/promotions'
  const isFeedbackActive = location.pathname === '/manager/feedback'
  const isProfileActive = location.pathname === '/manager/profile'
  const isSettingsActive = location.pathname === '/manager/settings'

  const items: SidebarLinkItem[] = [
    {
      active: isOverviewActive,
      icon: LayoutDashboard,
      label: 'Overview',
      to: '/manager/overview',
    },
    {
      active: isAnalyticsActive,
      icon: ChartColumnBig,
      label: 'Analytics',
      to: '/manager/analytics',
    },
    {
      active: isMenuActive,
      icon: UtensilsCrossed,
      label: 'Menu',
      to: '/manager/menu',
    },
    {
      active: isStaffActive,
      icon: Users2,
      label: 'Staff',
      to: '/manager/staff',
    },
    {
      active: isTablesActive,
      icon: SquareStack,
      label: 'Tables',
      to: '/manager/tables',
    },
    {
      active: isPromotionsActive,
      icon: Tag,
      label: 'Promotions',
      to: '/manager/promotions',
    },
    {
      active: isFeedbackActive,
      icon: MessageSquare,
      label: 'Feedback',
      to: '/manager/feedback',
    },
    {
      active: isSettingsActive,
      icon: Settings2,
      label: 'Settings',
      to: '/manager/settings',
    },
  ]

  return (
    <div className='flex h-full w-full flex-col'>
      <div className='flex h-20 items-center gap-3 border-b border-neutral-200 px-4'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
          <Store className='h-5 w-5' />
        </div>
        <div className='min-w-0'>
          <p className='truncate text-sm font-semibold text-neutral-dark'>{restaurantName}</p>
        </div>
      </div>

      <nav aria-label='Manager navigation' className='flex-1 space-y-0.5 overflow-y-auto px-2 py-4'>
        {items.map((item) => (
          <SidebarNavItem item={item} key={item.label} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className='flex items-center gap-3 border-t border-neutral-200 p-4'>
        <div className='min-w-0 flex-1'>
        <div className='mb-3 flex items-center gap-3'>
          <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary'>
            {getInitials(managerName)}
          </div>
            <div className='min-w-0 flex-1'>
              <p className='truncate text-xs font-medium text-neutral-dark'>{managerName}</p>
              <p className='text-[10px] text-neutral-500'>Manager</p>
            </div>
          </div>
          <Button
            asChild
            className={cn(
              'mb-1 h-10 w-full justify-start gap-2',
              isProfileActive
                ? 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary'
                : 'text-neutral-500 hover:bg-background hover:text-neutral-dark',
            )}
            type='button'
            variant='ghost'
          >
            <Link onClick={onNavigate} to='/manager/profile'>
              <UserCircle2 className='h-4 w-4' />
              <span>Profile</span>
            </Link>
          </Button>
          <Button
            aria-label='Sign out of your account'
            className='h-10 w-full justify-start gap-2 text-neutral-500 hover:bg-background hover:text-neutral-dark'
            disabled={isLoggingOut}
            onClick={() => {
              onNavigate?.()
              void onLogout()
            }}
            type='button'
            variant='ghost'
          >
            {isLoggingOut ? (
              <Loader2 className='h-4 w-4 animate-spin' />
            ) : (
              <LogOut className='h-4 w-4' />
            )}
            <span>{isLoggingOut ? 'Signing out...' : 'Sign out'}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
