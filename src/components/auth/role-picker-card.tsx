import {
  Loader2,
} from 'lucide-react'

import { getRoleScopeLabel } from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Separator } from '@/components/ui/separator'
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
  firstName?: string | null
  notice?: {
    title: string
    description: string
  } | null
}

const scopeOrder = ['Personal', 'Restaurant', 'Organization'] as const

function getScopeGroupLabel(scopeBadge: ReturnType<typeof getRoleScopeLabel>) {
  switch (scopeBadge) {
    case 'Personal':
      return 'Personal scope'
    case 'Organization':
      return 'Organization scope'
    default:
      return 'Restaurant scope'
  }
}

function getFallbackContextCopy(role: RolePayload['role']) {
  if (role === 'CUSTOMER') {
    return 'Personal account'
  }

  return 'Assigned workspace'
}

export function RolePickerCard({
  roles,
  selectedRoleId,
  onSelect,
  onContinue,
  onLogout,
  isLoading,
  isSubmitting,
  firstName,
  notice,
}: RolePickerCardProps) {
  const groupedRoles = scopeOrder
    .map((scopeBadge) => ({
      scopeBadge,
      scopeLabel: getScopeGroupLabel(scopeBadge),
      roles: roles.filter((role) => getRoleScopeLabel(role.role) === scopeBadge),
    }))
    .filter((group) => group.roles.length > 0)

  return (
    <Card className='w-full max-w-xl rounded-3xl border-border bg-surface/95 shadow-lg'>
      <CardHeader className='space-y-3 p-6 sm:p-8'>
        <div className='space-y-2 text-center sm:text-left'>
          <Badge className='w-fit border-primary/20 bg-primary/10 text-primary' variant='secondary'>
            Multi-role access
          </Badge>
          <CardTitle className='text-xl font-semibold text-neutral-dark'>
            {firstName ? `Welcome back, ${firstName}` : 'Choose your workspace'}
          </CardTitle>
          <CardDescription className='text-sm leading-relaxed text-muted-foreground'>
            Select the role and scope you want Cauppo to use for this session.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className='space-y-4 px-6 pb-6 sm:px-8 sm:pb-8'>
        {notice ? (
          <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
            <AlertTitle>{notice.title}</AlertTitle>
            <AlertDescription>{notice.description}</AlertDescription>
          </Alert>
        ) : null}

        {isLoading ? (
          <div aria-busy='true' aria-live='polite' className='space-y-3'>
            {[1, 2, 3].map((index) => (
              <Skeleton className='h-24 w-full rounded-2xl' key={index} />
            ))}
          </div>
        ) : (
          <ScrollArea className='max-h-88 pr-1'>
            <RadioGroup onValueChange={onSelect} value={selectedRoleId ?? undefined}>
              <div className='space-y-3'>
                {groupedRoles.map((group, groupIndex) => (
                  <div className='space-y-3' key={group.scopeBadge}>
                    {groupIndex > 0 ? <Separator className='my-1' /> : null}
                    <p className='text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground'>
                      {group.scopeLabel}
                    </p>

                    {group.roles.map((role) => {
                      const isSelected = selectedRoleId === role.roleId
                      const itemId = `role-option-${role.roleId}`

                      return (
                        <label
                          className={cn(
                            'group flex min-h-11 cursor-pointer items-start gap-4 rounded-2xl border px-4 py-4 transition-colors duration-150 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 active:scale-[0.99] motion-reduce:transform-none',
                            isSelected
                              ? 'border-primary bg-primary/5 shadow-sm hover:bg-primary/10'
                              : 'border-border bg-background hover:border-primary/40 hover:bg-primary/5',
                          )}
                          htmlFor={itemId}
                          key={role.roleId}
                        >
                          <RadioGroupItem className='mt-1' id={itemId} value={role.roleId} />

                          <div className='min-w-0 flex-1 space-y-2'>
                            <div className='flex flex-wrap items-center gap-2'>
                              <span className='text-sm font-semibold tracking-[0.08em] text-neutral-dark'>
                                {role.role}
                              </span>
                              <Badge variant='outline'>{group.scopeBadge}</Badge>
                              {isSelected ? <Badge>Selected</Badge> : null}
                            </div>

                            <p className='text-sm text-muted-foreground'>
                              {role.contextName ?? getFallbackContextCopy(role.role)}
                            </p>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                ))}
              </div>
            </RadioGroup>
          </ScrollArea>
        )}
      </CardContent>
      <CardFooter className='flex flex-col gap-3 border-t border-border/70 px-6 pt-6 sm:px-8'>
        <Button
          aria-busy={isSubmitting}
          className='h-11 w-full active:scale-[0.98] motion-reduce:transform-none'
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
            'Continue'
          )}
        </Button>

        <Button
          className='h-11 w-full active:scale-[0.98] motion-reduce:transform-none'
          onClick={() => void onLogout()}
          type='button'
          variant='outline'
        >
          Log out
        </Button>
      </CardFooter>
    </Card>
  )
}
