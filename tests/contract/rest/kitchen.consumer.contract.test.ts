/**
 * CDC Consumer Contract Test - Kitchen API Responses
 * Producer: order-service
 * Consumer: frontend kitchen surfaces
 *
 * These tests assert the minimum response shape required by the kitchen
 * Kanban display. If the producer does not satisfy these contracts, the
 * kitchen UI cannot render correctly.
 */

import { describe, expect, it } from 'vitest'
import type {
  KitchenQueueResponse,
  KitchenQueueOrder,
  KitchenPreparingResponse,
  KitchenPreparingOrder,
  KitchenReadyResponse,
  KitchenReadyOrder,
  KitchenCompletedResponse,
  KitchenCompletedOrder,
  KitchenStatsResponse,
  KitchenPrepareOrderResponse,
  KitchenReadyOrderResponse,
  KitchenMutationErrorResponse,
} from '@/contracts/rest/kitchen.contract'

// ------------------------------------------------------------------
// Fixtures
// ------------------------------------------------------------------

const kitchenQueueOrderFixture = {
  id: '880e8400-e29b-41d4-a716-446655440001',
  status: 'ACCEPTED' as const,
  serviceMode: 'WAITER' as const,
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  tableNumber: '7',
  tableSessionId: 'session-001',
  items: [
    {
      id: 'item-001',
      menuItemId: 'menu-001',
      menuItemName: 'Margherita Pizza',
      quantity: 2,
      notes: 'Extra cheese',
      itemPrice: 12.0,
      extrasPrice: 2.0,
      selectedExtras: [
        { id: 'extra-001', name: 'Olives', price: 1.0 },
      ],
    },
  ],
} satisfies KitchenQueueOrder

const kitchenQueueResponseFixture = {
  orders: [kitchenQueueOrderFixture],
  count: 1,
} satisfies KitchenQueueResponse

const kitchenPreparingOrderFixture = {
  id: '880e8400-e29b-41d4-a716-446655440002',
  status: 'PREPARING' as const,
  serviceMode: 'WAITER' as const,
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  tableNumber: '5',
  tableSessionId: 'session-002',
  items: [
    {
      id: 'item-002',
      menuItemId: 'menu-002',
      menuItemName: 'Caesar Salad',
      quantity: 1,
      notes: '',
      itemPrice: 8.5,
      extrasPrice: 0,
      selectedExtras: [],
    },
  ],
  prepared_by: 'chef-user-001',
  preparing_started_at: '2026-05-03T10:05:00Z',
} satisfies KitchenPreparingOrder

const kitchenPreparingResponseFixture = {
  orders: [kitchenPreparingOrderFixture],
  count: 1,
} satisfies KitchenPreparingResponse

const kitchenReadyOrderFixture = {
  id: '880e8400-e29b-41d4-a716-446655440003',
  status: 'READY' as const,
  serviceMode: 'SELF_SERVICE' as const,
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  tableNumber: '3',
  tableSessionId: null,
  items: [
    {
      id: 'item-003',
      menuItemId: 'menu-003',
      menuItemName: 'Grilled Salmon',
      quantity: 1,
      notes: 'No salt',
      itemPrice: 18.0,
      extrasPrice: 0,
      selectedExtras: [],
    },
  ],
  ready_at: '2026-05-03T10:15:00Z',
} satisfies KitchenReadyOrder

const kitchenReadyResponseFixture = {
  orders: [kitchenReadyOrderFixture],
  count: 1,
} satisfies KitchenReadyResponse

const kitchenCompletedOrderFixture = {
  id: '880e8400-e29b-41d4-a716-446655440004',
  status: 'SERVED' as const,
  serviceMode: 'WAITER' as const,
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  tableNumber: '12',
  tableSessionId: null,
  itemCount: 4,
  completionTime: '2026-05-03T14:25:00Z',
} satisfies KitchenCompletedOrder

