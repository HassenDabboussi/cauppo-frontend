import type {
  AuthForgotPasswordRequest,
  AuthForgotPasswordSuccessResponse,
  AuthLoginRequest,
  AuthLoginSuccessResponse,
  AuthLogoutRequest,
  AuthLogoutSuccessResponse,
  AuthMyRolesSuccessResponse,
  AuthRefreshRequest,
  AuthRefreshSuccessResponse,
  AuthResetPasswordRequest,
  AuthResetPasswordSuccessResponse,
  AuthResetPasswordValidateSuccessResponse,
  AuthRegisterRequest,
  AuthRegisterSuccessResponse,
  AuthSelectRoleRequest,
  AuthSelectRoleSuccessResponse,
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
    login: builder.mutation<AuthLoginSuccessResponse, AuthLoginRequest['body']>({
      query: (body) => ({
        url: '/v1/auth/login',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    selectRole: builder.mutation<AuthSelectRoleSuccessResponse, AuthSelectRoleRequest['body']>({
      query: (body) => ({
        url: '/v1/auth/select-role',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    myRoles: builder.query<AuthMyRolesSuccessResponse, void>({
      query: () => '/v1/auth/my-roles',
      providesTags: ['Auth'],
    }),
    refresh: builder.mutation<AuthRefreshSuccessResponse, AuthRefreshRequest['body']>({
      query: (body) => ({
        url: '/v1/auth/refresh',
        method: 'POST',
        body,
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
    logout: builder.mutation<AuthLogoutSuccessResponse, AuthLogoutRequest['body']>({
      query: (body) => ({
        url: '/v1/auth/logout',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
  }),
  overrideExisting: false,
})


export const {
  useForgotPasswordMutation,
  useLoginMutation,
  useLogoutMutation,
  useMyRolesQuery,
  useRefreshMutation,
  useRegisterMutation,
  useResetPasswordMutation,
  useResetPasswordValidateQuery,
  useSelectRoleMutation,
} = authApi
