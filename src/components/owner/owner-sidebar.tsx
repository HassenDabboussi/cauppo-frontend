import type { LucideIcon } from 'lucide-react'
import { ChartColumnBig, Crown, LayoutDashboard, Loader2, LogOut } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { getInitials } from '@/components/manager/manager-dashboard-helpers'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type OwnerSidebarProps = {
  ownerName: string
  onLogout: () => void | Promise<void>
  onNavigate?: () => void
  isLoggingOut?: boolean
}

type SidebarLinkItem = {
  icon: LucideIcon
  label: string
  to: string
  active: boolean
}

function SidebarNavItem({ item, onNavigate }: { item: SidebarLinkItem; onNavigate?: () => void }) {
  const Icon = item.icon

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

export function OwnerSidebar({
  ownerName,
  onLogout,
  onNavigate,
  isLoggingOut = false,
}: OwnerSidebarProps) {
  const location = useLocation()

  const isOverviewActive = location.pathname === '/owner/overview' && location.hash !== '#analytics'
  const isAnalyticsActive =
    location.pathname === '/owner/overview' && location.hash === '#analytics'

  const items: SidebarLinkItem[] = [
    {
      active: isOverviewActive,
      icon: LayoutDashboard,
      label: 'Portfolio Overview',
      to: '/owner/overview',
    },
    {
      active: isAnalyticsActive,
      icon: ChartColumnBig,
      label: 'Analytics',
      to: '/owner/overview#analytics',
    },
  ]

  return (
    <div className='flex h-full w-full flex-col'>
      <div className='flex h-20 items-center gap-3 border-b border-neutral-200 px-4'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
          <Crown className='h-5 w-5' />
        </div>
        <div className='min-w-0'>
          <p className='max-w-30 truncate text-sm font-semibold text-neutral-dark'>{ownerName}</p>
          <p className='text-xs text-neutral-500'>Owner portfolio</p>
        </div>
      </div>

      <nav aria-label='Owner navigation' className='flex-1 space-y-0.5 overflow-y-auto px-2 py-4'>
        {items.map((item) => (
          <SidebarNavItem item={item} key={item.label} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className='border-t border-neutral-200 p-4'>
        <div className='mb-3 flex items-center gap-3'>
          <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary'>
            {getInitials(ownerName)}
          </div>
          <div className='min-w-0'>
            <p className='max-w-30 truncate text-xs font-medium text-neutral-dark'>{ownerName}</p>
            <p className='text-[10px] text-neutral-500'>Portfolio access</p>
          </div>
        </div>

        <Button
          aria-label='Sign out of your account'
          className='w-full justify-start gap-2 text-neutral-500 hover:bg-background hover:text-neutral-dark'
          disabled={isLoggingOut}
          onClick={() => {
            onNavigate?.()
            void onLogout()
          }}
          type='button'
          variant='ghost'
        >
          {isLoggingOut ? <Loader2 className='h-4 w-4 animate-spin' /> : <LogOut className='h-4 w-4' />}
          <span>{isLoggingOut ? 'Signing out...' : 'Sign out'}</span>
        </Button>
      </div>
    </div>
  )
}
