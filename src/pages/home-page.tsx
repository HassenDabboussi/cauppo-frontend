import { ArrowRight, QrCode, ShieldCheck } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { getPrimaryRoleHomePath } from '@/components/auth/auth-helpers'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRoleSwitch } from '@/hooks/use-role-switch'

export function HomePage() {
  const { activeRole, isAuthenticated, isRoleReady, roles } = useAuthSession()
  const { isSwitchingRole, switchRole } = useRoleSwitch()
  const primaryRole = activeRole?.selectedRole.role

  if (isAuthenticated && !isRoleReady) {
    return <Navigate replace to='/role-picker' />
  }

  if (!isAuthenticated) {
    return <Navigate replace to='/login' />
  }

  if (primaryRole === 'MANAGER' || primaryRole === 'OWNER' || primaryRole === 'WAITER' || primaryRole === 'CHEF' || primaryRole === 'CASHIER') {
    return (
      <Navigate
        replace
        to={getPrimaryRoleHomePath([activeRole?.selectedRole ?? roles[0], ...roles])}
      />
    )
  }

  return (
    <div className='min-h-screen bg-background px-4 py-8'>
      <div className='mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center'>
        <Card className='w-full rounded-lg border-border bg-surface shadow-sm'>
          <CardHeader className='space-y-3'>
            <div className='flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
              {primaryRole === 'CUSTOMER' ? (
                <QrCode className='h-7 w-7' />
              ) : (
                <ShieldCheck className='h-7 w-7' />
              )}
            </div>
            <CardTitle className='text-2xl font-semibold text-neutral-dark'>
              {primaryRole === 'CUSTOMER'
                ? 'Scan a table QR to continue'
                : 'Role home arrives in a later sprint'}
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-4 text-sm text-neutral-500'>
            <p>
              {primaryRole === 'CUSTOMER'
                ? 'You are signed in, but Cauppo still needs a table context before it can open the customer ordering flow.'
                : 'This role authenticates successfully in Sprint 8, but its home view still falls back to the shared root until the staff portal ships.'}
            </p>
            <div className='flex flex-col gap-3 sm:flex-row'>
              <Button
                className='h-10 flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90'
                disabled={isSwitchingRole}
                onClick={() => void switchRole()}
                type='button'
              >
                <span>{isSwitchingRole ? 'Switching role...' : 'Switch Role'}</span>
                <ArrowRight className='h-4 w-4' />
              </Button>
              <Button asChild className='h-10 flex-1' variant='outline'>
                <Link to='/login'>Return to Login</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
