import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { createSignedOutLoginNotice } from '@/components/auth/auth-helpers'
import { clearAuthSession } from '@/lib/auth-storage'
import { useActiveRoleRevokeMutation } from '@/services/api/auth-api'
import { baseApi } from '@/services/api/base-api'
import { clearCredentials } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'
import type { AuthRouteNotice } from '@/types/auth'

type LogoutOptions = {
  notice?: AuthRouteNotice
  redirectTo?: string
  skipRemoteRevoke?: boolean
  state?: Record<string, unknown>
}

export function useLogout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const activeRoleSessionRef = useAppSelector(
    (state) => state.auth.activeRole?.activeRoleSessionRef,
  )
  const [revokeActiveRole, { isLoading }] = useActiveRoleRevokeMutation()

  const logout = useCallback(
    async (options?: LogoutOptions) => {
      const redirectTo = options?.redirectTo ?? '/login'
      const loginNotice =
        options?.notice ?? (redirectTo === '/login' ? createSignedOutLoginNotice() : null)

      try {
        if (activeRoleSessionRef && !options?.skipRemoteRevoke) {
          await revokeActiveRole().unwrap()
        }
      } catch {
        // Best-effort remote revocation should never block local sign-out.
      } finally {
        dispatch(baseApi.util.resetApiState())
        dispatch(clearCredentials())
        clearAuthSession()

        const navigationState = {
          ...(loginNotice ? { authRouteNotice: loginNotice } : {}),
          ...(options?.state ?? {}),
        }

        navigate(redirectTo, {
          replace: true,
          state: Object.keys(navigationState).length > 0 ? navigationState : undefined,
        })
      }
    },
    [activeRoleSessionRef, dispatch, navigate, revokeActiveRole],
  )

  return {
    isLoggingOut: isLoading,
    logout,
  }
}
