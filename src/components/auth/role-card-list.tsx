import { RoleCard } from '@/components/auth/role-card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import type { RolePayload } from '@/contracts/rest/auth.contract'

type RoleCardListProps = {
  roles: readonly RolePayload[]
  selectedRoleId: string | null
  onSelect: (roleId: string) => void
  isLoading: boolean
}

export function RoleCardList({ roles, selectedRoleId, onSelect, isLoading }: RoleCardListProps) {
  if (isLoading) {
    return (
      <div className='w-full max-w-sm space-y-3'>
        {[1, 2, 3].map((index) => (
          <Skeleton className='h-16 w-full rounded-lg' key={index} />
        ))}
      </div>
    )
  }

  const customerRoles = roles.filter((role) => role.role === 'CUSTOMER')
  const workRoles = roles.filter((role) => role.role !== 'CUSTOMER')

  return (
    <div className='w-full max-w-sm space-y-3'>
      <div className='flex items-center justify-between'>
        <Badge variant='secondary'>Available Roles</Badge>
        <span className='text-xs text-neutral-500'>{roles.length} active</span>
      </div>
      <ScrollArea className='max-h-[24rem] pr-3'>
        <div className='space-y-3'>
          {customerRoles.map((role, index) => (
            <RoleCard
              index={index}
              key={role.roleId}
              onSelect={onSelect}
              role={role}
              selected={selectedRoleId === role.roleId}
            />
          ))}

          {customerRoles.length > 0 && workRoles.length > 0 ? (
            <div className='relative my-2'>
              <div className='absolute inset-0 flex items-center'>
                <Separator />
              </div>
              <div className='relative flex justify-center text-xs'>
                <span className='bg-background px-2 text-neutral-500'>Work roles</span>
              </div>
            </div>
          ) : null}

          {workRoles.map((role, index) => (
            <RoleCard
              index={customerRoles.length + index}
              key={role.roleId}
              onSelect={onSelect}
              role={role}
              selected={selectedRoleId === role.roleId}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
