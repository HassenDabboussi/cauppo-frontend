import { Navigate, useLocation } from 'react-router-dom'

import { AuthShell } from '@/components/auth/auth-shell'
import { LoginForm } from '@/components/auth/login-form'
import { useAppSelector } from '@/store/store'

export function LoginPage() {
  const location = useLocation()
  const tempToken = useAppSelector((state) => state.auth.tempToken)
  const initialMessage = (location.state as { authNotice?: string } | null)?.authNotice ?? null

  if (tempToken) {
    return <Navigate replace to='/role-picker' />
  }

  return (
    <AuthShell description='Sign in to continue' title='Welcome to Cauppo'>
      <LoginForm initialMessage={initialMessage} />
    </AuthShell>
  )
}
