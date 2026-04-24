import {
  FEEDBACK_ENDPOINTS,
  type FeedbackErrorResponse,
  type FeedbackStatus,
  type OwnerFeedbackByRestaurant,
  type OwnerFeedbackItem,
  type OwnerFeedbackResponse,
} from './feedback.contract'

export const OWNER_FEEDBACK_ENDPOINTS = {
  list: FEEDBACK_ENDPOINTS.ownerList,
} as const

export type OwnerFeedbackStatus = FeedbackStatus

export type { OwnerFeedbackByRestaurant, OwnerFeedbackItem, OwnerFeedbackResponse }

export type OwnerFeedbackErrorResponse = FeedbackErrorResponse
