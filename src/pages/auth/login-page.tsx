import { Navigate, useLocation } from 'react-router-dom'

import { AuthShell } from '@/components/auth/auth-shell'
import { getPrimaryRoleHomePath } from '@/components/auth/auth-helpers'
import { LoginForm } from '@/components/auth/login-form'
import { useAppSelector } from '@/store/store'

export function LoginPage() {
  const location = useLocation()
  const token = useAppSelector((state) => state.auth.token)
  const tempToken = useAppSelector((state) => state.auth.tempToken)
  const roles = useAppSelector((state) => state.auth.roles)
  const initialMessage = (location.state as { authNotice?: string } | null)?.authNotice ?? null

  if (tempToken) {
    return <Navigate replace to='/role-picker' />
  }

  if (token) {
    return <Navigate replace to={getPrimaryRoleHomePath(roles)} />
  }

  return (
    <AuthShell description='Sign in to continue' title='Welcome to Cauppo'>
      <LoginForm initialMessage={initialMessage} />
    </AuthShell>
  )
}