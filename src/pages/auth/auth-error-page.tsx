import { useLocation } from 'react-router-dom'

import { AuthErrorShell } from '@/components/auth/auth-error-shell'
import { AuthShell } from '@/components/auth/auth-shell'

type AuthErrorLocationState = {
  title?: string
  description?: string
}

export function AuthErrorPage() {
  const location = useLocation()
  const state = (location.state as AuthErrorLocationState | null) ?? null

  return (
    <AuthShell
      description='Cauppo stopped before trusting an invalid session.'
      title='Session Invalid'
    >
      <AuthErrorShell
        description={
          state?.description ??
          'Secure session identifier inside token not found. Please log in again.'
        }
        title={state?.title ?? 'Authentication Failed'}
      />
    </AuthShell>
  )
}
