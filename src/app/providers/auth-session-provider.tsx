import { createContext, type PropsWithChildren, useContext, useEffect } from 'react'

import { clearCredentials, type RolePayload } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

type AuthSessionContextValue = {
  token: string | null
  roles: RolePayload[]
  isInitialized: boolean
  isAuthenticated: boolean
  primaryRoleLabel: string
  hasRole: (role: string) => boolean
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null)

export function AuthSessionProvider({ children }: PropsWithChildren) {
  const dispatch = useAppDispatch()
  const token = useAppSelector((state) => state.auth.token)
  const roles = useAppSelector((state) => state.auth.roles)
  const isInitialized = useAppSelector((state) => state.auth.isInitialized)

  useEffect(() => {
    if (!isInitialized) {
      dispatch(clearCredentials())
    }
  }, [dispatch, isInitialized])

  const hasRole = (role: string) => roles.some((entry) => entry.role.toUpperCase() === role.toUpperCase())
  const primaryRoleLabel = roles[0]?.contextName ?? roles[0]?.role ?? 'Guest Session'

  return (
    <AuthSessionContext.Provider
      value={{
        token,
        roles,
        isAuthenticated: Boolean(token),
        isInitialized,
        primaryRoleLabel,
        hasRole,
      }}
    >
      {children}
    </AuthSessionContext.Provider>
  )
}

export function useAuthSession() {
  const context = useContext(AuthSessionContext)

  if (!context) {
    throw new Error('useAuthSession must be used within an AuthSessionProvider')
  }

  return context
}