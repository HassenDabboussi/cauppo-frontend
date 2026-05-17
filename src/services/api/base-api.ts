import {
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
  createApi,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react'

import type { CanonicalErrorResponse } from '../../../contracts/rest/error.contract'
import { activeRoleRecoveryState, loginRecoveryState } from '@/lib/auth-recovery'
import {
  hasValidActiveRoleProtectedRestCarrier,
  resolveActiveRoleProtectedRestGateFailure,
} from '@/lib/active-role-protected-rest'
import {
  type AuthState,
  clearActiveRole,
  clearCredentials,
  setRecoveryState,
} from '@/store/auth-slice'

type BaseApiState = {
  auth: AuthState
}

type AuthRequestSnapshot = {
  accessToken: string | null
  bindingSid: string | null
  bindingClientId: string | null
  activeRoleSessionRef: string | null
}

export type ApiError = {
  status: number | string
  code: string
  message: string
  details?: unknown[]
  traceId?: string
  timestamp?: string
  path?: string
}

const unauthenticatedEndpoints = new Set([
  'forgotPassword',
  'validateInvitation',
  'login',
  'register',
  'resetPassword',
  'resetPasswordValidate',
])

const bearerOnlyEndpoints = new Set([
  'acceptInvitation',
  'activeRoleCreate',
  'declineInvitation',
  'myRoles',
])

const activeRoleRecoveryEndpoints = new Set([
  'activeRoleRead',
  'activeRoleRefresh',
  'activeRoleRevoke',
])

const endpointRequiresBearer = (endpoint: string) => !unauthenticatedEndpoints.has(endpoint)

const requestRequiresActiveRoleCarrier = (endpoint: string) =>
  activeRoleRecoveryEndpoints.has(endpoint) ||
  (endpointRequiresBearer(endpoint) && !bearerOnlyEndpoints.has(endpoint))

const resolveAuthorizationToken = (endpoint: string, state: BaseApiState) => {
  if (!endpointRequiresBearer(endpoint)) {
    return null
  }

  return state.auth.tokenSet?.accessToken ?? null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isCanonicalErrorResponse = (value: unknown): value is CanonicalErrorResponse => {
  if (!isRecord(value) || !isRecord(value.error)) {
    return false
  }

  if (typeof value.error.code !== 'string' || typeof value.error.message !== 'string') {
    return false
  }

  if ('details' in value.error && !Array.isArray(value.error.details)) {
    return false
  }

  if ('traceId' in value && typeof value.traceId !== 'string') {
    return false
  }

  if ('timestamp' in value && typeof value.timestamp !== 'string') {
    return false
  }

  return !('path' in value) || typeof value.path === 'string'
}

const extractMessage = (value: unknown) => {
  if (typeof value === 'string') {
    return value
  }

  if (!isRecord(value)) {
    return null
  }

  if (typeof value.message === 'string') {
    return value.message
  }

  if (isRecord(value.error) && typeof value.error.message === 'string') {
    return value.error.message
  }

  return null
}

const normalizeApiError = (error: FetchBaseQueryError): ApiError => {
  if (typeof error.status === 'number') {
    if (isCanonicalErrorResponse(error.data)) {
      return {
        status: error.status,
        code: error.data.error.code,
        message: error.data.error.message,
        details: error.data.error.details ? [...error.data.error.details] : undefined,
        traceId: error.data.traceId,
        timestamp: error.data.timestamp,
        path: error.data.path,
      }
    }

    return {
      status: error.status,
      code: `HTTP_${error.status}`,
      message: extractMessage(error.data) ?? 'Request failed',
    }
  }

  return {
    status: error.status,
    code: error.status,
    message: error.error,
  }
}

const createRequestId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const toHeaders = (input: FetchArgs['headers'] | undefined) => {
  if (!input) {
    return new Headers()
  }

  if (input instanceof Headers) {
    return new Headers(input)
  }

  if (Array.isArray(input)) {
    const headers = new Headers()

    for (const [key, value] of input) {
      headers.set(key, value)
    }

    return headers
  }

  const headers = new Headers()

  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      headers.set(key, value)
    }
  }

  return headers
}

const stripBrowserSuppliedInternalActorHeaders = (headers: Headers) => {
  for (const headerName of Array.from(headers.keys())) {
    if (headerName.toLowerCase().startsWith('x-cauppo-actor-')) {
      headers.delete(headerName)
    }
  }
}

const resolveActiveRoleCarrier = (state: BaseApiState) => {
  const activeRoleSessionRef = state.auth.activeRole?.activeRoleSessionRef

  return hasValidActiveRoleProtectedRestCarrier(activeRoleSessionRef) ? activeRoleSessionRef : null
}

const createAuthRequestSnapshot = (state: BaseApiState): AuthRequestSnapshot => ({
  accessToken: state.auth.tokenSet?.accessToken ?? null,
  bindingSid: state.auth.binding?.sid ?? null,
  bindingClientId: state.auth.binding?.clientId ?? null,
  activeRoleSessionRef: state.auth.activeRole?.activeRoleSessionRef ?? null,
})

const isAuthRequestStillCurrent = (
  api: Parameters<BaseQueryFn>[1],
  snapshot: AuthRequestSnapshot,
) => {
  const currentState = api.getState() as BaseApiState
  const currentSnapshot = createAuthRequestSnapshot(currentState)

  return (
    currentSnapshot.accessToken === snapshot.accessToken &&
    currentSnapshot.bindingSid === snapshot.bindingSid &&
    currentSnapshot.bindingClientId === snapshot.bindingClientId &&
    currentSnapshot.activeRoleSessionRef === snapshot.activeRoleSessionRef
  )
}

