import { useLocation } from 'react-router-dom'

import { AuthShell } from '@/components/auth/auth-shell'
import { RegisterForm } from '@/components/auth/register-form'
import type { AuthRouteLocationState } from '@/types/auth'

export function RegisterPage() {
  const location = useLocation()
  const routeState = location.state as AuthRouteLocationState | null
  const isInvitationContinuation = Boolean(routeState?.returnToPath?.startsWith('/invitation/'))

  return (
    <AuthShell
      description={
        isInvitationContinuation
          ? 'Complete your invited account setup here. Cauppo signs you in directly and returns you to the invitation to finish onboarding.'
          : 'Create your Cauppo account here. New self-service accounts start with default CUSTOMER access, then return to sign in on /login.'
      }
      title='Create your Cauppo account'
    >
      <RegisterForm />
    </AuthShell>
  )
}
