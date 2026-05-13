import {
  type PropsWithChildren,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { LoadingShell } from '@/components/state/loading-shell'
import type { AuthRole } from '@/contracts/rest/auth.contract'
import {
  createAccessLostHydrationOutcome,
  createPostLoginRefreshReevaluationOutcome,
  createPostLoginRefreshSignInRequiredOutcome,
  deriveEligibleRoles,
  isApiError,
  resolveAuthoritativePostLoginHydrationOutcome,
  resolvePostAuthResolution,
  type PostAuthResolution,
} from '@/components/auth/auth-helpers'
import { activeRoleRecoveryState } from '@/lib/auth-recovery'
import { clearAuthSession, loadAuthSession, saveAuthSession } from '@/lib/auth-storage'
import {
  useLazyActiveRoleReadQuery,
  type ActiveRoleReadEnvelope,
  useActiveRoleCreateMutation,
  useActiveRoleRefreshMutation,
  useLazyMyRolesQuery,
} from '@/services/api/auth-api'
import { refreshPkceTokenSet } from '@/services/auth/zitadel-auth'
import {
  clearPostLoginRoutingState,
  type RolePayload,
  clearRecoveryState,
  clearCredentials,
  markAuthInitialized,
  setActiveRole,
  setAuthenticatedSession,
  setAvailableRoles,
  clearActiveRole,
  setPostLoginHydrationOutcome,
  setPostLoginRefreshOutcome,
  setRecoveryState,
} from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'
import type { AuthEntryState, StoredAuthSession } from '@/types/auth'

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

type FreshSessionRoleHydrationResetInput = {
  currentStatus: RoleHydrationStatus
  hasRecovery: boolean
  hasSelectedRole: boolean
  previousSessionKey: string | null
  rolesLength: number
  sessionKey: string | null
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
    isError && shouldHydrateRoles && token && (error?.status === 401 || error?.code === 'HTTP_401'),
  )

export const buildRoleHydrationSessionKey = (input: {
  accessToken: string | null
  binding: StoredAuthSession['binding'] | null
}) => {
  if (!input.accessToken || !input.binding) {
    return null
  }

  return [
    input.binding.issuer,
    input.binding.subject,
    input.binding.sid,
    input.binding.clientId,
    input.accessToken,
  ].join('|')
}

export const shouldResetRoleHydrationForFreshSession = ({
  currentStatus,
  hasRecovery,
  hasSelectedRole,
  previousSessionKey,
  rolesLength,
  sessionKey,
}: FreshSessionRoleHydrationResetInput) =>
  Boolean(
    sessionKey &&
      sessionKey !== previousSessionKey &&
      currentStatus !== 'idle' &&
      !hasSelectedRole &&
      !hasRecovery &&
      rolesLength === 0,
  )

const toHydrationOutcomeRoles = (
  outcome: PostAuthResolution['roles'] extends infer _ ? ActiveRoleReadEnvelope['outcome'] : never,
) => outcome.activeRoles.map((role) => ({
  roleId: role.roleId,
  role: role.role,
  contextId: role.contextId,
  contextType: role.contextType,
  contextName: role.contextName,
}))

export const resolveActiveRoleSummaryFromRead = (input: {
  previous: StoredAuthSession['activeRole'] | null
  response: ActiveRoleReadEnvelope
}) => {
  if (!input.response.session) {
    return null
  }

  const selectedRole =
    input.response.outcome.outcome === 'DIRECT_LANDING'
      ? input.response.outcome.selectedRole
      : input.previous &&
          input.response.outcome.activeRoles.some(
            (role) => role.roleId === input.previous?.selectedRole.roleId,
          )
        ? input.previous.selectedRole
        : null

  if (!selectedRole) {
    return null
  }

  return {
    activeRoleSessionRef: input.response.session.activeRoleSessionRef,
    sessionVersion:
      input.response.session.sessionVersion ?? input.previous?.sessionVersion ?? 1,
    selectedRole,
    createdAt: input.response.session.createdAt ?? input.previous?.createdAt ?? new Date().toISOString(),
    idleExpiresAt:
      input.response.session.idleExpiresAt ??
      input.previous?.idleExpiresAt ??
      new Date().toISOString(),
    absoluteExpiresAt:
      input.response.session.absoluteExpiresAt ??
      input.previous?.absoluteExpiresAt ??
      new Date().toISOString(),
  }
}

type AuthSessionContextValue = {
  tokenSet: StoredAuthSession['tokenSet'] | null
  binding: StoredAuthSession['binding'] | null
  roles: RolePayload[]
  activeRole: StoredAuthSession['activeRole'] | null
  authEntry: AuthEntryState
  recovery: ReturnType<typeof activeRoleRecoveryState> | null
  accessToken: string | null
  idToken: string | null
  userName: string | null
  isAuthEntryPending: boolean
  isInitialized: boolean
  isAuthenticated: boolean
  isRoleReady: boolean
  primaryRoleLabel: string
  postAuthResolution: PostAuthResolution
  clearRecoveryNotice: () => void
  hasRole: (role: AuthRole) => boolean
}

type RoleHydrationStatus = 'idle' | 'loading' | 'resolved'

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null)

