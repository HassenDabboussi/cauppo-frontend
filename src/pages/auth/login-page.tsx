import { Navigate, useLocation } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { getRoleHomePath } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { LoginForm } from '@/components/auth/login-form'

export function LoginPage() {
  const location = useLocation()
  const { activeRole, isAuthenticated, isRoleReady } = useAuthSession()
  const initialMessage = (location.state as { authNotice?: string } | null)?.authNotice ?? null

  if (isAuthenticated && !isRoleReady) {
    return <Navigate replace to='/role-picker' />
  }

  if (isRoleReady) {
    return <Navigate replace to={getRoleHomePath(activeRole?.selectedRole.role)} />
  }

  return (
    <AuthShell description='Sign in to continue' title='Welcome to Cauppo'>
      <LoginForm initialMessage={initialMessage} />
    </AuthShell>
  )
}
