import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  WAITER_ORDER_TOAST_EVENT,
  createWaiterNotificationState,
  handleWaiterNotification,
} from '@/services/ws/waiter-notifications'

describe('waiter notifications', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('invalidates waiter queries and emits a toast for a new waiter event', () => {
    const invalidateTags = vi.fn()
    const toastListener = vi.fn()
    const state = createWaiterNotificationState()

    window.addEventListener(WAITER_ORDER_TOAST_EVENT, toastListener)

    handleWaiterNotification(
      {
        type: 'order_update',
        routingKey: 'order.status_changed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-ready-1',
        occurredAt: '2026-05-04T10:01:00Z',
        data: {
          orderId: 'order-1',
          tableNumber: '12',
          newStatus: 'READY',
          acceptedBy: 'waiter-1',
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledTimes(1)
    expect(toastListener).toHaveBeenCalledTimes(1)

    window.removeEventListener(WAITER_ORDER_TOAST_EVENT, toastListener)
  })

  it('drops replay duplicates when the event id was already processed on this client', () => {
    const invalidateTags = vi.fn()
    const toastListener = vi.fn()
    const state = createWaiterNotificationState()
    const duplicateMessage = {
      type: 'order_update',
      routingKey: 'order.status_changed',
      restaurantId: 'restaurant-1',
      eventId: 'evt-ready-duplicate',
      occurredAt: '2026-05-04T10:01:00Z',
      data: {
        orderId: 'order-1',
        tableNumber: '12',
        newStatus: 'READY',
        acceptedBy: 'waiter-1',
      },
    }

    window.addEventListener(WAITER_ORDER_TOAST_EVENT, toastListener)

    handleWaiterNotification(duplicateMessage, invalidateTags, state)
    handleWaiterNotification(duplicateMessage, invalidateTags, state)

    expect(invalidateTags).toHaveBeenCalledTimes(1)
    expect(toastListener).toHaveBeenCalledTimes(1)

    window.removeEventListener(WAITER_ORDER_TOAST_EVENT, toastListener)
  })

  it('invalidates waiter list state for session-linked table order changes', () => {
    const invalidateTags = vi.fn()
    const state = createWaiterNotificationState()

    handleWaiterNotification(
      {
        type: 'order_update',
        routingKey: 'order.status_changed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-waiter-table-order-accepted-1',
        occurredAt: '2026-05-11T12:20:00Z',
        data: {
          orderId: 'order-1',
          tableNumber: '12',
          tableSessionId: 'session-1',
          participationMode: 'SHARED_ORDER',
          newStatus: 'ACCEPTED',
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'WaiterOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'WaiterStats', id: 'CURRENT' }),
      ]),
    )
  })
})
