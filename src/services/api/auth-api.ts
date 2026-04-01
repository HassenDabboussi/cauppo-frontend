import type {
  AuthLoginRequest,
  AuthLoginSuccessResponse,
  AuthLogoutSuccessResponse,
  AuthMyRolesSuccessResponse,
  AuthRefreshRequest,
  AuthRefreshSuccessResponse,
  AuthRegisterRequest,
  AuthRegisterSuccessResponse,
  AuthSelectRoleRequest,
  AuthSelectRoleSuccessResponse,
} from '@/contracts/rest/auth.contract'
import { baseApi } from '@/services/api/base-api'

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation<
      AuthRegisterSuccessResponse,
      AuthRegisterRequest['body']
    >({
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
    selectRole: builder.mutation<
      AuthSelectRoleSuccessResponse,
      AuthSelectRoleRequest['body']
    >({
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
    refresh: builder.mutation<
      AuthRefreshSuccessResponse,
      AuthRefreshRequest['body']
    >({
      query: (body) => ({
        url: '/v1/auth/refresh',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    logout: builder.mutation<AuthLogoutSuccessResponse, void>({
      query: () => ({
        url: '/v1/auth/logout',
        method: 'POST',
      }),
      invalidatesTags: ['Auth'],
    }),
  }),
  overrideExisting: false,
})

export const {
  useLoginMutation,
  useLogoutMutation,
  useMyRolesQuery,
  useRefreshMutation,
  useRegisterMutation,
  useSelectRoleMutation,
} = authApi