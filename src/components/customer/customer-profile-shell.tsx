import {
  Clock3,
  LogOut,
  MessageSquareText,
  ReceiptText,
  ScanLine,
  Star,
  UserRound,
} from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  useGetCustomerActiveOrderQuery,
  useGetCustomerProfileQuery,
} from '@/services/api/customer-api'
import { useCustomerSessionExit } from '@/hooks/use-customer-session-exit'

const tabs = [
  {
    icon: Clock3,
    label: 'Live Now',
    to: '/profile/active-orders',
  },
  {
    icon: ReceiptText,
    label: 'Order History',
    to: '/profile/orders',
  },
  {
    icon: Star,
    label: 'Feedbacks',
    to: '/profile/feedbacks',
  },
  {
    icon: UserRound,
    label: 'Account',
    to: '/profile/account',
  },
] as const

const getInitials = (value: string) => {
  const words = value
    .split(' ')
    .map((part) => part.trim())
    .filter(Boolean)

  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

export function CustomerProfileShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const { data: profile } = useGetCustomerProfileQuery()
  const { data: activeOrder } = useGetCustomerActiveOrderQuery(undefined)
  const { activeWorkspace, exitDialog, isExiting, requestLogout, requestScanToOrder } =
    useCustomerSessionExit()
  const displayName = profile?.name?.trim() || profile?.username?.trim() || 'Customer'
  const activeOrderCount = activeOrder?.order ? 1 : 0
  const initials = getInitials(displayName)

  return (
    <div className='min-h-screen bg-background pb-8'>
      <header className='border-b border-neutral-200 bg-[radial-gradient(circle_at_top_left,rgba(107,123,60,0.2),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(245,248,239,0.92))]'>
        <div className='mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pb-5 pt-8 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex items-center gap-4'>
            <Avatar className='size-16 border-4 border-white shadow-md'>
              <AvatarFallback className='bg-primary/15 text-lg font-semibold text-primary'>
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className='text-xs font-semibold uppercase tracking-[0.22em] text-primary'>
                Customer Hub
              </p>
              <h1 className='text-2xl font-semibold text-neutral-dark'>{displayName}</h1>
              <p className='mt-1 text-sm text-neutral-500'>
                Live orders, history, feedbacks, and account for {displayName}.
              </p>
              <p className='text-xs text-neutral-400'>{profile?.email ?? 'Loading account...'}</p>
            </div>
          </div>
          <div className='flex flex-wrap gap-2'>
            {activeWorkspace ? (
              <Button
                onClick={() =>
                  navigate(`/table/${activeWorkspace.tableId}/menu`, { replace: true })
                }
                size='sm'
                type='button'
                variant='outline'
              >
                Back to table {activeWorkspace.tableNumber ?? ''}
              </Button>
            ) : null}
            <Button onClick={requestScanToOrder} size='sm' type='button'>
              <ScanLine aria-hidden='true' className='size-4' />
              Scan to Order
            </Button>
            <Button onClick={requestLogout} size='sm' type='button' variant='outline'>
              <LogOut aria-hidden='true' className='size-4' />
              {isExiting ? 'Leaving...' : 'Log out'}
            </Button>
          </div>
        </div>
        <nav className='mx-auto flex w-full max-w-3xl overflow-x-auto px-2'>
          {tabs.map(({ icon: Icon, label, to }) => {
            const isActive =
              location.pathname === to ||
              (to === '/profile/active-orders' && location.pathname === '/profile')

            return (
              <NavLink
                className={cn(
                  'flex min-w-0 flex-1 items-center justify-center gap-2 border-b-2 px-3 py-3 text-sm font-medium',
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-neutral-500 hover:text-neutral-dark',
                )}
                key={to}
                to={to}
              >
                <Icon aria-hidden='true' className='size-4' />
                <span>{label}</span>
                {to === '/profile/active-orders' && activeOrderCount > 0 ? (
                  <span className='rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold text-white'>
                    {activeOrderCount}
                  </span>
                ) : null}
              </NavLink>
            )
          })}
        </nav>
      </header>

      <main className='mx-auto w-full max-w-3xl px-4 py-6'>
        <Outlet />
      </main>
      {exitDialog}
    </div>
  )
}
