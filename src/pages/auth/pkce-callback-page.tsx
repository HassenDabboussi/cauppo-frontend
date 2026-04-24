import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { deriveEligibleRoles, getApiErrorMessage } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { PkceCallbackShell } from '@/components/auth/pkce-callback-shell'
import { useLazyMyRolesQuery } from '@/services/api/auth-api'
import { exchangePkceCallback } from '@/services/auth/zitadel-auth'
import { clearCredentials, setAuthenticatedSession, setAvailableRoles } from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'

export function PkceCallbackPage() {
  const dispatch = useAppDispatch()
  const { isAuthenticated, isRoleReady } = useAuthSession()
  const location = useLocation()
  const navigate = useNavigate()
  const [loadRoles] = useLazyMyRolesQuery()
  const hasStartedRef = useRef(false)

  useEffect(() => {
    if (hasStartedRef.current || isAuthenticated || isRoleReady) {
      return
    }

    hasStartedRef.current = true

    const searchParams = new URLSearchParams(location.search)
    const oauthError = searchParams.get('error')

    if (oauthError) {
      navigate('/auth/error', {
        replace: true,
        state: {
          title: 'Authentication Failed',
          description:
            searchParams.get('error_description') ??
            'The secure sign-in flow did not complete successfully. Please try again.',
        },
      })
      return
    }

    const code = searchParams.get('code')
    const state = searchParams.get('state')

    if (!code || !state) {
      navigate('/auth/error', {
        replace: true,
        state: {
          title: 'Authentication Failed',
          description: 'The secure callback response was incomplete. Please sign in again.',
        },
      })
      return
    }

    void exchangePkceCallback({ code, state })
      .then(async (result) => {
        dispatch(
          setAuthenticatedSession({
            tokenSet: result.tokenSet,
            binding: result.binding,
            roles: [],
            activeRole: null,
            user: result.user,
          }),
        )

        const response = await loadRoles(undefined, false).unwrap()

        dispatch(setAvailableRoles({ roles: deriveEligibleRoles(response) }))
        navigate('/role-picker', {
          replace: true,
          state: { returnToPath: result.returnToPath },
        })
      })
      .catch((error) => {
        dispatch(clearCredentials())
        navigate('/auth/error', {
          replace: true,
          state: {
            title: 'Authentication Failed',
            description: getApiErrorMessage(
              error,
              'Secure callback processing failed. Please sign in again.',
            ),
          },
        })
      })
  }, [dispatch, isAuthenticated, isRoleReady, loadRoles, location.search, navigate])

  return (
    <AuthShell description='Securing your session' title='Authenticating...'>
      <PkceCallbackShell />
    </AuthShell>
  )
}
