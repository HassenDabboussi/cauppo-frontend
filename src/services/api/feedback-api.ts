import type { OwnerFeedbackResponse } from '../../../contracts/rest/owner-feedback.contract'
import { OWNER_FEEDBACK_ENDPOINTS } from '../../../contracts/rest/owner-feedback.contract'
import { baseApi } from '@/services/api/base-api'

const ownerFeedbackTag = {
  type: 'OwnerFeedback' as const,
  id: 'owner-feedback',
}

export const feedbackApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOwnerFeedback: builder.query<OwnerFeedbackResponse, void>({
      query: () => OWNER_FEEDBACK_ENDPOINTS.list,
      providesTags: () => [ownerFeedbackTag],
    }),
  }),
  overrideExisting: false,
})

export const { useGetOwnerFeedbackQuery } = feedbackApi