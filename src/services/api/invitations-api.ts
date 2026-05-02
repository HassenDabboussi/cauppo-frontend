import type {
  AcceptedInvitationResponse,
  DeclinedInvitationResponse,
  InvitationValidationResponse,
} from '../../../contracts/rest/invitations.contract'
import { INVITATION_ENDPOINTS } from '../../../contracts/rest/invitations.contract'
import { baseApi } from '@/services/api/base-api'

export const invitationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    validateInvitation: builder.query<InvitationValidationResponse, { token: string }>({
      query: ({ token }) => INVITATION_ENDPOINTS.validate(token),
      providesTags: (_result, _error, { token }) => [{ type: 'Invitation', id: token }],
    }),
    acceptInvitation: builder.mutation<AcceptedInvitationResponse, { token: string }>({
      query: ({ token }) => ({
        url: INVITATION_ENDPOINTS.accept(token),
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { token }) => [
        { type: 'Auth', id: 'ROLES' },
        { type: 'ManagerStaff', id: 'LIST' },
        { type: 'Invitation', id: token },
      ],
    }),
    declineInvitation: builder.mutation<DeclinedInvitationResponse, { token: string }>({
      query: ({ token }) => ({
        url: INVITATION_ENDPOINTS.decline(token),
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { token }) => [
        { type: 'ManagerStaff', id: 'LIST' },
        { type: 'Invitation', id: token },
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  useAcceptInvitationMutation,
  useDeclineInvitationMutation,
  useValidateInvitationQuery,
} = invitationsApi
