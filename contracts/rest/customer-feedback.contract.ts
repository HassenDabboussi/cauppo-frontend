import type { CanonicalErrorResponse } from './error.contract'

export const CUSTOMER_FEEDBACK_ENDPOINTS = {
  history: '/v1/customer/feedback',
  submit: '/v1/feedback',
  detail: (feedbackId: string) => `/v1/feedback/${encodeURIComponent(feedbackId)}`,
} as const

export interface CustomerFeedbackPagination {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

export interface CustomerFeedbackHistoryQuery {
  page?: number
  limit?: number
  rating?: number
  sortOrder?: 'asc' | 'desc'
}

export interface CustomerFeedbackSummary {
  id: string
  orderId: string
  restaurantName: string
  restaurantLogoUrl: string | null
  rating: number
  comment: string | null
  orderTotal: number | null
  tableNumber: string | null
  createdAt: string
}

export interface CustomerFeedbackHistoryResponse {
  feedback: ReadonlyArray<CustomerFeedbackSummary>
  pagination: CustomerFeedbackPagination
}

export interface CustomerFeedbackDetail {
  id: string
  orderId: string
  restaurantName: string
  rating: number
  comment: string | null
  createdAt: string
  order:
    | {
        tableNumber: string | null
        totalPrice: number | null
        itemCount: number | null
        createdAt: string | null
      }
    | null
}

export interface CustomerFeedbackSubmitRequest {
  body: {
    orderId: string
    rating: number
    comment?: string
  }
}

export interface CustomerFeedbackSubmitResponse {
  id: string
  orderId: string
  restaurantId: string
  rating: number
  comment: string | null
  status: 'SUBMITTED'
  createdAt: string
}

export type CustomerFeedbackErrorCode =
  | 'VALIDATION_ERROR'
  | 'ORDER_NOT_FULFILLED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'ORDER_NOT_FOUND'
  | 'FEEDBACK_EXISTS'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'

export interface CustomerFeedbackErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: CustomerFeedbackErrorCode
  }
}

export const CUSTOMER_FEEDBACK_CONTRACT_NOTES = [
  'Customer feedback submit, detail, and history remain feedback-service-owned boundaries in Sprint 27.',
  'POST /v1/feedback freezes the customer submit payload around orderId, rating, and optional comment and expects the persisted feedback document shape back.',
  'Customer feedback eligibility is service-mode-aware: waiter service becomes eligible at SERVED, while self-service becomes eligible at PAID when no servedAt transition exists.',
  'GET /v1/customer/feedback and GET /v1/feedback/{feedbackId} freeze the history and detail shapes consumed by the customer profile and order-feedback flows.',
].join(' ')
