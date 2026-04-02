import type { KeyboardEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  Building2,
  Calculator,
  CheckCircle2,
  ChefHat,
  LayoutDashboard,
  ShoppingCart,
  UtensilsCrossed,
} from 'lucide-react'

import type { RolePayload } from '@/contracts/rest/auth.contract'
import { getRoleScopeLabel } from '@/components/auth/auth-helpers'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type RoleCardProps = {
  role: RolePayload
  selected: boolean
  onSelect: (roleId: string) => void
  index: number
}

const iconByRole: Record<RolePayload['role'], LucideIcon> = {
  CASHIER: Calculator,
  CHEF: ChefHat,
  CUSTOMER: ShoppingCart,
  MANAGER: LayoutDashboard,
  OWNER: Building2,
  WAITER: UtensilsCrossed,
}

export function RoleCard({ role, selected, onSelect, index }: RoleCardProps) {
  const Icon = iconByRole[role.role]

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(role.roleId)
    }
  }

  return (
    <Card
      aria-label={`Select ${role.role} role${role.contextName ? ` at ${role.contextName}` : ''}`}
      aria-pressed={selected}
      className={cn(
        'cursor-pointer rounded-lg border-2 border-transparent bg-surface p-4 motion-safe:transition-all motion-safe:duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        selected
          ? 'border-primary bg-primary/5 motion-safe:scale-[1.01]'
          : 'hover:border-primary/40 active:motion-safe:scale-[0.98]',
      )}
      onClick={() => onSelect(role.roleId)}
      onKeyDown={handleKeyDown}
      role='button'
      style={{ transitionDelay: `${index * 50}ms` }}
      tabIndex={0}
    >
      <div className='flex items-center gap-4'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
          <Icon className='h-5 w-5' aria-hidden='true' />
        </div>
        <div className='min-w-0 flex-1 space-y-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <p className='text-sm font-medium uppercase tracking-[0.12em] text-neutral-dark'>{role.role}</p>
            <Badge variant='outline'>{getRoleScopeLabel(role.role)}</Badge>
          </div>
          <p className='truncate text-xs text-neutral-500'>
            {role.contextName ?? 'Continue with your personal account'}
          </p>
        </div>
        {selected ? <CheckCircle2 className='h-5 w-5 text-primary' aria-hidden='true' /> : null}
      </div>
    </Card>
  )
}