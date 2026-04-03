import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { clearAuthSession } from '@/lib/auth-storage'
import { useLogoutMutation } from '@/services/api/auth-api'
import { clearCredentials } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

const SIGNED_OUT_NOTICE = 'You have been signed out safely.'

export function useLogout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const refreshToken = useAppSelector((state) => state.auth.refreshToken)
  const [logoutMutation, { isLoading }] = useLogoutMutation()

  const logout = useCallback(async () => {
    try {
      if (refreshToken) {
        await logoutMutation({ refreshToken }).unwrap()
      }
    } catch {
      // Best-effort remote revocation should never block local sign-out.
    } finally {
      dispatch(clearCredentials())
      clearAuthSession()
      navigate('/login', {
        replace: true,
        state: { authNotice: SIGNED_OUT_NOTICE },
      })
    }
  }, [dispatch, logoutMutation, navigate, refreshToken])

  return {
    isLoggingOut: isLoading,
    logout,
  }
}