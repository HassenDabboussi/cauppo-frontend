import { configureStore } from '@reduxjs/toolkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RolePayload } from '@/contracts/rest/auth.contract'
import {
  CONTRACT_NOTES,
  type CustomerFeedbackSubmitRequest,
  type CustomerFeedbackSubmitSuccessResponse,
  FEEDBACK_ENDPOINTS,
  type FeedbackErrorResponse,
  type ManagerFeedbackDetailResponse,
  type ManagerFeedbackListResponse,
  type ManagerFeedbackMutationResponse,
  type OwnerFeedbackResponse,
} from '@/contracts/rest/feedback.contract'
import { baseApi } from '@/services/api/base-api'
import { feedbackApi } from '@/services/api/feedback-api'
import { createInitialAuthEntryState, type AuthState, authReducer } from '@/store/auth-slice'

const selectedRole = {
  roleId: 'role-owner',
  role: 'OWNER',
  contextId: 'organization-123',
  contextType: 'ORGANIZATION',
  contextName: 'Cauppo Ownership Group',
} satisfies RolePayload

const baseAuthState: AuthState = {
  tokenSet: {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    idToken: 'id-token',
    tokenType: 'Bearer',
    scope: 'openid profile',
    accessTokenExpiresAt: '2026-04-24T19:00:00.000Z',
  },
  binding: {
    issuer: 'https://auth.example.com',
    subject: 'owner-123',
    sid: 'sid-owner-123',
    clientId: 'cauppo-web-pkce',
    authTime: '2026-04-24T11:00:00.000Z',
    sessionExpiresAt: '2026-04-24T19:00:00.000Z',
    refreshExpiresAt: '2026-04-25T11:00:00.000Z',
  },
  roles: [selectedRole],
  activeRole: {
    activeRoleSessionRef: 'ars_owner_123',
    sessionVersion: 1,
    selectedRole,
    createdAt: '2026-04-24T11:00:00.000Z',
    idleExpiresAt: '2026-04-24T19:00:00.000Z',
    absoluteExpiresAt: '2026-05-01T11:00:00.000Z',
  },
  user: {
    id: 'owner-123',
    name: 'Owner User',
    email: 'owner@cauppo.test',
    username: 'owner_user',
  },
  entry: createInitialAuthEntryState(),
  recovery: null,
  isInitialized: true,
}

const createStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: baseAuthState,
    },
  })

const jsonHeaders = {
  'content-type': 'application/json; charset=utf-8',
}

const customerSubmitRequest = {
  headers: {
    authorization: 'Bearer customer-token',
    'x-cauppo-active-role': 'ars_customer_123',
  },
  body: {
    orderId: 'ord-001',
    content: 'Fast service and great pizza.',
    rating: 5,
  },
} satisfies CustomerFeedbackSubmitRequest

const customerSubmitResponse = {
  feedbackId: 'fb-001',
  orderId: 'ord-001',
  status: 'SUBMITTED',
} satisfies CustomerFeedbackSubmitSuccessResponse

const managerFeedbackList = {
  items: [
    {
      feedbackId: 'fb-001',
      orderId: 'ord-001',
      rating: 5,
      status: 'SUBMITTED',
      createdAt: '2026-04-24T12:00:00Z',
    },
    {
      feedbackId: 'fb-002',
      orderId: 'ord-002',
      rating: 3,
      status: 'READ',
      createdAt: '2026-04-24T12:05:00Z',
    },
  ],
} satisfies ManagerFeedbackListResponse

const managerFeedbackDetail = {
  feedbackId: 'fb-001',
  orderId: 'ord-001',
  customerId: 'customer-001',
  content: 'Fast service and great pizza.',
  rating: 5,
  status: 'SUBMITTED',
} satisfies ManagerFeedbackDetailResponse

const managerMarkReadResponse = {
  feedbackId: 'fb-001',
  status: 'READ',
} satisfies ManagerFeedbackMutationResponse

const ownerFeedbackResponse = {
  total: 2,
  items: [
    {
      feedbackId: 'fb-001',
      orderId: 'ord-001',
      rating: 5,
      status: 'SUBMITTED',
      createdAt: '2026-04-24T12:00:00Z',
    },
    {
      feedbackId: 'fb-002',
      orderId: 'ord-002',
      rating: 4,
      status: 'READ',
      createdAt: '2026-04-24T12:05:00Z',
    },
  ],
  byRestaurant: [
    {
      restaurantId: 'rest-001',
      total: 2,
      averageRating: 4.5,
      items: [
        {
          feedbackId: 'fb-001',
          orderId: 'ord-001',
          rating: 5,
          status: 'SUBMITTED',
          createdAt: '2026-04-24T12:00:00Z',
        },
        {
          feedbackId: 'fb-002',
          orderId: 'ord-002',
          rating: 4,
          status: 'READ',
          createdAt: '2026-04-24T12:05:00Z',
        },
      ],
    },
  ],
} satisfies OwnerFeedbackResponse

