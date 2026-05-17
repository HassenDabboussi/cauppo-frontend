import { baseApi } from '@/services/api/base-api'

export interface UserProfile {
  id: string
  name: string
  email: string
  username: string
  avatarUrl: string | null
  roles: ReadonlyArray<{
    roleId: string
    role: string
    contextId: string | null
    contextType: string | null
    contextName: string | null
    isActive: boolean
  }>
}

export interface UpdateUserProfileRequest {
  name: string
}

export const profileApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUserProfile: builder.query<UserProfile, void>({
      query: () => ({
        url: '/v1/users/me',
      }),
      providesTags: ['UserProfile'],
    }),

    updateUserProfile: builder.mutation<UserProfile, UpdateUserProfileRequest>({
      query: (body) => ({
        url: '/v1/users/me',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['UserProfile'],
    }),
  }),
})

export const { useGetUserProfileQuery, useUpdateUserProfileMutation } = profileApi
