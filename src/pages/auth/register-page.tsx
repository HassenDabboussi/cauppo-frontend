import { Navigate } from 'react-router-dom'

import { getPrimaryRoleHomePath } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { RegisterForm } from '@/components/auth/register-form'
import { useAppSelector } from '@/store/store'

export function RegisterPage() {
  const token = useAppSelector((state) => state.auth.token)
  const tempToken = useAppSelector((state) => state.auth.tempToken)
  const roles = useAppSelector((state) => state.auth.roles)

  if (tempToken) {
    return <Navigate replace to='/role-picker' />
  }

  if (token) {
    return <Navigate replace to={getPrimaryRoleHomePath(roles)} />
  }

  return (
    <AuthShell description='Create your account to get started' title='Create your account'>
      <RegisterForm />
    </AuthShell>
  )
}
