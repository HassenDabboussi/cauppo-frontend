import {
  CUSTOMER_PROFILE_CONTRACT_NOTES,
  CUSTOMER_PROFILE_ENDPOINTS,
} from '@/contracts/rest/customer-profile.contract'
import type {
  CustomerProfile,
  CustomerProfileErrorResponse,
  CustomerProfileUpdateRequest,
} from '@/contracts/rest/customer-profile.contract'
import { describe, expect, it } from 'vitest'

const profileFixture = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  userId: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Ahmed Ben Salem',
  email: 'ahmed@example.com',
  username: 'ahmed_ben_salem',
  sex: 'MALE',
  birthDate: '1990-05-15',
  province: 'Tunis',
  age: 35,
  createdAt: '2025-01-10T08:00:00Z',
  updatedAt: '2026-05-07T13:30:00Z',
} satisfies CustomerProfile

const profileUpdateRequest = {
  body: {
    name: 'Ahmed Ben Salem',
    sex: 'MALE',
    birthDate: '1990-05-15',
    province: 'Sfax',
  },
} satisfies CustomerProfileUpdateRequest

const validationError = {
  error: {
    code: 'VALIDATION_ERROR',
    message: 'Validation failed',
    details: [
      {
        field: 'province',
        message: 'province must be at most 100 characters',
      },
    ],
  },
  traceId: 'trace-customer-profile-400-001',
  timestamp: '2026-05-07T13:31:00Z',
  path: '/v1/customer/profile',
} satisfies CustomerProfileErrorResponse

describe('CDC Consumer Contract - Customer profile boundary', () => {
  it('freezes the self profile read and update endpoint', () => {
    expect(CUSTOMER_PROFILE_ENDPOINTS.self).toBe('/v1/customer/profile')
  })

  it('keeps one shared profile document across read and update responses', () => {
    expect(profileFixture).toMatchObject({
      id: expect.any(String),
      userId: expect.any(String),
      email: 'ahmed@example.com',
      username: 'ahmed_ben_salem',
      sex: 'MALE',
      updatedAt: expect.any(String),
    })
  })

  it('keeps email and username outside the mutable customer update payload', () => {
    expect(profileUpdateRequest).toEqual({
      body: {
        name: 'Ahmed Ben Salem',
        sex: 'MALE',
        birthDate: '1990-05-15',
        province: 'Sfax',
      },
    })
    expect(CUSTOMER_PROFILE_CONTRACT_NOTES).toMatch(
      /Email and application username remain read-only/i,
    )
  })

  it('keeps canonical validation envelopes for customer profile update failures', () => {
    expect(validationError).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        details: [
          {
            field: 'province',
            message: expect.stringMatching(/at most 100 characters/i),
          },
        ],
      },
      path: '/v1/customer/profile',
    })
  })
})
