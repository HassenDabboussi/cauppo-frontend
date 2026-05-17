import {
  CUSTOMER_SESSION_CONTRACT_NOTES,
  CUSTOMER_SESSION_ENDPOINTS,
  CUSTOMER_SESSION_PARTICIPATION_MODES,
} from '@/contracts/rest/customer-session.contract'
import type {
  CreateCustomerSessionSuccessResponse,
  CustomerSessionErrorResponse,
  GetActiveCustomerSessionSuccessResponse,
  GetCustomerSessionSuccessResponse,
  JoinCustomerSessionSuccessResponse,
  UpdateCustomerSessionReadinessSuccessResponse,
} from '@/contracts/rest/customer-session.contract'
import { describe, expect, it } from 'vitest'

const activeLookupWithoutSession = {
  tableSession: null,
  allowedModes: ['SHARED_ORDER', 'BROWSE_ONLY'],
} satisfies GetActiveCustomerSessionSuccessResponse

const activeLookupWithSession = {
  tableSession: {
    id: 'ts-001',
    tableId: '660e8400-e29b-41d4-a716-446655440001',
    tableNumber: 'Table 5',
    restaurantId: '770e8400-e29b-41d4-a716-446655440002',
    status: 'ACTIVE',
    participantCount: 3,
    organizer: {
      userId: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Ahmed Ben Salem',
    },
    allowedModes: ['SHARED_ORDER', 'BROWSE_ONLY'],
  },
} satisfies GetActiveCustomerSessionSuccessResponse

const createSessionFixture = {
  tableSession: {
    id: 'ts-001',
    tableId: '660e8400-e29b-41d4-a716-446655440001',
    status: 'ACTIVE',
    participantCount: 1,
  },
  participant: {
    id: 'tsp-001',
    role: 'ORGANIZER',
    participationMode: 'SHARED_ORDER',
  },
} satisfies CreateCustomerSessionSuccessResponse

const joinSessionSharedFixture = {
  tableSession: {
    id: 'ts-001',
    status: 'ACTIVE',
    participantCount: 2,
  },
  participant: {
    id: 'tsp-002',
    role: 'PARTICIPANT',
    participationMode: 'SHARED_ORDER',
  },
} satisfies JoinCustomerSessionSuccessResponse

const joinSessionBrowseOnlyFixture = {
  tableSession: {
    id: 'ts-001',
    status: 'ACTIVE',
    participantCount: 3,
  },
  participant: {
    id: 'tsp-003',
    role: 'PARTICIPANT',
    participationMode: 'BROWSE_ONLY',
  },
} satisfies JoinCustomerSessionSuccessResponse

const sessionViewFixture = {
  tableSession: {
    id: 'ts-001',
    tableId: '660e8400-e29b-41d4-a716-446655440001',
    tableNumber: 'Table 5',
    status: 'ACTIVE',
    participantCount: 2,
    myParticipationMode: 'SHARED_ORDER',
  },
  sharedCart: {
    participants: [
      {
        participantId: 'tsp-001',
        customerId: 'customer-001',
        displayName: 'Ahmed Ben Salem',
        role: 'ORGANIZER',
        ready: true,
        subtotal: 27.5,
        lines: [
          {
            id: 'cart-line-001',
            menuItemId: 'item-001',
            quantity: 2,
            notes: 'No onions',
            selectedExtras: ['extra-001'],
            lineTotal: 19,
            ownerParticipantId: 'tsp-001',
            canEdit: true,
            canRemove: true,
          },
        ],
      },
    ],
    tableTotal: 27.5,
  },
  placedOrder: null,
} satisfies GetCustomerSessionSuccessResponse

const finalReadyFixture = {
  tableSessionId: 'ts-001',
  participantId: 'tsp-002',
  ready: true,
  placedOrder: {
    id: 'ord-001',
    status: 'PENDING',
    totalPrice: 45.5,
    confirmationPath: '/checkout/confirmation?orderId=ord-001',
    participantSections: sessionViewFixture.sharedCart.participants,
  },
} satisfies UpdateCustomerSessionReadinessSuccessResponse

