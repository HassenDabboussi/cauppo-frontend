import {
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
  createApi,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react'

import type { CanonicalErrorResponse } from '@/contracts/rest/error.contract'
import { activeRoleRecoveryState, loginRecoveryState } from '@/lib/auth-recovery'
import {
  type AuthState,
  clearActiveRole,
  clearCredentials,
  setRecoveryState,
} from '@/store/auth-slice'

type BaseApiState = {
  auth: AuthState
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
  'register',
  'resetPassword',
  'resetPasswordValidate',
])

const bearerOnlyEndpoints = new Set(['activeRoleCreate', 'myRoles'])

const activeRoleRecoveryEndpoints = new Set([
  'activeRoleRead',
  'activeRoleRefresh',
  'activeRoleRevoke',
])

const endpointRequiresBearer = (endpoint: string) => !unauthenticatedEndpoints.has(endpoint)

const endpointRequiresActiveRole = (endpoint: string) =>
  endpointRequiresBearer(endpoint) && !bearerOnlyEndpoints.has(endpoint)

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

    if (endpointRequiresActiveRole(endpoint) && state.auth.activeRole?.activeRoleSessionRef) {
      headers.set('X-Cauppo-Active-Role', state.auth.activeRole.activeRoleSessionRef)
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
    const endpoint = api.endpoint

    if (endpointRequiresBearer(endpoint) && !state.auth.tokenSet?.accessToken) {
      applyLoginRecovery(api)
      return {
        error: createAuthError(
          401,
          'AUTH_REQUIRED',
          'Secure sign-in is required for this request.',
        ),
      }
    }

    if (
      endpointRequiresActiveRole(endpoint) &&
      (!state.auth.activeRole?.activeRoleSessionRef || !state.auth.binding)
    ) {
      applyActiveRoleRecovery(api)
      return {
        error: createAuthError(
          403,
          'ACTIVE_ROLE_REQUIRED',
          'An active role session is required for this request.',
        ),
      }
    }

    const result = await rawBaseQuery(args, api, extraOptions)

    if (result.error) {
      const normalizedError = normalizeApiError(result.error)

      if (endpointRequiresActiveRole(endpoint) && normalizedError.status === 401) {
        applyLoginRecovery(api)
      } else if (
        endpointRequiresActiveRole(endpoint) &&
        (normalizedError.status === 403 ||
          isMissingActiveRoleContinuation(endpoint, normalizedError))
      ) {
        applyActiveRoleRecovery(api)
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
    'Table',
    'Menu',
    'ManagerAnalytics',
    'OwnerAnalytics',
    'OwnerFeedback',
    'OwnerInvitation',
    'OwnerManager',
    'OwnerOrganization',
    'OwnerRestaurant',
  ],
  endpoints: () => ({}),
})