const canRecoverMissingBearerRequest = (snapshot: AuthRequestSnapshot) =>
  Boolean(snapshot.accessToken && snapshot.bindingSid && snapshot.bindingClientId)

const canRecoverMissingActiveRoleRequest = (snapshot: AuthRequestSnapshot) =>
  Boolean(
    snapshot.accessToken &&
      snapshot.bindingSid &&
      snapshot.bindingClientId &&
      snapshot.activeRoleSessionRef,
  )

const withCarrierHeaders = (
  args: string | FetchArgs,
  state: BaseApiState,
  endpoint: string,
): FetchArgs => {
  const headers = toHeaders(typeof args === 'string' ? undefined : args.headers)
  const activeRoleCarrier = resolveActiveRoleCarrier(state)

  stripBrowserSuppliedInternalActorHeaders(headers)

  if (requestRequiresActiveRoleCarrier(endpoint) && activeRoleCarrier) {
    headers.set('X-Cauppo-Active-Role', activeRoleCarrier)
  } else {
    headers.delete('X-Cauppo-Active-Role')
  }

  if (typeof args === 'string') {
    return {
      url: args,
      headers,
    }
  }

  return {
    ...args,
    headers,
  }
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api',
  prepareHeaders: (headers, { endpoint, getState }) => {
    const state = getState() as BaseApiState
    const token = resolveAuthorizationToken(endpoint, state)

    // Public browser requests must never carry tuple-binding sid/client-id headers.
    headers.delete('X-Cauppo-Zitadel-Sid')
    headers.delete('X-Cauppo-Client-Id')

    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    headers.set('X-Trace-ID', createRequestId())

    return headers
  },
})

const createAuthError = (status: number, code: string, message: string): ApiError => ({
  status,
  code,
  message,
})

const isMissingActiveRoleContinuation = (endpoint: string, error: ApiError) =>
  activeRoleRecoveryEndpoints.has(endpoint) &&
  error.status === 404 &&
  error.code === 'SESSION_NOT_FOUND'

const isActiveRoleSessionAuthFailure = (error: ApiError) => {
  if (error.status !== 401 && error.status !== 403) {
    return false
  }

  return error.message.toLowerCase().includes('active role session')
}

const applyLoginRecovery = (api: Parameters<BaseQueryFn>[1]) => {
  api.dispatch(clearCredentials())
  api.dispatch(setRecoveryState({ recovery: loginRecoveryState() }))
}

const applyActiveRoleRecovery = (api: Parameters<BaseQueryFn>[1]) => {
  api.dispatch(clearActiveRole())
  api.dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
}

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, ApiError> = async (
  args,
  api,
  extraOptions,
) => {
  try {
    const state = api.getState() as BaseApiState
    const authRequestSnapshot = createAuthRequestSnapshot(state)
    const endpoint = api.endpoint
    const requiresActiveRoleCarrier = requestRequiresActiveRoleCarrier(endpoint)
    const activeRoleCarrier = resolveActiveRoleCarrier(state)

    if (endpointRequiresBearer(endpoint) && !state.auth.tokenSet?.accessToken) {
      if (
        canRecoverMissingBearerRequest(authRequestSnapshot) &&
        isAuthRequestStillCurrent(api, authRequestSnapshot)
      ) {
        applyLoginRecovery(api)
      }
      return {
        error: createAuthError(
          401,
          'AUTH_REQUIRED',
          'Secure sign-in is required for this request.',
        ),
      }
    }

    if (requiresActiveRoleCarrier && (!activeRoleCarrier || !state.auth.binding)) {
      if (
        canRecoverMissingActiveRoleRequest(authRequestSnapshot) &&
        isAuthRequestStillCurrent(api, authRequestSnapshot)
      ) {
        applyActiveRoleRecovery(api)
      }
      return {
        error: createAuthError(
          403,
          'ACTIVE_ROLE_REQUIRED',
          'An active role session is required for this request.',
        ),
      }
    }

    const result = await rawBaseQuery(withCarrierHeaders(args, state, endpoint), api, extraOptions)

    if (result.error) {
      const normalizedError = normalizeApiError(result.error)
      const liveGateFailure = resolveActiveRoleProtectedRestGateFailure(normalizedError)

      if (isAuthRequestStillCurrent(api, authRequestSnapshot)) {
        if (
          requiresActiveRoleCarrier &&
          (isActiveRoleSessionAuthFailure(normalizedError) ||
            isMissingActiveRoleContinuation(endpoint, normalizedError))
        ) {
          applyActiveRoleRecovery(api)
        } else if (requiresActiveRoleCarrier && normalizedError.status === 401) {
          applyLoginRecovery(api)
        } else if (
          requiresActiveRoleCarrier &&
          !liveGateFailure &&
          normalizedError.status === 403
        ) {
          // Protected feature-level authorization failures must not clear auth state.
        }
      }

      return { error: normalizedError }
    }

    return result
  } catch (error) {
    return {
      error: {
        status: 'CUSTOM_ERROR',
        code: 'UNEXPECTED_ERROR',
        message: error instanceof Error ? error.message : 'Unexpected request failure',
      },
    }
  }
}

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: [
    'Auth',
    'Invitation',
    'ManagerFeedback',
    'ManagerSettings',
    'ManagerStaff',
    'Table',
    'Menu',
    'ManagerAnalytics',
    'OwnerAnalytics',
    'OwnerFeedback',
    'OwnerInvitation',
    'OwnerManager',
    'OwnerOrganization',
    'OwnerRestaurant',
    'CashierOrders',
    'CashierSummary',
    'WaiterOrders',
    'WaiterStats',
    'KitchenOrders',
    'KitchenStats',
    'CustomerProfile',
    'CustomerOrders',
    'CustomerFeedback',
    'UserProfile',
  ],
  endpoints: () => ({}),
})
