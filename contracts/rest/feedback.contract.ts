import type { CanonicalErrorResponse } from './error.contract'
import type { SessionOrderStatus } from './menu.contract'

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

export interface ManagerFeedbackOrderContextItem {
  name: string
  quantity: number
  itemPrice: number | null
  extrasPrice: number | null
  subtotal: number | null
  extras: ReadonlyArray<string>
}

export interface ManagerFeedbackOrderContext {
  id: string
  status: SessionOrderStatus | null
  tableNumber: string | null
  totalPrice: number | null
  createdAt: string | null
  servedAt: string | null
  acceptedBy:
    | {
        id: string | null
        name: string | null
      }
    | null
  items: ReadonlyArray<ManagerFeedbackOrderContextItem>
  itemCount: number | null
}

export interface ManagerFeedbackDetailResponse {
  feedbackId: string
  orderId: string
  customerId: string | null
  customerName: string | null
  customerEmail: string | null
  content: string | null
  rating: number
  status: FeedbackStatus
  createdAt: string
  readAt: string | null
  archivedAt: string | null
  updatedAt: string | null
  order: ManagerFeedbackOrderContext | null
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
  'Task 8 defines the active-role-only feedback REST contract around bearer verification plus X-Cauppo-Active-Role on the migrated protected routes.',
  'Customer submission remains projection-based and must not widen into a synchronous order-service eligibility lookup.',
  'Manager moderation remains the sole mutation surface for feedback lifecycle changes, including explicit ARCHIVED -> READ unarchive.',
  'Owner feedback access remains read-only and aggregate-first; Task 6 does not introduce owner moderation authority or realtime expansion.',
  'Current feedback-service route shapes are narrower than docs/api-contracts.md v0.5.7: request body uses content instead of comment, manager and owner responses are minimal migrated-route slices, and those discrepancies must stay explicit until documentation is refreshed.',
].join(' ')