const validationError = {
  error: {
    code: 'VALIDATION_ERROR',
    message: 'validation failed',
    details: [
      {
        field: 'participationMode',
        message: 'participationMode must be SHARED_ORDER or BROWSE_ONLY',
      },
    ],
  },
  traceId: 'trace-customer-session-400-001',
  timestamp: '2026-05-07T12:00:00Z',
  path: '/v1/customer/table-sessions/ts-001/participants',
} satisfies CustomerSessionErrorResponse

describe('CDC Consumer Contract - Customer table-session boundary', () => {
  it('freezes active lookup, create, join, read, and readiness endpoints', () => {
    expect(CUSTOMER_SESSION_ENDPOINTS.active).toBe('/v1/customer/table-sessions/active')
    expect(CUSTOMER_SESSION_ENDPOINTS.collection).toBe('/v1/customer/table-sessions')
    expect(CUSTOMER_SESSION_ENDPOINTS.byId('ts-001')).toBe('/v1/customer/table-sessions/ts-001')
    expect(CUSTOMER_SESSION_ENDPOINTS.participants('ts-001')).toBe(
      '/v1/customer/table-sessions/ts-001/participants',
    )
    expect(CUSTOMER_SESSION_ENDPOINTS.readiness('ts-001')).toBe(
      '/v1/customer/table-sessions/ts-001/readiness',
    )
  })

  it('allows only shared-order and browse-only active-session modes', () => {
    expect(activeLookupWithoutSession.allowedModes).toEqual(['SHARED_ORDER', 'BROWSE_ONLY'])
    expect(activeLookupWithSession.tableSession.allowedModes).toEqual([
      'SHARED_ORDER',
      'BROWSE_ONLY',
    ])
    expect(CUSTOMER_SESSION_PARTICIPATION_MODES).toEqual(['SHARED_ORDER', 'BROWSE_ONLY'])
  })

  it('keeps new-session creation organizer-only with SHARED_ORDER at the consumer boundary', () => {
    expect(createSessionFixture).toMatchObject({
      tableSession: {
        status: 'ACTIVE',
        participantCount: 1,
      },
      participant: {
        role: 'ORGANIZER',
        participationMode: 'SHARED_ORDER',
      },
    })
  })

  it('keeps later-diner join coverage explicit for SHARED_ORDER and BROWSE_ONLY only', () => {
    expect(joinSessionSharedFixture.participant.participationMode).toBe('SHARED_ORDER')
    expect(joinSessionBrowseOnlyFixture.participant.participationMode).toBe('BROWSE_ONLY')
    expect(CUSTOMER_SESSION_CONTRACT_NOTES).toMatch(/accepts SHARED_ORDER or BROWSE_ONLY/i)
  })

  it('preserves shared-cart participant sections and table total in the session read', () => {
    expect(sessionViewFixture).toMatchObject({
      tableSession: {
        myParticipationMode: 'SHARED_ORDER',
      },
      sharedCart: {
        tableTotal: 27.5,
        participants: [
          {
            displayName: 'Ahmed Ben Salem',
            ready: true,
            lines: [
              {
                ownerParticipantId: 'tsp-001',
                canEdit: true,
                canRemove: true,
              },
            ],
          },
        ],
      },
      placedOrder: null,
    })
  })

  it('returns placedOrder when final readiness places the table order', () => {
    expect(finalReadyFixture).toMatchObject({
      ready: true,
      placedOrder: {
        id: expect.any(String),
        status: 'PENDING',
        confirmationPath: '/checkout/confirmation?orderId=ord-001',
      },
    })
  })

  it('keeps canonical validation-error envelopes for invalid join requests', () => {
    expect(validationError).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        details: [
          {
            field: 'participationMode',
            message: expect.stringMatching(/SHARED_ORDER or BROWSE_ONLY/),
          },
        ],
      },
    })
  })
})
