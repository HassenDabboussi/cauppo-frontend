import type { FetchBaseQueryMeta } from '@reduxjs/toolkit/query'

import type {
  AuthFinalResetPasswordRequest,
  AuthFinalResetPasswordSuccessResponse,
  AuthFinalResetPasswordValidateSuccessResponse,
} from '../../../contracts/rest/auth.final-boundary.contract'
import type {
  AuthActiveRoleCreateRequest,
  AuthActiveRoleReadSuccessResponse,
  AuthActiveRoleRefreshRequest,
  AuthActiveRoleRefreshSuccessResponse,
  AuthActiveRoleSessionSuccessResponse,
  AuthAppOwnedLoginRequest,
  AuthAppOwnedLoginSuccessResponse,
  AuthAppOwnedRegisterRequest,
  AuthAppOwnedRegisterSuccessResponse,
  AuthForgotPasswordRequest,
  AuthForgotPasswordSuccessResponse,
  AuthMyRolesSuccessResponse,
} from '../../../contracts/rest/auth.contract'
import type { ActiveRoleSessionSummary } from '@/types/auth'
import { baseApi } from '@/services/api/base-api'

const ACTIVE_ROLE_REF_HEADER = 'x-cauppo-active-role'
const ACTIVE_ROLE_SESSION_VERSION_HEADER = 'x-cauppo-active-role-session-version'
const ACTIVE_ROLE_CREATED_AT_HEADER = 'x-cauppo-active-role-created-at'
const ACTIVE_ROLE_IDLE_EXPIRES_AT_HEADER = 'x-cauppo-active-role-idle-expires-at'
const ACTIVE_ROLE_ABSOLUTE_EXPIRES_AT_HEADER = 'x-cauppo-active-role-absolute-expires-at'

export type ActiveRoleReadEnvelope = {
  outcome: AuthActiveRoleReadSuccessResponse
  session: Pick<
    ActiveRoleSessionSummary,
    'activeRoleSessionRef' | 'sessionVersion' | 'createdAt' | 'idleExpiresAt' | 'absoluteExpiresAt'
  > | null
}

export type ActiveRoleRefreshEnvelope = {
  outcome: AuthActiveRoleRefreshSuccessResponse
  activeRoleSessionRef: string | null
}

const readNumberHeader = (headers: Headers, headerName: string) => {
  const rawValue = headers.get(headerName)

  if (!rawValue) {
    return null
  }

  const value = Number(rawValue)

  return Number.isFinite(value) ? value : null
}

export const toActiveRoleReadEnvelope = (
  outcome: AuthActiveRoleReadSuccessResponse,
  headers?: Headers,
): ActiveRoleReadEnvelope => {
  if (!headers) {
    return {
      outcome,
      session: null,
    }
  }

  const activeRoleSessionRef = headers.get(ACTIVE_ROLE_REF_HEADER)
  const sessionVersion = readNumberHeader(headers, ACTIVE_ROLE_SESSION_VERSION_HEADER)
  const createdAt = headers.get(ACTIVE_ROLE_CREATED_AT_HEADER)
  const idleExpiresAt = headers.get(ACTIVE_ROLE_IDLE_EXPIRES_AT_HEADER)
  const absoluteExpiresAt = headers.get(ACTIVE_ROLE_ABSOLUTE_EXPIRES_AT_HEADER)

  if (
    !activeRoleSessionRef ||
    sessionVersion === null ||
    !createdAt ||
    !idleExpiresAt ||
    !absoluteExpiresAt
  ) {
    return {
      outcome,
      session: null,
    }
  }

  return {
    outcome,
    session: {
      activeRoleSessionRef,
      sessionVersion,
      createdAt,
      idleExpiresAt,
      absoluteExpiresAt,
    },
  }
}

export const toActiveRoleRefreshEnvelope = (
  outcome: AuthActiveRoleRefreshSuccessResponse,
  headers?: Headers,
): ActiveRoleRefreshEnvelope => ({
  outcome,
  activeRoleSessionRef: headers?.get(ACTIVE_ROLE_REF_HEADER) ?? null,
})

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<
      AuthAppOwnedLoginSuccessResponse,
      AuthAppOwnedLoginRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/login',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    forgotPassword: builder.mutation<
      AuthForgotPasswordSuccessResponse,
      AuthForgotPasswordRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/forgot-password',
        method: 'POST',
        body,
      }),
    }),
    register: builder.mutation<
      AuthAppOwnedRegisterSuccessResponse,
      AuthAppOwnedRegisterRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/register',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    activeRoleCreate: builder.mutation<
      AuthActiveRoleSessionSuccessResponse,
      AuthActiveRoleCreateRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/active-role',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    myRoles: builder.query<AuthMyRolesSuccessResponse, void>({
      query: () => '/v1/auth/my-roles',
      providesTags: ['Auth'],
    }),
    activeRoleRead: builder.query<ActiveRoleReadEnvelope, void>({
      query: () => '/v1/auth/active-role',
      transformResponse: (
        response: AuthActiveRoleReadSuccessResponse,
        meta: FetchBaseQueryMeta | undefined,
      ) => toActiveRoleReadEnvelope(response, meta?.response?.headers),
      providesTags: ['Auth'],
    }),
    activeRoleRefresh: builder.mutation<
      ActiveRoleRefreshEnvelope,
      AuthActiveRoleRefreshRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/active-role/refresh',
        method: 'POST',
        body,
      }),
      transformResponse: (
        response: AuthActiveRoleRefreshSuccessResponse,
        meta: FetchBaseQueryMeta | undefined,
      ) => toActiveRoleRefreshEnvelope(response, meta?.response?.headers),
      invalidatesTags: ['Auth'],
    }),
    activeRoleRevoke: builder.mutation<void, void>({
      query: () => ({
        url: '/v1/auth/active-role',
        method: 'DELETE',
      }),
      invalidatesTags: ['Auth'],
    }),
    resetPasswordValidate: builder.query<
      AuthFinalResetPasswordValidateSuccessResponse,
      { token: string }
    >({
      query: ({ token }) =>
        `/v1/auth/reset-password/validate?${new URLSearchParams({ token }).toString()}`,
    }),
    resetPassword: builder.mutation<
      AuthFinalResetPasswordSuccessResponse,
      AuthFinalResetPasswordRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/reset-password',
        method: 'POST',
        body,
      }),
    }),
  }),
  overrideExisting: false,
})

export const {
  useActiveRoleCreateMutation,
  useActiveRoleRefreshMutation,
  useActiveRoleRevokeMutation,
  useLazyActiveRoleReadQuery,
  useForgotPasswordMutation,
  useLoginMutation,
  useLazyMyRolesQuery,
  useMyRolesQuery,
  useRegisterMutation,
  useResetPasswordMutation,
  useResetPasswordValidateQuery,
} = authApi
