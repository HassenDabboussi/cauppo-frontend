import { Loader2 } from 'lucide-react'
import { type PropsWithChildren, createContext, useContext, useEffect, useRef, useState } from 'react'

import type { AuthRole } from '@/contracts/rest/auth.contract'
import { clearAuthSession, loadAuthSession, saveAuthSession } from '@/lib/auth-storage'
import { activeRoleRecoveryState } from '@/lib/auth-recovery'
import {
  useActiveRoleRefreshMutation,
} from '@/services/api/auth-api'
import { refreshPkceTokenSet } from '@/services/auth/zitadel-auth'
import type { StoredAuthSession } from '@/types/auth'
import {
  clearCredentials,
  markAuthInitialized,
  setActiveRole,
  setAuthenticatedSession,
  setRecoveryState,
  type RolePayload,
} from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

type MyRolesHydrationGuardInput = {
  isRestoring: boolean
  rolesLength: number
  token: string | null
}

type MyRolesHydrationError = {
  code?: string
  message?: string
  status?: number
} | null

type MyRolesErrorGuardInput = {
  error: MyRolesHydrationError
  isError: boolean
  shouldHydrateRoles: boolean
  token: string | null
}

export const shouldHydrateMyRolesQuery = ({
  isRestoring,
  rolesLength,
  token,
}: MyRolesHydrationGuardInput) => !isRestoring && rolesLength === 0 && Boolean(token)

export const shouldClearSessionFromMyRolesError = ({
  error,
  isError,
  shouldHydrateRoles,
  token,
}: MyRolesErrorGuardInput) =>
  Boolean(
    isError &&
      shouldHydrateRoles &&
      token &&
      (error?.status === 401 || error?.code === 'HTTP_401'),
  )

type AuthSessionContextValue = {
  tokenSet: StoredAuthSession['tokenSet'] | null
  binding: StoredAuthSession['binding'] | null
  roles: RolePayload[]
  activeRole: StoredAuthSession['activeRole'] | null
  recovery: ReturnType<typeof activeRoleRecoveryState> | null
  accessToken: string | null
  idToken: string | null
  userName: string | null
  isInitialized: boolean
  isAuthenticated: boolean
  isRoleReady: boolean
  primaryRoleLabel: string
  hasRole: (role: AuthRole) => boolean
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null)

export function AuthSessionProvider({ children }: PropsWithChildren) {
  const dispatch = useAppDispatch()
  const tokenSet = useAppSelector((state) => state.auth.tokenSet)
  const binding = useAppSelector((state) => state.auth.binding)
  const roles = useAppSelector((state) => state.auth.roles)
  const activeRole = useAppSelector((state) => state.auth.activeRole)
  const user = useAppSelector((state) => state.auth.user)
  const recovery = useAppSelector((state) => state.auth.recovery)
  const isInitialized = useAppSelector((state) => state.auth.isInitialized)
  const [refreshActiveRole] = useActiveRoleRefreshMutation()
  const [isRestoring, setIsRestoring] = useState(false)
  const hasMountedRef = useRef(false)

  useEffect(() => {
    if (hasMountedRef.current) {
      return
    }

    hasMountedRef.current = true

    const storedSession = loadAuthSession()

    if (!storedSession) {
      clearAuthSession()
      dispatch(markAuthInitialized())
      return
    }

    let isActive = true

    setIsRestoring(true)

    void refreshPkceTokenSet(storedSession.tokenSet.refreshToken)
      .then(async (result) => {
        if (!isActive) {
          return
        }

        dispatch(
          setAuthenticatedSession({
            tokenSet: result.tokenSet,
            binding: result.binding,
            roles: storedSession.roles,
            user: storedSession.user,
            activeRole: storedSession.activeRole,
          }),
        )

        if (!storedSession.activeRole) {
          return
        }

        try {
          const refreshResult = await refreshActiveRole({
            sid: result.binding.sid,
            clientId: result.binding.clientId,
            authTime: result.binding.authTime,
            sessionExpiresAt: result.binding.sessionExpiresAt,
            refreshExpiresAt: result.binding.refreshExpiresAt,
          }).unwrap()

          const refreshedActiveRole = {
            ...storedSession.activeRole,
            activeRoleSessionRef: refreshResult.activeRoleSessionRef,
          }

          dispatch(
            setActiveRole({
              activeRole: refreshedActiveRole,
            }),
          )
        } catch {
          if (!isActive) {
            return
          }

          dispatch(
            setAuthenticatedSession({
              tokenSet: result.tokenSet,
              binding: result.binding,
              roles: storedSession.roles,
              user: storedSession.user,
              activeRole: null,
            }),
          )
          dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
        }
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
  }, [dispatch, refreshActiveRole])

  useEffect(() => {
    if (!tokenSet || !binding) {
      clearAuthSession()
      return
    }

    saveAuthSession({
      tokenSet,
      binding,
      roles,
      user,
      activeRole,
    })
  }, [activeRole, binding, roles, tokenSet, user])

  const hasRole = (role: AuthRole) =>
    activeRole?.selectedRole.role.toUpperCase() === role.toUpperCase()
  const primaryRoleLabel =
    activeRole?.selectedRole.contextName ?? activeRole?.selectedRole.role ?? 'Guest Session'

  if (isRestoring) {
    return (
      <output
        aria-label='Restoring your session, please wait.'
        aria-live='polite'
        className='flex min-h-screen flex-col items-center justify-center gap-4 bg-background'
      >
        <span className='text-2xl font-bold text-primary'>Cauppo</span>
        <Loader2 className='h-8 w-8 animate-spin text-primary' />
      </output>
    )
  }

  return (
    <AuthSessionContext.Provider
      value={{
        tokenSet,
        binding,
        roles,
        activeRole,
        recovery,
        accessToken: tokenSet?.accessToken ?? null,
        idToken: tokenSet?.idToken ?? null,
        userName: user?.name ?? null,
        isAuthenticated: Boolean(tokenSet && binding),
        isInitialized,
        isRoleReady: Boolean(tokenSet && binding && activeRole),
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
