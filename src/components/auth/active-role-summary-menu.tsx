import { ArrowRightLeft, Loader2, LogOut } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type ActiveRoleSummaryMenuProps = {
  contextName: string | null
  roleLabel: string
  userName: string
  isLoggingOut: boolean
  isSwitchingRole: boolean
  onLogout: () => void | Promise<void>
  onSwitchRole: () => void | Promise<void>
}

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

export function ActiveRoleSummaryMenu({
  contextName,
  roleLabel,
  userName,
  isLoggingOut,
  isSwitchingRole,
  onLogout,
  onSwitchRole,
}: ActiveRoleSummaryMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className='h-auto gap-3 rounded-2xl border-border bg-surface/90 px-3 py-2 text-left hover:bg-surface'
          variant='outline'
        >
          <Avatar className='h-10 w-10'>
            <AvatarFallback>{getInitials(userName)}</AvatarFallback>
          </Avatar>
          <span className='hidden min-w-0 flex-1 sm:block'>
            <span className='block truncate text-sm font-semibold text-neutral-dark'>
              {userName}
            </span>
            <span className='flex flex-wrap items-center gap-2 text-xs text-neutral-500'>
              <Badge variant='secondary'>{roleLabel}</Badge>
              <span className='truncate'>{contextName ?? 'Personal session'}</span>
            </span>
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuLabel className='space-y-1 px-3 py-2'>
          <p className='truncate text-sm font-semibold text-neutral-dark'>{userName}</p>
          <p className='truncate text-xs text-neutral-500'>{contextName ?? 'Personal session'}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isLoggingOut || isSwitchingRole}
          onClick={() => void onSwitchRole()}
        >
          {isSwitchingRole ? (
            <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          ) : (
            <ArrowRightLeft className='h-4 w-4' aria-hidden='true' />
          )}
          <span>{isSwitchingRole ? 'Switching role...' : 'Switch Role'}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className='text-destructive focus:bg-destructive/10 focus:text-destructive'
          disabled={isLoggingOut || isSwitchingRole}
          onClick={() => void onLogout()}
        >
          {isLoggingOut ? (
            <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          ) : (
            <LogOut className='h-4 w-4' aria-hidden='true' />
          )}
          <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