const forbiddenError = {
  error: {
    code: 'FORBIDDEN',
    message: 'Forbidden',
  },
  traceId: 'trace-feedback-403-001',
  timestamp: '2026-04-24T12:30:00Z',
  path: '/v1/manager/feedback',
} satisfies FeedbackErrorResponse

let fetchMock: ReturnType<typeof vi.fn>
const NativeRequest = Request

const readHeader = (callIndex: number, headerName: string) => {
  const [input, init] = fetchMock.mock.calls[callIndex] ?? []

  if (input instanceof Request) {
    return input.headers.get(headerName)
  }

  return new Headers(init?.headers).get(headerName)
}

const readUrl = (callIndex: number) => {
  const [input] = fetchMock.mock.calls[callIndex] ?? []

  if (input instanceof Request) {
    return input.url
  }

  return String(input)
}

describe('CDC Consumer Contract - Feedback REST', () => {
  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal(
      'Request',
      class extends NativeRequest {
        constructor(
          input: ConstructorParameters<typeof Request>[0],
          init?: ConstructorParameters<typeof Request>[1],
        ) {
          super(
            typeof input === 'string' && input.startsWith('/')
              ? new URL(input, 'http://localhost').toString()
              : input,
            init,
          )
        }
      },
    )
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps customer submit, manager moderation, and owner read-only payload slices explicit', () => {
    expect(FEEDBACK_ENDPOINTS.submit).toBe('/v1/feedback')
    expect(FEEDBACK_ENDPOINTS.managerList).toBe('/v1/manager/feedback')
    expect(FEEDBACK_ENDPOINTS.managerMarkRead('fb-001')).toBe('/v1/manager/feedback/fb-001/read')
    expect(FEEDBACK_ENDPOINTS.ownerList).toBe('/v1/owner/feedback')

    expect(customerSubmitRequest).toMatchObject({
      headers: {
        authorization: expect.stringMatching(/^Bearer\s+/),
        'x-cauppo-active-role': expect.any(String),
      },
      body: {
        orderId: expect.any(String),
        rating: 5,
      },
    })
    expect(customerSubmitResponse).toEqual({
      feedbackId: 'fb-001',
      orderId: 'ord-001',
      status: 'SUBMITTED',
    })
    expect(managerFeedbackList.items).toHaveLength(2)
    expect(managerFeedbackDetail).toMatchObject({
      customerId: expect.any(String),
      content: expect.any(String),
      status: 'SUBMITTED',
    })
    expect(managerMarkReadResponse.status).toBe('READ')
    expect(ownerFeedbackResponse).toMatchObject({
      total: 2,
      items: expect.any(Array),
      byRestaurant: [
        {
          restaurantId: 'rest-001',
          total: 2,
          averageRating: 4.5,
        },
      ],
    })
    expect(forbiddenError).toMatchObject({
      error: {
        code: 'FORBIDDEN',
        message: expect.any(String),
      },
      traceId: expect.any(String),
      timestamp: expect.any(String),
      path: '/v1/manager/feedback',
    })
    expect(CONTRACT_NOTES).toMatch(/active-role-only/i)
    expect(CONTRACT_NOTES).toMatch(/projection-based/i)
    expect(CONTRACT_NOTES).toMatch(/manager moderation remains the sole mutation surface/i)
    expect(CONTRACT_NOTES).toMatch(/owner feedback access remains read-only and aggregate-first/i)
    expect(CONTRACT_NOTES).toMatch(/docs\/api-contracts\.md v0\.5\.7/i)
  })

  it('sends only bearer plus X-Cauppo-Active-Role for owner feedback reads', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(ownerFeedbackResponse), {
        status: 200,
        headers: jsonHeaders,
      }),
    )

    const store = createStore()

    await store.dispatch(feedbackApi.endpoints.getOwnerFeedback.initiate()).unwrap()

    expect(readUrl(0)).toContain(FEEDBACK_ENDPOINTS.ownerList)
    expect(readHeader(0, 'authorization')).toBe('Bearer access-token')
    expect(readHeader(0, 'x-cauppo-active-role')).toBe('ars_owner_123')
    expect(readHeader(0, 'x-trace-id')).toMatch(/.+/)
    expect(readHeader(0, 'x-cauppo-zitadel-sid')).toBeNull()
    expect(readHeader(0, 'x-cauppo-client-id')).toBeNull()
  })
})
