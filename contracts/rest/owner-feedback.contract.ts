import type { CanonicalErrorResponse } from './error.contract'

export const OWNER_FEEDBACK_ENDPOINTS = {
  list: '/v1/owner/feedback',
} as const

export type OwnerFeedbackStatus = 'SUBMITTED' | 'READ' | 'ARCHIVED'

export interface OwnerFeedbackItem {
  feedbackId: string
  orderId: string
  rating: number
  status: OwnerFeedbackStatus
  createdAt: string
}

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

export type OwnerFeedbackErrorResponse = CanonicalErrorResponse