/**
 * CDC Consumer Contract Test - Kitchen WebSocket Messages
 * Producer: notification-service
 * Consumer: frontend kitchen surfaces
 *
 * These tests assert the minimum `data` payload shapes required
 * by the kitchen notification handler.
 */

import { describe, expect, it } from 'vitest'
import type {
  KitchenWsOrderCreatedData,
  KitchenWsOrderStatusChangedData,
  KitchenWsMenuItemAvailabilityChangedData,
} from '@/contracts/ws/kitchen.ws.contract'
import { handleKitchenNotification } from '@/services/ws/kitchen-notifications'

// ------------------------------------------------------------------
// Fixtures
// ------------------------------------------------------------------

const orderCreatedFixture = {
  orderId: '880e8400-e29b-41d4-a716-446655440001',
  tableNumber: '7',
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  status: 'ACCEPTED',
  serviceMode: 'WAITER',
  itemCount: 3,
} satisfies KitchenWsOrderCreatedData

const orderStatusChangedToPreparingFixture = {
  orderId: '880e8400-e29b-41d4-a716-446655440001',
  tableNumber: '7',
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  previousStatus: 'ACCEPTED',
  newStatus: 'PREPARING',
  serviceMode: 'WAITER',
  preparedBy: 'chef-user-001',
  preparingStartedAt: '2026-05-03T10:05:00Z',
} satisfies KitchenWsOrderStatusChangedData

const orderStatusChangedToReadyFixture = {
  orderId: '880e8400-e29b-41d4-a716-446655440001',
  tableNumber: '7',
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  previousStatus: 'PREPARING',
  newStatus: 'READY',
  serviceMode: 'WAITER',
  readyAt: '2026-05-03T10:15:00Z',
} satisfies KitchenWsOrderStatusChangedData

const orderStatusChangedToServedFixture = {
  orderId: '880e8400-e29b-41d4-a716-446655440001',
  tableNumber: '7',
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  previousStatus: 'READY',
  newStatus: 'SERVED',
  serviceMode: 'WAITER',
  servedAt: '2026-05-03T10:25:00Z',
} satisfies KitchenWsOrderStatusChangedData

const orderStatusChangedToPaidFixture = {
  orderId: '880e8400-e29b-41d4-a716-446655440009',
  tableNumber: '4',
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567809',
  previousStatus: 'READY',
  newStatus: 'PAID',
  serviceMode: 'SELF_SERVICE',
  paidAt: '2026-05-03T10:27:00Z',
} satisfies KitchenWsOrderStatusChangedData

const orderStatusChangedToCancelledFixture = {
  orderId: '880e8400-e29b-41d4-a716-446655440010',
  tableNumber: '8',
  tableId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567810',
  previousStatus: 'READY',
  newStatus: 'CANCELLED',
  serviceMode: 'WAITER',
} satisfies KitchenWsOrderStatusChangedData

const menuItemAvailabilityChangedFixture = {
  itemId: 'menu-item-001',
  restaurantId: 'rest-001',
  name: 'Margherita Pizza',
  isAvailable: false,
  reason: 'Out of dough',
} satisfies KitchenWsMenuItemAvailabilityChangedData

// ------------------------------------------------------------------
// Contract Tests
// ------------------------------------------------------------------

function collectInvalidatedTagsForStatusChange(
  eventId: string,
  occurredAt: string,
  data: KitchenWsOrderStatusChangedData,
) {
  const invalidatedTags: Array<{ type: string; id: string }> = []

  handleKitchenNotification(
    {
      type: 'order_update',
      routingKey: 'order.status_changed',
      restaurantId: 'rest-001',
      eventId,
      occurredAt,
      data,
    },
    (tags) =>
      invalidatedTags.push(...tags.map((tag) => ({ type: String(tag.type), id: String(tag.id) }))),
  )

  return invalidatedTags
}

describe('CDC Consumer Contract - Kitchen WS order.created', () => {
  it('data includes orderId, tableNumber, status, and serviceMode', () => {
    expect(orderCreatedFixture).toMatchObject({
      orderId: expect.any(String),
      tableNumber: expect.any(String),
      status: expect.any(String),
      serviceMode: expect.any(String),
    })
  })

  it('tableNumber is non-empty for display', () => {
    expect(orderCreatedFixture.tableNumber.trim().length).toBeGreaterThan(0)
  })
})

describe('CDC Consumer Contract - Kitchen WS order.status_changed', () => {
  it('data includes orderId, tableNumber, previousStatus, and newStatus', () => {
    expect(orderStatusChangedToPreparingFixture).toMatchObject({
      orderId: expect.any(String),
      tableNumber: expect.any(String),
      previousStatus: expect.any(String),
      newStatus: expect.any(String),
    })
  })

  it('PREPARING transition includes preparedBy and preparingStartedAt', () => {
    const data = orderStatusChangedToPreparingFixture
    expect(data.newStatus).toBe('PREPARING')
    expect(data.preparedBy).toBeDefined()
    expect(data.preparingStartedAt).toBeDefined()
  })

  it('READY transition includes readyAt', () => {
    const data = orderStatusChangedToReadyFixture
    expect(data.newStatus).toBe('READY')
    expect(data.readyAt).toBeDefined()
  })

  it('SERVED transition includes servedAt', () => {
    const data = orderStatusChangedToServedFixture
    expect(data.newStatus).toBe('SERVED')
    expect(data.servedAt).toBeDefined()
  })

  it('SERVED transition invalidates READY, COMPLETED, and STATS', () => {
    const invalidatedTags = collectInvalidatedTagsForStatusChange(
      'evt-served-001',
      '2026-05-03T10:25:00Z',
      orderStatusChangedToServedFixture,
    )

    expect(invalidatedTags).toEqual([
      { type: 'KitchenOrders', id: 'READY' },
      { type: 'KitchenOrders', id: 'COMPLETED' },
      { type: 'KitchenStats', id: 'CURRENT' },
    ])
  })

  it('PAID transition invalidates READY, COMPLETED, and STATS', () => {
    const invalidatedTags = collectInvalidatedTagsForStatusChange(
      'evt-paid-001',
      '2026-05-03T10:27:00Z',
      orderStatusChangedToPaidFixture,
    )

    expect(invalidatedTags).toEqual([
      { type: 'KitchenOrders', id: 'READY' },
      { type: 'KitchenOrders', id: 'COMPLETED' },
      { type: 'KitchenStats', id: 'CURRENT' },
    ])
  })

  it('CANCELLED transition remains ignored without broad invalidation', () => {
    const invalidatedTags = collectInvalidatedTagsForStatusChange(
      'evt-cancelled-001',
      '2026-05-03T10:29:00Z',
      orderStatusChangedToCancelledFixture,
    )

    expect(invalidatedTags).toEqual([])
  })
})

describe('CDC Consumer Contract - Kitchen WS menu_item.availability_changed', () => {
  it('data includes itemId, name, and isAvailable boolean', () => {
    expect(menuItemAvailabilityChangedFixture).toMatchObject({
      itemId: expect.any(String),
      name: expect.any(String),
      isAvailable: expect.any(Boolean),
    })
  })
})
