import type { CanonicalErrorResponse } from './error.contract'

export const CUSTOMER_PROFILE_ENDPOINTS = {
  self: '/v1/customer/profile',
} as const

export type CustomerProfileSex = 'MALE' | 'FEMALE'

export interface CustomerProfile {
  id: string
  userId: string
  name: string
  email: string
  username: string
  sex: CustomerProfileSex | null
  birthDate: string | null
  province: string | null
  age: number | null
  createdAt: string
  updatedAt: string
}

export interface CustomerProfileUpdateRequest {
  body: {
    name?: string
    sex?: CustomerProfileSex | null
    birthDate?: string | null
    province?: string | null
  }
}

export type CustomerProfileErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INTERNAL_ERROR'

export interface CustomerProfileErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: CustomerProfileErrorCode
  }
}

export const CUSTOMER_PROFILE_CONTRACT_NOTES = [
  'Customer profile remains a user-service-owned customer boundary at GET and PUT /v1/customer/profile.',
  'Sprint 27 freezes one shared customer profile document for both the initial account read and the post-update mutation result.',
  'Email and application username remain read-only at the customer profile boundary and must not be accepted in the update payload.',
].join(' ')