const kitchenCompletedResponseFixture = {
  orders: [kitchenCompletedOrderFixture],
  count: 1,
} satisfies KitchenCompletedResponse

const kitchenStatsFixture = {
  queueCount: 3,
  preparingCount: 2,
  readyCount: 1,
  completedToday: 45,
} satisfies KitchenStatsResponse

const kitchenPrepareResponseFixture = {
  id: '880e8400-e29b-41d4-a716-446655440001',
  status: 'PREPARING' as const,
  prepared_by: 'chef-user-001',
  preparing_started_at: '2026-05-03T10:05:00Z',
} satisfies KitchenPrepareOrderResponse

const kitchenReadyResponseFixtureSingle = {
  id: '880e8400-e29b-41d4-a716-446655440002',
  status: 'READY' as const,
  ready_at: '2026-05-03T10:15:00Z',
} satisfies KitchenReadyOrderResponse

const kitchenForbiddenErrorFixture = {
  error: {
    code: 'FORBIDDEN' as const,
    message: 'User does not have CHEF role for this restaurant',
  },
  traceId: 'trace-001',
  timestamp: '2026-05-03T10:00:00Z',
  path: '/v1/orders/123/prepare',
} satisfies KitchenMutationErrorResponse

const kitchenNotFoundErrorFixture = {
  error: {
    code: 'ORDER_NOT_FOUND' as const,
    message: 'Order not found',
  },
} satisfies KitchenMutationErrorResponse

const kitchenInvalidTransitionErrorFixture = {
  error: {
    code: 'INVALID_STATE_TRANSITION' as const,
    message: 'Cannot transition order from READY to PREPARING',
  },
} satisfies KitchenMutationErrorResponse

// ------------------------------------------------------------------
// Contract Tests
// ------------------------------------------------------------------

describe('CDC Consumer Contract - GET /v1/kitchen/orders/queue', () => {
  it('response includes orders array with required Kanban fields', () => {
    expect(kitchenQueueResponseFixture).toMatchObject({
      orders: expect.any(Array),
      count: expect.any(Number),
    })
    expect(kitchenQueueResponseFixture.orders).toHaveLength(1)
  })

  it('each queue order includes tableNumber for display', () => {
    const order = kitchenQueueResponseFixture.orders[0]
    expect(order.tableNumber).toBe('7')
    expect(typeof order.tableNumber).toBe('string')
    expect(order.tableNumber.trim().length).toBeGreaterThan(0)
  })

  it('each queue order includes items with name, quantity, notes, and extras', () => {
    const order = kitchenQueueResponseFixture.orders[0]
    expect(order.items).toBeInstanceOf(Array)
    expect(order.items.length).toBeGreaterThan(0)

    const item = order.items[0]
    expect(item.menuItemName).toBe('Margherita Pizza')
    expect(item.quantity).toBe(2)
    expect(typeof item.notes).toBe('string')
    expect(item.selectedExtras).toBeInstanceOf(Array)
  })

  it('each queue order uses the shipped session context only', () => {
    const order = kitchenQueueResponseFixture.orders[0]
    expect(order.tableSessionId).toBeDefined()
    expect('sessionDinerCount' in order).toBe(false)
    expect('createdAt' in order).toBe(false)
  })
})

describe('CDC Consumer Contract - GET /v1/kitchen/orders/preparing', () => {
  it('response includes preparing orders with elapsed timer fields', () => {
    expect(kitchenPreparingResponseFixture).toMatchObject({
      orders: expect.any(Array),
      count: expect.any(Number),
    })
  })

  it('each preparing order includes preparing_started_at timestamp', () => {
    const order = kitchenPreparingResponseFixture.orders[0]
    expect(order.preparing_started_at).toBe('2026-05-03T10:05:00Z')
    expect(typeof order.preparing_started_at).toBe('string')
  })

  it('each preparing order includes prepared_by for attribution', () => {
    const order = kitchenPreparingResponseFixture.orders[0]
    expect(order.prepared_by).toBeDefined()
  })

  it('each preparing order excludes undocumented session and created timestamps', () => {
    const order = kitchenPreparingResponseFixture.orders[0]
    expect('sessionDinerCount' in order).toBe(false)
    expect('createdAt' in order).toBe(false)
  })
})

