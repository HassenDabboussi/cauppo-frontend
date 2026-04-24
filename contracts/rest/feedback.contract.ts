import type { CanonicalErrorResponse } from './error.contract'

export const FEEDBACK_ENDPOINTS = {
  submit: '/v1/feedback',
  detail: (feedbackId: string) => `/v1/feedback/${feedbackId}`,
  managerList: '/v1/manager/feedback',
  managerDetail: (feedbackId: string) => `/v1/manager/feedback/${feedbackId}`,
  managerMarkRead: (feedbackId: string) => `/v1/manager/feedback/${feedbackId}/read`,
  managerArchive: (feedbackId: string) => `/v1/manager/feedback/${feedbackId}/archive`,
  managerUnarchive: (feedbackId: string) => `/v1/manager/feedback/${feedbackId}/unarchive`,
  ownerList: '/v1/owner/feedback',
  ownerRestaurant: (restaurantId: string) => `/v1/owner/restaurants/${restaurantId}/feedback`,
} as const

export type FeedbackStatus = 'SUBMITTED' | 'READ' | 'ARCHIVED'

export interface FeedbackProtectedHeaders {
  authorization: string
  'x-cauppo-active-role': string
}

export interface CustomerFeedbackSubmitRequest {
  headers: FeedbackProtectedHeaders
  body: {
    orderId: string
    content?: string | null
    rating: number
  }
}

export interface CustomerFeedbackSubmitSuccessResponse {
  feedbackId: string
  orderId: string
  status: FeedbackStatus
}

export interface FeedbackListItem {
  feedbackId: string
  orderId: string
  rating: number
  status: FeedbackStatus
  createdAt: string
}

export interface ManagerFeedbackListRequest {
  headers: FeedbackProtectedHeaders
  query?: {
    status?: FeedbackStatus
  }
}

export interface ManagerFeedbackListResponse {
  items: ReadonlyArray<FeedbackListItem>
}

export interface ManagerFeedbackDetailResponse {
  feedbackId: string
  orderId: string
  customerId: string
  content: string | null
  rating: number
  status: FeedbackStatus
}

export interface ManagerFeedbackMutationRequest {
  headers: FeedbackProtectedHeaders
}

export interface ManagerFeedbackMutationResponse {
  feedbackId: string
  status: FeedbackStatus
}

export interface OwnerFeedbackItem extends FeedbackListItem {}

export interface OwnerFeedbackByRestaurant {
  restaurantId: string
  total: number
  averageRating: number | null
  items: ReadonlyArray<OwnerFeedbackItem>
}

export interface OwnerFeedbackResponse {
  total: number
  items: ReadonlyArray<OwnerFeedbackItem>
  byRestaurant: ReadonlyArray<OwnerFeedbackByRestaurant>
}

export type FeedbackErrorResponse = CanonicalErrorResponse

export const CONTRACT_NOTES = [
  'Task 6 defines the proof-only feedback REST contract around bearer verification plus X-Cauppo-Active-Role, while live runtime remains legacy-only until a later rollout phase.',
  'Customer submission remains projection-based and must not widen into a synchronous order-service eligibility lookup.',
  'Manager moderation remains the sole mutation surface for feedback lifecycle changes, including explicit ARCHIVED -> READ unarchive.',
  'Owner feedback access remains read-only and aggregate-first; Task 6 does not introduce owner moderation authority or realtime expansion.',
  'Current feedback-service route shapes are narrower than docs/api-contracts.md v0.5.7: request body uses content instead of comment, manager and owner responses are minimal proof-lane slices, and those discrepancies must stay explicit until documentation is refreshed.',
].join(' ')
