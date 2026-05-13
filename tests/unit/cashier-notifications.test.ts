import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  createCashierNotificationState,
  handleCashierNotification,
} from '@/services/ws/cashier-notifications'

describe('cashier notifications', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('invalidates cashier queue, summary, and selected ticket state for payable order updates without emitting browser events', () => {
    const invalidateTags = vi.fn()
    const dispatchEventSpy = vi.spyOn(window, 'dispatchEvent')
    const state = createCashierNotificationState()

    handleCashierNotification(
      {
        type: 'order_update',
        routingKey: 'order.status_changed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-cashier-served-1',
        occurredAt: '2026-05-06T11:00:00Z',
        data: {
          orderId: 'order-1',
          newStatus: 'SERVED',
          tableNumber: '12',
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledTimes(1)
    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CashierOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CashierSummary', id: 'CURRENT' }),
        expect.objectContaining({ type: 'CashierOrders', id: 'order-1' }),
      ]),
    )
    expect(dispatchEventSpy).not.toHaveBeenCalled()
  })

  it('drops duplicate cashier replay events by event id', () => {
    const invalidateTags = vi.fn()
    const state = createCashierNotificationState()
    const duplicateMessage = {
      type: 'order_update',
      routingKey: 'order.paid',
      restaurantId: 'restaurant-1',
      eventId: 'evt-cashier-paid-duplicate',
      occurredAt: '2026-05-06T11:05:00Z',
      data: {
        orderId: 'order-1',
        paidBy: 'cashier-1',
      },
    }

    handleCashierNotification(duplicateMessage, invalidateTags, state)
    handleCashierNotification(duplicateMessage, invalidateTags, state)

    expect(invalidateTags).toHaveBeenCalledTimes(1)
  })

  it('invalidates cashier list state for session-linked table order changes', () => {
    const invalidateTags = vi.fn()
    const state = createCashierNotificationState()

    handleCashierNotification(
      {
        type: 'order_update',
        routingKey: 'order.paid',
        restaurantId: 'restaurant-1',
        eventId: 'evt-cashier-table-order-paid-1',
        occurredAt: '2026-05-11T12:30:00Z',
        data: {
          orderId: 'order-1',
          tableNumber: '12',
          tableSessionId: 'session-1',
          participationMode: 'SHARED_ORDER',
          paidBy: 'cashier-1',
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CashierOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CashierSummary', id: 'CURRENT' }),
        expect.objectContaining({ type: 'CashierOrders', id: 'order-1' }),
      ]),
    )
  })
})
