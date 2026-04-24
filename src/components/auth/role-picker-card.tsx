import type { LucideIcon } from 'lucide-react'
import {
  Building2,
  Calculator,
  CheckCircle2,
  ChefHat,
  LayoutDashboard,
  Loader2,
  Lock,
  ShoppingCart,
  UtensilsCrossed,
} from 'lucide-react'

import { getRoleScopeLabel } from '@/components/auth/auth-helpers'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import type { RolePayload } from '@/contracts/rest/auth.contract'
import { cn } from '@/lib/utils'

type RolePickerCardProps = {
  roles: readonly RolePayload[]
  selectedRoleId: string | null
  onSelect: (roleId: string) => void
  onContinue: () => void | Promise<void>
  onLogout: () => void | Promise<void>
  isLoading: boolean
  isSubmitting: boolean
}

const iconByRole: Record<RolePayload['role'], LucideIcon> = {
  CASHIER: Calculator,
  CHEF: ChefHat,
  CUSTOMER: ShoppingCart,
  MANAGER: LayoutDashboard,
  OWNER: Building2,
  WAITER: UtensilsCrossed,
}

export function RolePickerCard({
  roles,
  selectedRoleId,
  onSelect,
  onContinue,
  onLogout,
  isLoading,
  isSubmitting,
}: RolePickerCardProps) {
  return (
    <Card className='w-full max-w-xl rounded-3xl border-border bg-surface/95 shadow-lg'>
      <CardHeader className='space-y-3'>
        <div className='flex items-center justify-between gap-3'>
          <div>
            <CardTitle>Select Your Role</CardTitle>
            <CardDescription>Choose your workspace for this session.</CardDescription>
          </div>
          <Badge variant='secondary'>{roles.length} available</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className='space-y-3'>
            {[1, 2, 3].map((index) => (
              <Skeleton className='h-24 w-full rounded-2xl' key={index} />
            ))}
          </div>
        ) : roles.length > 0 ? (
          <ScrollArea className='max-h-88 pr-2'>
            <RadioGroup onValueChange={onSelect} value={selectedRoleId ?? undefined}>
              {roles.map((role) => {
                const Icon = iconByRole[role.role]
                const isSelected = selectedRoleId === role.roleId
                const itemId = `role-option-${role.roleId}`

                return (
                  <label
                    className={cn(
                      'group flex cursor-pointer items-start gap-4 rounded-2xl border px-4 py-4 transition-colors duration-150 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2',
                      isSelected
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-border bg-background hover:border-primary/40 hover:bg-primary/5',
                    )}
                    htmlFor={itemId}
                    key={role.roleId}
                  >
                    <RadioGroupItem className='mt-1' id={itemId} value={role.roleId} />
                    <div className='flex min-w-0 flex-1 items-start gap-4'>
                      <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                        <Icon className='h-5 w-5' aria-hidden='true' />
                      </div>
                      <div className='min-w-0 flex-1 space-y-2'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <span className='text-sm font-semibold tracking-[0.08em] text-neutral-dark'>
                            {role.role}
                          </span>
                          <Badge variant='outline'>{getRoleScopeLabel(role.role)}</Badge>
                          {isSelected ? <Badge>Selected</Badge> : null}
                        </div>
                        <p className='text-sm text-neutral-500'>
                          {role.contextName ?? 'Continue with your personal account'}
                        </p>
                      </div>
                      {isSelected ? (
                        <CheckCircle2
                          className='mt-1 h-5 w-5 shrink-0 text-primary'
                          aria-hidden='true'
                        />
                      ) : null}
                    </div>
                  </label>
                )
              })}
            </RadioGroup>
          </ScrollArea>
        ) : (
          <div className='flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-background px-6 py-8 text-center'>
            <div className='flex h-12 w-12 items-center justify-center rounded-full bg-muted text-neutral-500'>
              <Lock className='h-5 w-5' aria-hidden='true' />
            </div>
            <div className='space-y-1'>
              <p className='font-medium text-neutral-dark'>No Accessible Roles found.</p>
              <p className='text-sm text-neutral-500'>
                Cauppo cannot establish an active role session without a user-service role payload.
              </p>
            </div>
          </div>
        )}
      </CardContent>
      <CardFooter className='border-t border-border/70 pt-6'>
        {roles.length > 0 ? (
          <Button
            aria-busy={isSubmitting}
            className='h-10 w-full'
            disabled={!selectedRoleId || isLoading || isSubmitting}
            onClick={() => void onContinue()}
            type='button'
          >
            {isSubmitting ? (
              <>
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                Continuing...
              </>
            ) : (
              'Continue to Dashboard'
            )}
          </Button>
        ) : (
          <Button className='h-10 w-full' onClick={() => void onLogout()} type='button'>
            Log Out
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
