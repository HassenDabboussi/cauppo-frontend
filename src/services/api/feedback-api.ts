import { baseApi } from '@/services/api/base-api'
import type { OwnerFeedbackResponse } from '../../../contracts/rest/feedback.contract'
import { FEEDBACK_ENDPOINTS } from '../../../contracts/rest/feedback.contract'

const ownerFeedbackTag = {
  type: 'OwnerFeedback' as const,
  id: 'owner-feedback',
}

export const feedbackApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOwnerFeedback: builder.query<OwnerFeedbackResponse, void>({
      query: () => FEEDBACK_ENDPOINTS.ownerList,
      providesTags: () => [ownerFeedbackTag],
    }),
  }),
  overrideExisting: false,
})

export const { useGetOwnerFeedbackQuery } = feedbackApi
