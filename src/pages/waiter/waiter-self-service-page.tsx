import { ArrowRightLeft, Coffee } from 'lucide-react'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { Button } from '@/components/ui/button'
import { useRoleSwitch } from '@/hooks/use-role-switch'

export function WaiterSelfServicePage() {
  const { activeRole } = useAuthSession()
  const { isSwitchingRole, switchRole } = useRoleSwitch()

  const restaurantName = activeRole?.selectedRole.contextName ?? 'your restaurant'

  return (
    <div className='flex min-h-[60vh] flex-col items-center justify-center text-center'>
      <div className='mx-auto max-w-md space-y-6'>
        <div className='mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-100'>
          <Coffee className='h-10 w-10 text-amber-600' />
        </div>

        <div className='space-y-2'>
          <h1 className='text-2xl font-bold tracking-tight text-neutral-dark'>
            Self-Service Mode Active
          </h1>
          <p className='text-sm leading-relaxed text-neutral-500'>
            {restaurantName} is currently operating in self-service mode. Customers place and
            collect their own orders without waiter assistance.
          </p>
          <p className='text-sm leading-relaxed text-neutral-400'>
            If you believe this is an error, please contact your restaurant manager to switch the
            service mode back to Waiter Service.
          </p>
        </div>

        <Button
          className='gap-2'
          disabled={isSwitchingRole}
          onClick={() => switchRole()}
          variant='outline'
        >
          <ArrowRightLeft className='h-4 w-4' />
          {isSwitchingRole ? 'Switching role...' : 'Switch to another role'}
        </Button>
      </div>
    </div>
  )
}
