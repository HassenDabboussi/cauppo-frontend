import {
  CUSTOMER_ORDER_CANCELLATION_GUARDRAILS,
  CUSTOMER_ORDER_CONTRACT_NOTES,
  CUSTOMER_ORDER_ENDPOINTS,
} from '@/contracts/rest/customer-orders.contract'
import type {
  CustomerActiveOrderHelper,
  CustomerOrderCancelSuccessResponse,
  CustomerOrderDetail,
  CustomerOrderErrorResponse,
  CustomerOrdersListResponse,
} from '@/contracts/rest/customer-orders.contract'
import { describe, expect, it } from 'vitest'

const ordersListFixture = {
  orders: [
    {
      id: 'ord-001',
      restaurantId: 'rest-001',
      restaurantName: 'Spizzala',
      restaurantLogoUrl: 'https://cdn.cauppo.app/logos/spizzala.png',
      tableNumber: 'Table 5',
      tableSessionId: 'ts-001',
      participationMode: 'SHARED_ORDER',
      status: 'PAID',
      totalPrice: 45.5,
      itemCount: 3,
      createdAt: '2025-11-25T14:30:00Z',
      fulfilledAt: '2025-11-25T15:00:00Z',
      paidAt: '2025-11-25T15:20:00Z',
      feedbackSubmitted: true,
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
} satisfies CustomerOrdersListResponse

const orderDetailFixture = {
  id: 'ord-001',
  restaurantId: 'rest-001',
  restaurantName: 'Spizzala',
  restaurantLogoUrl: 'https://cdn.cauppo.app/logos/spizzala.png',
  serviceMode: 'WAITER',
  tableNumber: 'Table 5',
  tableSessionId: 'ts-001',
  participationMode: 'SHARED_ORDER',
  status: 'PAID',
  totalPrice: 45.5,
  createdAt: '2025-11-25T14:30:00Z',
  acceptedAt: '2025-11-25T14:32:00Z',
  preparingAt: '2025-11-25T14:35:00Z',
  readyAt: '2025-11-25T14:55:00Z',
  servedAt: '2025-11-25T15:00:00Z',
  paidAt: '2025-11-25T15:20:00Z',
  feedbackSubmitted: true,
  items: [
    {
      id: 'oi-001',
      menuItemId: 'item-001',
      name: 'Margherita Pizza',
      quantity: 1,
      notes: 'Extra crispy',
      itemPrice: 12,
      extrasPrice: 1.5,
      subtotal: 13.5,
      extras: [
        {
          id: 'extra-001',
          name: 'Extra Cheese',
          price: 1.5,
        },
      ],
    },
  ],
  timeline: [
    {
      status: 'PENDING',
      timestamp: '2025-11-25T14:30:00Z',
    },
    {
      status: 'PAID',
      timestamp: '2025-11-25T15:20:00Z',
    },
  ],
} satisfies CustomerOrderDetail

const activeOrderFixture = {
  order: {
    id: 'ord-002',
    status: 'PREPARING',
    serviceMode: 'WAITER',
    tableId: 'table-001',
    tableSessionId: 'ts-001',
    participationMode: 'SHARED_ORDER',
    tableNumber: 'Table 5',
    restaurantId: 'rest-001',
    restaurantName: 'Spizzala',
    restaurantLogoUrl: 'https://cdn.cauppo.app/logos/spizzala.png',
    totalPrice: 22,
    itemCount: 2,
    createdAt: '2025-11-26T14:30:00Z',
  },
} satisfies CustomerActiveOrderHelper

const cancelSuccessFixture = {
  id: 'ord-003',
  status: 'CANCELLED',
  cancelledAt: '2025-11-26T14:35:00Z',
  updatedAt: '2025-11-26T14:35:00Z',
} satisfies CustomerOrderCancelSuccessResponse

const invalidTransitionError = {
  error: {
    code: 'INVALID_TRANSITION',
    message: 'Order cannot be cancelled',
  },
  traceId: 'trace-customer-orders-400-001',
  timestamp: '2026-05-07T13:32:00Z',
  path: '/v1/orders/ord-003/cancel',
} satisfies CustomerOrderErrorResponse

describe('CDC Consumer Contract - Customer order boundary', () => {
  it('freezes customer order read, active helper, and cancel endpoints', () => {
    expect(CUSTOMER_ORDER_ENDPOINTS.list).toBe('/v1/customer/orders')
    expect(CUSTOMER_ORDER_ENDPOINTS.detail('ord-001')).toBe('/v1/customer/orders/ord-001')
    expect(CUSTOMER_ORDER_ENDPOINTS.active).toBe('/v1/customer/orders/active')
    expect(CUSTOMER_ORDER_ENDPOINTS.cancel('ord-003')).toBe('/v1/orders/ord-003/cancel')
  })

  it('preserves the customer order history list and detail shapes used by profile pages', () => {
    expect(ordersListFixture).toMatchObject({
      orders: [
        {
          status: 'PAID',
          participationMode: 'SHARED_ORDER',
          feedbackSubmitted: true,
        },
      ],
      pagination: {
        total: 1,
        page: 1,
      },
    })

    expect(orderDetailFixture).toMatchObject({
      status: 'PAID',
      serviceMode: 'WAITER',
      items: [
        {
          menuItemId: 'item-001',
          extras: [
            {
              id: 'extra-001',
            },
          ],
        },
      ],
      timeline: [
        {
          status: 'PENDING',
        },
        {
          status: 'PAID',
        },
      ],
    })
  })

  it('keeps the active-order helper narrowed to the most recent non-terminal order or null', () => {
    expect(activeOrderFixture).toMatchObject({
      order: {
        status: 'PREPARING',
        serviceMode: 'WAITER',
        tableId: expect.any(String),
        itemCount: 2,
      },
    })
    expect(CUSTOMER_ORDER_CONTRACT_NOTES).toMatch(
      /most recent non-terminal customer-visible order or order null/i,
    )
  })

  it('freezes customer cancellation as PENDING-only even before the frontend mutation is wired', () => {
    expect(CUSTOMER_ORDER_CANCELLATION_GUARDRAILS).toEqual({
      allowedStatuses: ['PENDING'],
      organizerOnly: true,
      waiterModeOnly: true,
    })
    expect(cancelSuccessFixture.status).toBe('CANCELLED')
    expect(CUSTOMER_ORDER_CONTRACT_NOTES).toMatch(/PENDING-only/i)
  })

  it('keeps canonical invalid-transition envelopes for rejected customer cancellations', () => {
    expect(invalidTransitionError).toMatchObject({
      error: {
        code: 'INVALID_TRANSITION',
        message: expect.any(String),
      },
      path: '/v1/orders/ord-003/cancel',
    })
  })
})
