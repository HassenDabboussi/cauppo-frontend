import { type PropsWithChildren, createContext, useContext, useEffect } from 'react'

import { isUnauthorizedOrForbiddenApiError } from '@/components/auth/auth-helpers'
import type { AuthRole } from '@/contracts/rest/auth.contract'
import { useMyRolesQuery } from '@/services/api/auth-api'
import { type RolePayload, clearCredentials, setCredentials } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

type AuthSessionContextValue = {
  token: string | null
  roles: RolePayload[]
  userName: string | null
  isInitialized: boolean
  isAuthenticated: boolean
  primaryRoleLabel: string
  hasRole: (role: AuthRole) => boolean
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null)

export function AuthSessionProvider({ children }: PropsWithChildren) {
  const dispatch = useAppDispatch()
  const token = useAppSelector((state) => state.auth.token)
  const roles = useAppSelector((state) => state.auth.roles)
  const user = useAppSelector((state) => state.auth.user)
  const isInitialized = useAppSelector((state) => state.auth.isInitialized)
  const { data, error, isError } = useMyRolesQuery(undefined, {
    refetchOnFocus: true,
    refetchOnReconnect: true,
    skip: !token,
  })

  useEffect(() => {
    if (!isInitialized) {
      dispatch(clearCredentials())
    }
  }, [dispatch, isInitialized])

  useEffect(() => {
    if (!token || !data) {
      return
    }

    const activeRoles = data.roles
      .filter((role) => role.isActive)
      .map(({ contextId, contextName, role, roleId }) => ({
        contextId,
        contextName,
        role,
        roleId,
      }))
    const nextRoles = [
      data.currentRole,
      ...activeRoles.filter((role) => role.roleId !== data.currentRole.roleId),
    ]

    dispatch(
      setCredentials({
        token,
        roles: nextRoles,
      }),
    )
  }, [data, dispatch, token])

  useEffect(() => {
    if (!token || !isError || !isUnauthorizedOrForbiddenApiError(error)) {
      return
    }

    dispatch(clearCredentials())
  }, [dispatch, error, isError, token])

  const hasRole = (role: AuthRole) =>
    roles.some((entry) => entry.role.toUpperCase() === role.toUpperCase())
  const primaryRoleLabel = roles[0]?.contextName ?? roles[0]?.role ?? 'Guest Session'

  return (
    <AuthSessionContext.Provider
      value={{
        token,
        roles,
        userName: user?.name ?? null,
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
