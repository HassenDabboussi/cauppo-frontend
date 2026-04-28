import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import {
  createRoleSelectionNotice,
  createSessionExpiredLoginNotice,
  getAuthRouteNotice,
  getApiErrorMessage,
  getRoleHomePath,
  isApiError,
  resolvePostAuthPath,
  useAuthPageMotion,
} from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { RolePickerCard } from '@/components/auth/role-picker-card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useLogout } from '@/hooks/use-logout'
import { useActiveRoleCreateMutation } from '@/services/api/auth-api'
import { clearCredentials, setActiveRole } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'
import type { AuthRouteLocationState } from '@/types/auth'

export function RolePickerPage() {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const navigate = useNavigate()
  const currentUser = useAppSelector((state) => state.auth.user)
  const { binding, isAuthenticated, postAuthResolution, roles } = useAuthSession()
  const { isMounted, prefersReducedMotion } = useAuthPageMotion()
  const [createActiveRole, { isLoading: isSelectingRole }] = useActiveRoleCreateMutation()
  const { logout } = useLogout()
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(roles[0]?.roleId ?? null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const routeState = location.state as AuthRouteLocationState | null
  const routeNotice = getAuthRouteNotice(routeState)
  const returnToPath = routeState?.returnToPath ?? null
  const firstName = currentUser?.name.trim().split(/\s+/)[0] ?? null
  const isLoadingRoles = !prefersReducedMotion && !isMounted && roles.length > 0

  useEffect(() => {
    if (roles.length === 0) {
      return
    }

    if (!selectedRoleId || !roles.some((role) => role.roleId === selectedRoleId)) {
      setSelectedRoleId(roles[0].roleId)
    }
  }, [roles, selectedRoleId])

  if (postAuthResolution.state === 'direct-land' && postAuthResolution.destination) {
    return (
      <Navigate
        replace
        to={resolvePostAuthPath({
          returnToPath,
          destination: postAuthResolution.destination,
        })}
      />
    )
  }

  if (!isAuthenticated || !binding) {
    return <Navigate replace state={{ authRouteNotice: createRoleSelectionNotice() }} to='/login' />
  }

  const handleSelectRole = async () => {
    if (!selectedRoleId) {
      return
    }

    const selectedRole = roles.find((role) => role.roleId === selectedRoleId)

    if (!selectedRole) {
      setSubmitError('Select a role to continue.')
      return
    }

    setSubmitError(null)

    try {
      const response = await createActiveRole({
        roleId: selectedRoleId,
        sid: binding.sid,
        clientId: binding.clientId,
        authTime: binding.authTime,
        sessionExpiresAt: binding.sessionExpiresAt,
        refreshExpiresAt: binding.refreshExpiresAt,
      }).unwrap()

      dispatch(setActiveRole({ activeRole: response }))
      navigate(
        resolvePostAuthPath({
          returnToPath,
          destination: getRoleHomePath(response.selectedRole.role),
        }),
        { replace: true },
      )
    } catch (error) {
      if (isApiError(error) && error.status === 401) {
        dispatch(clearCredentials())
        navigate('/login', {
          replace: true,
          state: { authRouteNotice: createSessionExpiredLoginNotice() },
        })
        return
      }

      setSubmitError(
        getApiErrorMessage(
          error,
          'Unable to establish your active role right now. Please try again.',
        ),
      )
    }
  }

  return (
    <AuthShell
      description="Select how you'd like to continue in this session."
      title='Choose your workspace'
    >
      <div className='space-y-4'>
        <RolePickerCard
          firstName={firstName}
          isLoading={isLoadingRoles}
          isSubmitting={isSelectingRole}
          notice={
            routeNotice
              ? {
                  title: routeNotice.title,
                  description: routeNotice.description,
                }
              : null
          }
          onContinue={handleSelectRole}
          onLogout={() => void logout()}
          onSelect={(roleId) => {
            setSelectedRoleId(roleId)
            setSubmitError(null)
          }}
          roles={roles}
          selectedRoleId={selectedRoleId}
        />

        {submitError ? (
          <Alert className='w-full max-w-xl' variant='destructive'>
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    </AuthShell>
  )
}
