import {
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
  createApi,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react'

import type { CanonicalErrorResponse } from '@/contracts/rest/error.contract'
import type { AuthState } from '@/store/auth-slice'

type BaseApiState = {
  auth: Pick<AuthState, 'tempToken' | 'token'>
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
  'login',
  'refresh',
  'register',
  'resetPassword',
  'resetPasswordValidate',
])

const resolveAuthorizationToken = (endpoint: string, state: BaseApiState) => {
  if (unauthenticatedEndpoints.has(endpoint)) {
    return null
  }

  if (endpoint === 'selectRole') {
    return state.auth.tempToken
  }

  if (endpoint === 'myRoles') {
    return state.auth.token ?? state.auth.tempToken
  }

  return state.auth.token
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

    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    headers.set('X-Trace-ID', createRequestId())

    return headers
  },
})

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, ApiError> = async (
  args,
  api,
  extraOptions,
) => {
  try {
    const result = await rawBaseQuery(args, api, extraOptions)

    if (result.error) {
      return { error: normalizeApiError(result.error) }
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
