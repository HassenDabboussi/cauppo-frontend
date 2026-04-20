import type {
  AuthActiveRoleCreateRequest,
  AuthActiveRoleRefreshRequest,
  AuthActiveRoleRefreshSuccessResponse,
  AuthActiveRoleSessionSuccessResponse,
  AuthForgotPasswordRequest,
  AuthForgotPasswordSuccessResponse,
  AuthMyRolesSuccessResponse,
  AuthResetPasswordRequest,
  AuthResetPasswordSuccessResponse,
  AuthResetPasswordValidateSuccessResponse,
  AuthRegisterRequest,
  AuthRegisterSuccessResponse,
} from '@/contracts/rest/auth.contract'
import { baseApi } from '@/services/api/base-api'

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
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
    register: builder.mutation<AuthRegisterSuccessResponse, AuthRegisterRequest['body']>({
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
    activeRoleRead: builder.query<AuthActiveRoleSessionSuccessResponse, void>({
      query: () => '/v1/auth/active-role',
      providesTags: ['Auth'],
    }),
    activeRoleRefresh: builder.mutation<
      AuthActiveRoleRefreshSuccessResponse,
      AuthActiveRoleRefreshRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/active-role/refresh',
        method: 'POST',
        body,
      }),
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
      AuthResetPasswordValidateSuccessResponse,
      { userID: string; code: string }
    >({
      query: ({ userID, code }) =>
        `/v1/auth/reset-password/validate?${new URLSearchParams({ userID, code }).toString()}`,
    }),
    resetPassword: builder.mutation<
      AuthResetPasswordSuccessResponse,
      AuthResetPasswordRequest['body']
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
  useLazyMyRolesQuery,
  useMyRolesQuery,
  useRegisterMutation,
  useResetPasswordMutation,
  useResetPasswordValidateQuery,
} = authApi
