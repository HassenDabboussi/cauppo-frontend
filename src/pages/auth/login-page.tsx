import { useLocation } from 'react-router-dom'

import { getAuthRouteNotice } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { LoginForm } from '@/components/auth/login-form'
import type { AuthRouteLocationState } from '@/types/auth'

export function LoginPage() {
  const location = useLocation()
  const routeState = location.state as AuthRouteLocationState | null
  const initialNotice = getAuthRouteNotice(routeState)

  return (
    <AuthShell
      description='Sign in with your Cauppo email and password here. Recovery and any approved provider continuation stay secondary on this page.'
      title='Welcome back'
    >
      <LoginForm initialNotice={initialNotice} />
    </AuthShell>
  )
}
