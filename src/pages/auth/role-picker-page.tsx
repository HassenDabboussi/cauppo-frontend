import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import {
  getApiErrorMessage,
  getPrimaryRoleHomePath,
  getRoleHomePath,
  isApiError,
  isUnauthorizedOrForbiddenApiError,
  orderSessionRoles,
  useAuthPageMotion,
} from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { RoleCardList } from '@/components/auth/role-card-list'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useMyRolesQuery, useSelectRoleMutation } from '@/services/api/auth-api'
import { clearCredentials, setCredentials } from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'

type LocationState = {
  tableId?: string
}

export function RolePickerPage() {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const navigate = useNavigate()
  const { isMounted, prefersReducedMotion } = useAuthPageMotion()
  const [selectRole, { isLoading: isSelectingRole }] = useSelectRoleMutation()
  const token = useAppSelector((state) => state.auth.token)
  const tempToken = useAppSelector((state) => state.auth.tempToken)
  const roles = useAppSelector((state) => state.auth.roles)
  const { error: rolesError, isError: hasRolesError } = useMyRolesQuery(undefined, {
    refetchOnFocus: true,
    refetchOnReconnect: true,
    skip: !tempToken,
  })
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(roles[0]?.roleId ?? null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const tableId = (location.state as LocationState | null)?.tableId ?? null
  const isLoadingRoles = !prefersReducedMotion && !isMounted && roles.length > 0
  const hasExpiredRoleBootstrapSession =
    Boolean(tempToken) && hasRolesError && isUnauthorizedOrForbiddenApiError(rolesError)

  useEffect(() => {
    if (!selectedRoleId && roles[0]?.roleId) {
      setSelectedRoleId(roles[0].roleId)
    }
  }, [roles, selectedRoleId])

  useEffect(() => {
    if (!hasExpiredRoleBootstrapSession) {
      return
    }

    dispatch(clearCredentials())
  }, [dispatch, hasExpiredRoleBootstrapSession])

  if (hasExpiredRoleBootstrapSession) {
    return (
      <Navigate
        replace
        state={{ authNotice: 'Your session expired, please sign in again.' }}
        to='/login'
      />
    )
  }

  if (!tempToken) {
    if (token) {
      return <Navigate replace to={getPrimaryRoleHomePath(roles)} />
    }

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
      const response = await selectRole({ roleId: selectedRoleId }).unwrap()
      const sessionRoles = orderSessionRoles(response.selectedRole, roles)

      dispatch(
        setCredentials({
          token: response.accessToken,
          roles: sessionRoles,
        }),
      )
      navigate(getRoleHomePath(response.selectedRole.role, tableId), { replace: true })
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
        getApiErrorMessage(error, 'Unable to switch roles right now. Please try again.'),
      )
    }
  }

  const handleLogout = () => {
    dispatch(clearCredentials())
    navigate('/login', { replace: true })
  }

  return (
    <AuthShell description='Select how you would like to continue' title='Choose Your Role'>
      <div className='space-y-4'>
        <RoleCardList
          isLoading={isLoadingRoles}
          onSelect={(roleId) => {
            setSelectedRoleId(roleId)
            setSubmitError(null)
          }}
          roles={roles}
          selectedRoleId={selectedRoleId}
        />

        {submitError ? (
          <Alert className='w-full max-w-sm' variant='destructive'>
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        {!isLoadingRoles && roles.length === 0 ? (
          <Alert className='w-full max-w-sm border-border bg-surface'>
            <AlertDescription className='text-neutral-500'>
              No active roles assigned. Contact your administrator.
            </AlertDescription>
          </Alert>
        ) : null}

        <Button
          aria-busy={isSelectingRole}
          className='h-10 w-full bg-primary text-primary-foreground hover:bg-primary/90'
          disabled={!selectedRoleId || isSelectingRole || roles.length === 0}
          onClick={handleSelectRole}
          type='button'
        >
          {isSelectingRole ? (
            <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          ) : (
            'Continue'
          )}
        </Button>

        <p className='pb-4 text-center text-sm text-neutral-500'>
          Not you?{' '}
          <button
            className='rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2'
            onClick={handleLogout}
            type='button'
          >
            Log out
          </button>
        </p>
      </div>
    </AuthShell>
  )
}