const ACCESS_TOKEN_RESTORE_REFRESH_BUFFER_MS = 60 * 1000

const shouldRefreshStoredSession = (
  tokenSet: StoredAuthSession['tokenSet'],
) => {
  const expiresAt = Date.parse(tokenSet.accessTokenExpiresAt)

  if (!Number.isFinite(expiresAt)) {
    return true
  }

  return expiresAt <= Date.now() + ACCESS_TOKEN_RESTORE_REFRESH_BUFFER_MS
}

export function AuthSessionProvider({ children }: PropsWithChildren) {
  const dispatch = useAppDispatch()
  const tokenSet = useAppSelector((state) => state.auth.tokenSet)
  const binding = useAppSelector((state) => state.auth.binding)
  const roles = useAppSelector((state) => state.auth.roles)
  const activeRole = useAppSelector((state) => state.auth.activeRole)
  const user = useAppSelector((state) => state.auth.user)
  const authEntry = useAppSelector((state) => state.auth.entry)
  const recovery = useAppSelector((state) => state.auth.recovery)
  const routing = useAppSelector((state) => state.auth.routing)
  const isInitialized = useAppSelector((state) => state.auth.isInitialized)
  const [loadRoles] = useLazyMyRolesQuery()
  const [loadActiveRole] = useLazyActiveRoleReadQuery()
  const [createActiveRole] = useActiveRoleCreateMutation()
  const [refreshActiveRole] = useActiveRoleRefreshMutation()
  const [isRestoring, setIsRestoring] = useState(false)
  const [roleHydrationStatus, setRoleHydrationStatus] = useState<RoleHydrationStatus>('idle')
  const [roleResolutionFailure, setRoleResolutionFailure] = useState<'access-lost' | null>(null)
  const hasMountedRef = useRef(false)
  const isProviderMountedRef = useRef(true)
  const autoEstablishedRoleIdRef = useRef<string | null>(null)
  const lastRoleHydrationSessionKeyRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      isProviderMountedRef.current = false
    }
  }, [])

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

    const shouldBlockOnRestore =
      storedSession.roles.length === 0 && !storedSession.activeRole
    const shouldRefreshSessionOnRestore = shouldRefreshStoredSession(
      storedSession.tokenSet,
    )

    dispatch(
      setAuthenticatedSession({
        tokenSet: storedSession.tokenSet,
        binding: storedSession.binding,
        roles: storedSession.roles,
        user: storedSession.user,
        activeRole: storedSession.activeRole,
      }),
    )

    if (shouldBlockOnRestore) {
      setIsRestoring(true)
    }

    if (!shouldRefreshSessionOnRestore) {
      if (shouldBlockOnRestore) {
        setIsRestoring(false)
      }

      return () => {
        isActive = false
      }
    }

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
        dispatch(
          setPostLoginRefreshOutcome({
            outcome: createPostLoginRefreshReevaluationOutcome(),
          }),
        )

        if (!storedSession.activeRole) {
          return
        }

        try {
          setRoleHydrationStatus('loading')

          const refreshOutcome = await refreshActiveRole({
            sid: result.binding.sid,
            clientId: result.binding.clientId,
            authTime: result.binding.authTime,
            sessionExpiresAt: result.binding.sessionExpiresAt,
            refreshExpiresAt: result.binding.refreshExpiresAt,
          }).unwrap()

          dispatch(
            setPostLoginRefreshOutcome({
              outcome: refreshOutcome.outcome,
            }),
          )

          if (refreshOutcome.outcome.outcome === 'SIGN_IN_REQUIRED') {
            clearAuthSession()
            dispatch(clearCredentials())
            dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
            setRoleHydrationStatus('resolved')
            return
          }

          if (storedSession.activeRole && refreshOutcome.activeRoleSessionRef) {
            dispatch(
              setActiveRole({
                activeRole: {
                  ...storedSession.activeRole,
                  activeRoleSessionRef: refreshOutcome.activeRoleSessionRef,
                },
              }),
            )
          }

          const refreshedActiveRole = await loadActiveRole(undefined, false).unwrap()

          if (!isActive) {
            return
          }

          dispatch(setAvailableRoles({ roles: toHydrationOutcomeRoles(refreshedActiveRole.outcome) }))
          dispatch(
            setPostLoginHydrationOutcome({
              outcome: refreshedActiveRole.outcome,
            }),
          )

          const restoredActiveRole = resolveActiveRoleSummaryFromRead({
            previous: storedSession.activeRole,
            response: refreshedActiveRole,
          })

          if (restoredActiveRole) {
            dispatch(
              setActiveRole({
                activeRole: restoredActiveRole,
              }),
            )
          } else {
            dispatch(clearActiveRole())
          }
          setRoleHydrationStatus('resolved')
          setRoleResolutionFailure(null)
        } catch {
          if (!isActive) {
            return
          }

          clearAuthSession()
          dispatch(clearCredentials())
          dispatch(
            setPostLoginRefreshOutcome({
              outcome: createPostLoginRefreshSignInRequiredOutcome(
                'ACTIVE_ROLE_REFRESH_REJECTED',
              ),
            }),
          )
          dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
          setRoleHydrationStatus('resolved')
        }
      })
      .catch(() => {
        if (!isActive) {
          return
        }

        clearAuthSession()
        dispatch(clearCredentials())
        dispatch(
          setPostLoginRefreshOutcome({
            outcome: createPostLoginRefreshSignInRequiredOutcome('SESSION_EXPIRED'),
          }),
        )
        dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
      })
      .finally(() => {
        if (isActive && shouldBlockOnRestore) {
          setIsRestoring(false)
        }
      })

    return () => {
      isActive = false
    }
  }, [dispatch, loadActiveRole, refreshActiveRole])

  useEffect(() => {
    if (!tokenSet || !binding) {
      lastRoleHydrationSessionKeyRef.current = null
      autoEstablishedRoleIdRef.current = null
      setRoleHydrationStatus('idle')
      setRoleResolutionFailure(null)
      dispatch(clearPostLoginRoutingState())
      return
    }

    const sessionKey = buildRoleHydrationSessionKey({
      accessToken: tokenSet.accessToken,
      binding,
    })

    if (
      shouldResetRoleHydrationForFreshSession({
        currentStatus: roleHydrationStatus,
        hasRecovery: Boolean(recovery),
        hasSelectedRole: Boolean(activeRole),
        previousSessionKey: lastRoleHydrationSessionKeyRef.current,
        rolesLength: roles.length,
        sessionKey,
      })
    ) {
      setRoleHydrationStatus('idle')
      setRoleResolutionFailure(null)
    }

    lastRoleHydrationSessionKeyRef.current = sessionKey

    if (activeRole) {
      autoEstablishedRoleIdRef.current = activeRole.selectedRole.roleId
      setRoleHydrationStatus('resolved')
      setRoleResolutionFailure(null)
      return
    }

    if (roles.length > 0 || recovery) {
      setRoleHydrationStatus('resolved')
    }
  }, [activeRole, binding, dispatch, recovery, roleHydrationStatus, roles.length, tokenSet])

  useEffect(() => {
    const shouldHydrateRoles =
      shouldHydrateMyRolesQuery({
        isRestoring,
        rolesLength: roles.length,
        token: tokenSet?.accessToken ?? null,
      }) &&
      !activeRole &&
      !recovery &&
      !roleResolutionFailure &&
      roleHydrationStatus === 'idle'

    if (!shouldHydrateRoles) {
      return
    }

    setRoleHydrationStatus('loading')

    void loadRoles(undefined, false)
      .unwrap()
      .then((response) => {
        if (!isProviderMountedRef.current) {
          return
        }

        dispatch(setAvailableRoles({ roles: deriveEligibleRoles(response) }))
        dispatch(
          setPostLoginHydrationOutcome({
            outcome: resolveAuthoritativePostLoginHydrationOutcome(response),
          }),
        )
        setRoleHydrationStatus('resolved')
        setRoleResolutionFailure(null)
      })
      .catch((error) => {
        if (!isProviderMountedRef.current) {
          return
        }

        setRoleHydrationStatus('resolved')

        if (
          shouldClearSessionFromMyRolesError({
            error: isApiError(error)
              ? { code: error.code, message: error.message, status: Number(error.status) }
              : null,
            isError: true,
            shouldHydrateRoles,
            token: tokenSet?.accessToken ?? null,
          })
        ) {
          clearAuthSession()
          dispatch(clearCredentials())
          dispatch(
            setPostLoginRefreshOutcome({
              outcome: createPostLoginRefreshSignInRequiredOutcome('SESSION_EXPIRED'),
            }),
          )
          dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
          return
        }

        setRoleResolutionFailure('access-lost')
        dispatch(setAvailableRoles({ roles: [] }))
        dispatch(
          setPostLoginHydrationOutcome({
            outcome: createAccessLostHydrationOutcome('ROLE_ASSIGNMENTS_CHANGED'),
          }),
        )
      })
  }, [
    activeRole,
    dispatch,
    isRestoring,
    loadRoles,
    recovery,
    roleHydrationStatus,
    roleResolutionFailure,
    roles.length,
    tokenSet?.accessToken,
  ])

  useEffect(() => {
    if (!binding || !tokenSet?.accessToken || activeRole || roles.length !== 1 || recovery) {
      return
    }

    const [singleRole] = roles

    if (!singleRole || autoEstablishedRoleIdRef.current === singleRole.roleId) {
      return
    }

    let isActive = true

    autoEstablishedRoleIdRef.current = singleRole.roleId

    void createActiveRole({
      roleId: singleRole.roleId,
      sid: binding.sid,
      clientId: binding.clientId,
      authTime: binding.authTime,
      sessionExpiresAt: binding.sessionExpiresAt,
      refreshExpiresAt: binding.refreshExpiresAt,
    })
      .unwrap()
      .then((response) => {
        if (!isActive) {
          return
        }

        dispatch(setActiveRole({ activeRole: response }))
        setRoleResolutionFailure(null)
      })
      .catch((error) => {
        if (!isActive) {
          return
        }

        if (isApiError(error) && Number(error.status) === 401) {
          clearAuthSession()
          dispatch(clearCredentials())
          dispatch(
            setPostLoginRefreshOutcome({
              outcome: createPostLoginRefreshSignInRequiredOutcome('SESSION_EXPIRED'),
            }),
          )
          dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
          return
        }

        setRoleResolutionFailure('access-lost')
        dispatch(
          setPostLoginHydrationOutcome({
            outcome: createAccessLostHydrationOutcome('ROLE_ASSIGNMENTS_CHANGED'),
          }),
        )
      })

    return () => {
      isActive = false
    }
  }, [activeRole, binding, createActiveRole, dispatch, recovery, roles, tokenSet?.accessToken])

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
  const isAuthenticated = Boolean(tokenSet && binding)
  const postAuthResolution = useMemo(
    () =>
      resolvePostAuthResolution({
        isAuthenticated,
        isRestoring,
        isHydratingRoles: roleHydrationStatus === 'loading',
        activeRole: activeRole?.selectedRole ?? null,
        roles,
        recovery,
        accessLost: roleResolutionFailure === 'access-lost',
        hydrationOutcome: routing.hydration,
        refreshOutcome: routing.refresh,
      }),
    [
      activeRole,
      isAuthenticated,
      isRestoring,
      recovery,
      roleHydrationStatus,
      roleResolutionFailure,
      roles,
      routing.hydration,
      routing.refresh,
    ],
  )

  if (isRestoring) {
    return (
      <LoadingShell
        description='Restoring your secure session and confirming the approved workspace.'
        title='Restoring your session'
      />
    )
  }

  return (
    <AuthSessionContext.Provider
      value={{
        tokenSet,
        binding,
        roles,
        activeRole,
        authEntry,
        recovery,
        accessToken: tokenSet?.accessToken ?? null,
        idToken: tokenSet?.idToken ?? null,
        userName: user?.name ?? null,
        isAuthEntryPending:
          authEntry.status === 'submitting' || authEntry.status === 'continuing',
        isAuthenticated,
        isInitialized,
        isRoleReady: Boolean(tokenSet && binding && activeRole),
        primaryRoleLabel,
        postAuthResolution,
        clearRecoveryNotice: () => {
          dispatch(clearRecoveryState())
          dispatch(clearPostLoginRoutingState())
        },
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
