import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import {
  deriveEligibleRoles,
  getApiErrorMessage,
  isApiError,
  resolvePostAuthPath,
  useAuthPageMotion,
} from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { RolePickerCard } from '@/components/auth/role-picker-card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useLogout } from '@/hooks/use-logout'
import { useActiveRoleCreateMutation, useLazyMyRolesQuery } from '@/services/api/auth-api'
import { clearCredentials, setActiveRole, setAvailableRoles } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

type LocationState = {
  authNotice?: string
  returnToPath?: string | null
}

export function RolePickerPage() {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const navigate = useNavigate()
  const currentUser = useAppSelector((state) => state.auth.user)
  const { activeRole, binding, isAuthenticated, isRoleReady, roles, tokenSet } = useAuthSession()
  const { isMounted, prefersReducedMotion } = useAuthPageMotion()
  const [loadRoles, { isFetching: isLoadingRolesQuery }] = useLazyMyRolesQuery()
  const [createActiveRole, { isLoading: isSelectingRole }] = useActiveRoleCreateMutation()
  const { logout } = useLogout()
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(roles[0]?.roleId ?? null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const authNotice = (location.state as LocationState | null)?.authNotice ?? null
  const returnToPath = (location.state as LocationState | null)?.returnToPath ?? null
  const isLoadingRoles =
    (!prefersReducedMotion && !isMounted && roles.length > 0) || isLoadingRolesQuery

  useEffect(() => {
    if (!selectedRoleId && roles[0]?.roleId) {
      setSelectedRoleId(roles[0].roleId)
    }
  }, [roles, selectedRoleId])

  useEffect(() => {
    if (!tokenSet?.accessToken || roles.length > 0) {
      return
    }

    void loadRoles(undefined, false)
      .unwrap()
      .then((response) => {
        dispatch(setAvailableRoles({ roles: deriveEligibleRoles(response) }))
      })
      .catch((error) => {
        setSubmitError(getApiErrorMessage(error, 'Unable to load your available roles right now.'))
      })
  }, [dispatch, loadRoles, roles.length, tokenSet?.accessToken])

  if (isRoleReady && activeRole) {
    return (
      <Navigate
        replace
        to={resolvePostAuthPath({ returnToPath, selectedRole: activeRole.selectedRole })}
      />
    )
  }

  if (!isAuthenticated || !binding) {
    return <Navigate replace state={{ authNotice: 'Sign in to choose a role.' }} to='/login' />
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
          selectedRole: response.selectedRole,
        }),
        { replace: true },
      )
    } catch (error) {
      if (isApiError(error) && error.status === 401) {
        dispatch(clearCredentials())
        navigate('/login', {
          replace: true,
          state: { authNotice: 'Your session expired, please sign in again.' },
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
    <AuthShell description='Choose your workspace for this session' title='Select Your Role'>
      <div className='space-y-4'>
        {authNotice ? (
          <Alert className='w-full max-w-xl border-green-200 bg-green-50 text-green-800'>
            <AlertDescription>{authNotice}</AlertDescription>
          </Alert>
        ) : null}

        <RolePickerCard
          isLoading={isLoadingRoles}
          isSubmitting={isSelectingRole}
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

        {roles.length > 0 ? (
          <p className='pb-4 text-center text-sm text-neutral-500'>
            Not you?{' '}
            <button
              className='rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2'
              onClick={() => void logout()}
              type='button'
            >
              Log out
            </button>
          </p>
        ) : null}
      </div>
    </AuthShell>
  )
}
