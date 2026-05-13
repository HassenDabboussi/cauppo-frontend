import { describe, expect, it, vi } from 'vitest'

import { handleKitchenNotification } from '@/services/ws/kitchen-notifications'

describe('kitchen notifications', () => {
  it('invalidates kitchen list state for session-linked table-order changes', () => {
    const invalidateTags = vi.fn()

    handleKitchenNotification(
      {
        type: 'order_update',
        routingKey: 'order.status_changed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-kitchen-table-order-ready-1',
        occurredAt: '2026-05-11T12:25:00Z',
        data: {
          orderId: 'order-1',
          tableNumber: '12',
          tableSessionId: 'session-1',
          participationMode: 'SHARED_ORDER',
          newStatus: 'READY',
        },
      },
      invalidateTags,
    )

    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'KitchenOrders', id: 'PREPARING' }),
        expect.objectContaining({ type: 'KitchenOrders', id: 'READY' }),
        expect.objectContaining({ type: 'KitchenOrders', id: 'COMPLETED' }),
        expect.objectContaining({ type: 'KitchenStats', id: 'CURRENT' }),
      ]),
    )
  })
})
