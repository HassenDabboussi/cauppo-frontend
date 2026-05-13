import {
  CUSTOMER_FEEDBACK_CONTRACT_NOTES,
  CUSTOMER_FEEDBACK_ENDPOINTS,
} from '@/contracts/rest/customer-feedback.contract'
import type {
  CustomerFeedbackDetail,
  CustomerFeedbackErrorResponse,
  CustomerFeedbackHistoryResponse,
  CustomerFeedbackSubmitRequest,
  CustomerFeedbackSubmitResponse,
} from '@/contracts/rest/customer-feedback.contract'
import { describe, expect, it } from 'vitest'

const feedbackHistoryFixture = {
  feedback: [
    {
      id: 'fb-001',
      orderId: 'ord-001',
      restaurantName: 'Spizzala',
      restaurantLogoUrl: 'https://cdn.cauppo.app/logos/spizzala.png',
      rating: 5,
      comment: 'Excellent food and fast service!',
      orderTotal: 45.5,
      tableNumber: 'Table 5',
      createdAt: '2025-11-25T15:30:00Z',
    },
  ],
  pagination: {
    total: 1,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
} satisfies CustomerFeedbackHistoryResponse

const feedbackDetailFixture = {
  id: 'fb-001',
  orderId: 'ord-001',
  restaurantName: 'Spizzala',
  rating: 5,
  comment: 'Excellent food and fast service!',
  createdAt: '2025-11-26T15:30:00Z',
  order: {
    tableNumber: 'Table 5',
    totalPrice: 45.5,
    itemCount: 3,
    createdAt: '2025-11-26T14:30:00Z',
  },
} satisfies CustomerFeedbackDetail

const submitRequestFixture = {
  body: {
    orderId: 'ord-001',
    rating: 5,
    comment: 'Excellent food and fast service!',
  },
} satisfies CustomerFeedbackSubmitRequest

const submitResponseFixture = {
  id: 'fb-001',
  orderId: 'ord-001',
  restaurantId: 'rest-001',
  rating: 5,
  comment: 'Excellent food and fast service!',
  status: 'SUBMITTED',
  createdAt: '2025-11-26T15:30:00Z',
} satisfies CustomerFeedbackSubmitResponse

const alreadySubmittedError = {
  error: {
    code: 'FEEDBACK_EXISTS',
    message: 'Feedback already submitted for this order',
  },
  traceId: 'trace-customer-feedback-409-001',
  timestamp: '2026-05-07T13:33:00Z',
  path: '/v1/feedback',
} satisfies CustomerFeedbackErrorResponse

describe('CDC Consumer Contract - Customer feedback boundary', () => {
  it('freezes customer feedback submit, history, and detail endpoints', () => {
    expect(CUSTOMER_FEEDBACK_ENDPOINTS.history).toBe('/v1/customer/feedback')
    expect(CUSTOMER_FEEDBACK_ENDPOINTS.submit).toBe('/v1/feedback')
    expect(CUSTOMER_FEEDBACK_ENDPOINTS.detail('fb-001')).toBe('/v1/feedback/fb-001')
  })

  it('preserves the customer feedback history and detail documents consumed by profile flows', () => {
    expect(feedbackHistoryFixture).toMatchObject({
      feedback: [
        {
          rating: 5,
          restaurantLogoUrl: expect.any(String),
          orderTotal: 45.5,
        },
      ],
      pagination: {
        total: 1,
      },
    })

    expect(feedbackDetailFixture).toMatchObject({
      rating: 5,
      order: {
        tableNumber: 'Table 5',
        totalPrice: 45.5,
      },
    })
  })

  it('keeps customer submit aligned to orderId, rating, and optional comment', () => {
    expect(submitRequestFixture).toEqual({
      body: {
        orderId: 'ord-001',
        rating: 5,
        comment: 'Excellent food and fast service!',
      },
    })
    expect(submitResponseFixture).toMatchObject({
      id: 'fb-001',
      status: 'SUBMITTED',
      comment: expect.any(String),
    })
  })

  it('records the service-mode-aware eligibility rule explicitly in the frozen contract notes', () => {
    expect(CUSTOMER_FEEDBACK_CONTRACT_NOTES).toMatch(/service-mode-aware/i)
    expect(CUSTOMER_FEEDBACK_CONTRACT_NOTES).toMatch(/waiter service becomes eligible at SERVED/i)
    expect(CUSTOMER_FEEDBACK_CONTRACT_NOTES).toMatch(/self-service becomes eligible at PAID/i)
  })

  it('keeps canonical duplicate-submit envelopes for customer feedback submission failures', () => {
    expect(alreadySubmittedError).toMatchObject({
      error: {
        code: 'FEEDBACK_EXISTS',
        message: expect.stringMatching(/already submitted/i),
      },
      path: '/v1/feedback',
    })
  })
})
