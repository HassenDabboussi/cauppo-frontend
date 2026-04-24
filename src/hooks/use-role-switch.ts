import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { useActiveRoleRevokeMutation } from '@/services/api/auth-api'
import { clearActiveRole, clearRecoveryState } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

const SWITCH_ROLE_NOTICE = 'Choose your role to continue.'

export function useRoleSwitch() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const activeRoleSessionRef = useAppSelector(
    (state) => state.auth.activeRole?.activeRoleSessionRef,
  )
  const [revokeActiveRole, { isLoading }] = useActiveRoleRevokeMutation()

  const switchRole = useCallback(async () => {
    try {
      if (activeRoleSessionRef) {
        await revokeActiveRole().unwrap()
      }
    } catch {
      // Best effort remote revoke should not preserve stale local active-role state.
    } finally {
      dispatch(clearActiveRole())
      dispatch(clearRecoveryState())
      navigate('/role-picker', {
        replace: true,
        state: { authNotice: SWITCH_ROLE_NOTICE },
      })
    }
  }, [activeRoleSessionRef, dispatch, navigate, revokeActiveRole])

  return {
    isSwitchingRole: isLoading,
    switchRole,
  }
}