describe('CDC Consumer Contract - GET /v1/kitchen/orders/ready', () => {
  it('response includes ready orders with readyAt timestamp', () => {
    expect(kitchenReadyResponseFixture).toMatchObject({
      orders: expect.any(Array),
      count: expect.any(Number),
    })
  })

  it('each ready order includes ready_at for display', () => {
    const order = kitchenReadyResponseFixture.orders[0]
    expect(order.ready_at).toBe('2026-05-03T10:15:00Z')
    expect(typeof order.ready_at).toBe('string')
  })

  it('each ready order excludes undocumented session and created timestamps', () => {
    const order = kitchenReadyResponseFixture.orders[0]
    expect('sessionDinerCount' in order).toBe(false)
    expect('createdAt' in order).toBe(false)
  })
})

describe('CDC Consumer Contract - GET /v1/kitchen/orders/completed', () => {
  it('response includes completed orders with compact fields', () => {
    expect(kitchenCompletedResponseFixture).toMatchObject({
      orders: expect.any(Array),
      count: expect.any(Number),
    })
  })

  it('each completed order includes status and completionTime', () => {
    const order = kitchenCompletedResponseFixture.orders[0]
    expect(order.status).toBe('SERVED')
    expect(order.completionTime).toBeDefined()
    expect(order.itemCount).toBeDefined()
  })
})

describe('CDC Consumer Contract - GET /v1/kitchen/stats', () => {
  it('response includes all four counter fields', () => {
    expect(kitchenStatsFixture).toMatchObject({
      queueCount: expect.any(Number),
      preparingCount: expect.any(Number),
      readyCount: expect.any(Number),
      completedToday: expect.any(Number),
    })
  })
})

describe('CDC Consumer Contract - POST /v1/orders/:id/prepare', () => {
  it('success response includes new status and timestamps', () => {
    expect(kitchenPrepareResponseFixture).toMatchObject({
      id: expect.any(String),
      status: 'PREPARING',
      prepared_by: expect.any(String),
      preparing_started_at: expect.any(String),
    })
  })
})

describe('CDC Consumer Contract - POST /v1/orders/:id/ready', () => {
  it('success response includes new status and ready_at', () => {
    expect(kitchenReadyResponseFixtureSingle).toMatchObject({
      id: expect.any(String),
      status: 'READY',
      ready_at: expect.any(String),
    })
  })
})

describe('CDC Consumer Contract - Kitchen Mutation Errors', () => {
  it('403 FORBIDDEN when user lacks CHEF role', () => {
    expect(kitchenForbiddenErrorFixture.error.code).toBe('FORBIDDEN')
    expect(typeof kitchenForbiddenErrorFixture.error.message).toBe('string')
  })

  it('404 ORDER_NOT_FOUND when order does not exist', () => {
    expect(kitchenNotFoundErrorFixture.error.code).toBe('ORDER_NOT_FOUND')
    expect(typeof kitchenNotFoundErrorFixture.error.message).toBe('string')
  })

  it('409 INVALID_STATE_TRANSITION for disallowed status changes', () => {
    expect(kitchenInvalidTransitionErrorFixture.error.code).toBe('INVALID_STATE_TRANSITION')
    expect(typeof kitchenInvalidTransitionErrorFixture.error.message).toBe('string')
  })

  it('error response shape matches CanonicalErrorResponse with kitchen-specific codes', () => {
    const error = kitchenForbiddenErrorFixture
    expect(error.error).toMatchObject({
      code: expect.any(String),
      message: expect.any(String),
    })
  })
})
