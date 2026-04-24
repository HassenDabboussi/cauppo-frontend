import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { clearAuthSession } from '@/lib/auth-storage'
import { useActiveRoleRevokeMutation } from '@/services/api/auth-api'
import { beginPkceLogout } from '@/services/auth/zitadel-auth'
import { clearCredentials } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

const SIGNED_OUT_NOTICE = 'You have been signed out safely.'

export function useLogout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const activeRoleSessionRef = useAppSelector(
    (state) => state.auth.activeRole?.activeRoleSessionRef,
  )
  const idToken = useAppSelector((state) => state.auth.tokenSet?.idToken ?? null)
  const [revokeActiveRole, { isLoading }] = useActiveRoleRevokeMutation()

  const logout = useCallback(async () => {
    try {
      if (activeRoleSessionRef) {
        await revokeActiveRole().unwrap()
      }
    } catch {
      // Best-effort remote revocation should never block local sign-out.
    } finally {
      dispatch(clearCredentials())
      clearAuthSession()

      try {
        const startedPkceLogout = await beginPkceLogout({ idToken })

        if (!startedPkceLogout) {
          navigate('/login', {
            replace: true,
            state: { authNotice: SIGNED_OUT_NOTICE },
          })
        }
      } catch {
        navigate('/login', {
          replace: true,
          state: { authNotice: SIGNED_OUT_NOTICE },
        })
      }
    }
  }, [activeRoleSessionRef, dispatch, idToken, navigate, revokeActiveRole])

  return {
    isLoggingOut: isLoading,
    logout,
  }
}
