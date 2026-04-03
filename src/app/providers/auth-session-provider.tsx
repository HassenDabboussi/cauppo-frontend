import { Loader2 } from 'lucide-react'
import { type PropsWithChildren, createContext, useContext, useEffect, useRef, useState } from 'react'

import { isUnauthorizedOrForbiddenApiError } from '@/components/auth/auth-helpers'
import type { AuthRole } from '@/contracts/rest/auth.contract'
import { clearAuthSession, loadAuthSession, saveAuthSession } from '@/lib/auth-storage'
import { useMyRolesQuery, useRefreshMutation } from '@/services/api/auth-api'
import { type RolePayload, clearCredentials, setCredentials } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

type AuthSessionContextValue = {
  token: string | null
  tempToken: string | null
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
  const tempToken = useAppSelector((state) => state.auth.tempToken)
  const roles = useAppSelector((state) => state.auth.roles)
  const user = useAppSelector((state) => state.auth.user)
  const isInitialized = useAppSelector((state) => state.auth.isInitialized)
  const [refresh] = useRefreshMutation()
  const [isRestoring, setIsRestoring] = useState(false)
  const hasMountedRef = useRef(false)
  const { data, error, isError } = useMyRolesQuery(undefined, {
    refetchOnFocus: true,
    refetchOnReconnect: true,
    skip: !token || isRestoring,
  })

  useEffect(() => {
    if (hasMountedRef.current) {
      return
    }

    hasMountedRef.current = true

    const storedRefreshToken = loadAuthSession()

    if (!storedRefreshToken) {
      clearAuthSession()
      dispatch(clearCredentials())
      return
    }

    let isActive = true

    setIsRestoring(true)

    void refresh({ refreshToken: storedRefreshToken })
      .unwrap()
      .then((result) => {
        if (!isActive) {
          return
        }

        saveAuthSession(result.refreshToken)
        dispatch(
          setCredentials({
            token: result.accessToken,
            roles: [],
            user: null,
            refreshToken: result.refreshToken,
          }),
        )
      })
      .catch(() => {
        if (!isActive) {
          return
        }

        clearAuthSession()
        dispatch(clearCredentials())
      })
      .finally(() => {
        if (isActive) {
          setIsRestoring(false)
        }
      })

    return () => {
      isActive = false
    }
  }, [])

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

    clearAuthSession()
    dispatch(clearCredentials())
  }, [dispatch, error, isError, token])

  const hasRole = (role: AuthRole) =>
    roles.some((entry) => entry.role.toUpperCase() === role.toUpperCase())
  const primaryRoleLabel = roles[0]?.contextName ?? roles[0]?.role ?? 'Guest Session'

  if (isRestoring) {
    return (
      <div
        aria-label='Restoring your session, please wait.'
        aria-live='polite'
        className='flex min-h-screen flex-col items-center justify-center gap-4 bg-background'
        role='status'
      >
        <span className='text-2xl font-bold text-primary'>Cauppo</span>
        <Loader2 className='h-8 w-8 animate-spin text-primary' />
      </div>
    )
  }

  return (
    <AuthSessionContext.Provider
      value={{
        token,
        tempToken,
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
