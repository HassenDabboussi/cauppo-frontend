import { Navigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { getPrimaryRoleHomePath } from '@/components/auth/auth-helpers'

export function HomePage() {
  const { activeRole, isAuthenticated, isRoleReady, roles } = useAuthSession()
  const primaryRole = activeRole?.selectedRole.role

  if (!isAuthenticated) {
    return <Navigate replace to='/login' />
  }

  if (isAuthenticated && !isRoleReady) {
    return <Navigate replace to='/role-picker' />
  }

  if (primaryRole) {
    return (
      <Navigate
        replace
        to={getPrimaryRoleHomePath([activeRole?.selectedRole ?? roles[0], ...roles])}
      />
    )
  }

  // Fallback for authenticated users without a recognizable role
  return <Navigate replace to='/scanner' />
}
