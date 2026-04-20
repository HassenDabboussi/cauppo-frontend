import { Navigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { getPrimaryRoleHomePath } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { RegisterForm } from '@/components/auth/register-form'

export function RegisterPage() {
  const { activeRole, isAuthenticated, isRoleReady, roles } = useAuthSession()

  if (isAuthenticated && !isRoleReady) {
    return <Navigate replace to='/role-picker' />
  }

  if (activeRole) {
    return <Navigate replace to={getPrimaryRoleHomePath([activeRole.selectedRole, ...roles])} />
  }

  return (
    <AuthShell description='Create your account to get started' title='Create your account'>
      <RegisterForm />
    </AuthShell>
  )
}
