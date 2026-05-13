import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  readCustomerActiveWorkspace,
  writeCustomerActiveWorkspace,
} from '@/lib/customer-active-workspace'
import {
  createCustomerNotificationState,
  handleCustomerNotification,
} from '@/services/ws/customer-notifications'

describe('customer notifications', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('invalidates customer order and feedback state for eligible customer realtime events', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    handleCustomerNotification(
      {
        type: 'order_update',
        routingKey: 'feedback.submitted',
        restaurantId: 'restaurant-1',
        eventId: 'evt-feedback-1',
        occurredAt: '2026-05-07T12:00:00Z',
        data: {
          orderId: 'order-1',
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CustomerOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CustomerOrders', id: 'order-1' }),
        expect.objectContaining({ type: 'CustomerFeedback', id: 'LIST' }),
      ]),
    )
  })

  it('drops duplicate customer replay events by event id', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()
    const message = {
      type: 'order_update',
      routingKey: 'order.status_changed',
      restaurantId: 'restaurant-1',
      eventId: 'evt-customer-ready-1',
      occurredAt: '2026-05-07T12:05:00Z',
      data: {
        orderId: 'order-1',
        newStatus: 'READY',
      },
    }

    handleCustomerNotification(message, invalidateTags, state)
    handleCustomerNotification(message, invalidateTags, state)

    expect(invalidateTags).toHaveBeenCalledTimes(1)
  })

  it('invalidates customer table-session caches when a session completes', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    handleCustomerNotification(
      {
        type: 'table_session_update',
        routingKey: 'table_session.completed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-session-completed-1',
        occurredAt: '2026-05-11T12:10:00Z',
        data: {
          tableId: 'table-1',
          tableSessionId: 'session-1',
          reason: 'ORGANIZER_SCAN_AGAIN',
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CustomerOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'Table', id: 'table-1' }),
        expect.objectContaining({ type: 'Table', id: 'session:session-1' }),
      ]),
    )
  })

  it('clears the matching active workspace when a session completes', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    writeCustomerActiveWorkspace({
      participantRole: 'ORGANIZER',
      restaurantName: 'Spizzala',
      tableId: 'table-1',
      tableNumber: 'Table 5',
      tableSessionId: 'session-1',
    })

    handleCustomerNotification(
      {
        type: 'table_session_update',
        routingKey: 'table_session.completed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-session-completed-2',
        occurredAt: '2026-05-11T12:10:00Z',
        data: {
          tableId: 'table-1',
          tableSessionId: 'session-1',
          reason: 'ORDER_PLACED',
        },
      },
      invalidateTags,
      state,
    )

    expect(readCustomerActiveWorkspace()).toBeNull()
  })

  it('keeps another active workspace when completion targets a different session', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    writeCustomerActiveWorkspace({
      participantRole: 'ORGANIZER',
      restaurantName: 'Spizzala',
      tableId: 'table-1',
      tableNumber: 'Table 5',
      tableSessionId: 'session-1',
    })

    handleCustomerNotification(
      {
        type: 'table_session_update',
        routingKey: 'table_session.completed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-session-completed-3',
        occurredAt: '2026-05-11T12:10:00Z',
        data: {
          tableId: 'table-1',
          tableSessionId: 'session-2',
          reason: 'ORDER_PLACED',
        },
      },
      invalidateTags,
      state,
    )

    expect(readCustomerActiveWorkspace()?.tableSessionId).toBe('session-1')
  })

  it('invalidates table-session caches for shared-cart and readiness updates', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    handleCustomerNotification(
      {
        type: 'table_session_update',
        routingKey: 'table_session.participant_updated',
        restaurantId: 'restaurant-1',
        eventId: 'evt-shared-cart-updated-1',
        occurredAt: '2026-05-11T12:11:00Z',
        data: {
          tableId: 'table-1',
          tableSessionId: 'session-1',
          changeType: 'shared_cart_updated',
          sharedCart: {
            participants: [],
            tableTotal: 19,
          },
        },
      },
      invalidateTags,
      state,
    )

    handleCustomerNotification(
      {
        type: 'table_session_update',
        routingKey: 'table_session.participant_updated',
        restaurantId: 'restaurant-1',
        eventId: 'evt-readiness-updated-1',
        occurredAt: '2026-05-11T12:12:00Z',
        data: {
          tableId: 'table-1',
          tableSessionId: 'session-1',
          changeType: 'readiness_updated',
          readiness: {
            participantId: 'participant-1',
            ready: true,
            readyParticipantIds: ['participant-1'],
            pendingParticipantIds: [],
          },
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledTimes(2)
    expect(invalidateTags).toHaveBeenNthCalledWith(
      1,
      expect.arrayContaining([
        expect.objectContaining({ type: 'CustomerOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'Table', id: 'table-1' }),
        expect.objectContaining({ type: 'Table', id: 'session:session-1' }),
      ]),
    )
    expect(invalidateTags).toHaveBeenNthCalledWith(
      2,
      expect.arrayContaining([
        expect.objectContaining({ type: 'CustomerOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'Table', id: 'table-1' }),
        expect.objectContaining({ type: 'Table', id: 'session:session-1' }),
      ]),
    )
  })

  it('invalidates placed order detail and session state for placement confirmation routing', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    handleCustomerNotification(
      {
        type: 'table_session_update',
        routingKey: 'table_session.participant_updated',
        restaurantId: 'restaurant-1',
        eventId: 'evt-placed-order-created-1',
        occurredAt: '2026-05-11T12:13:00Z',
        data: {
          tableId: 'table-1',
          tableSessionId: 'session-1',
          changeType: 'placed_order_created',
          confirmationPath: '/checkout/confirmation?orderId=order-1',
          placedOrder: {
            id: 'order-1',
            confirmationPath: '/checkout/confirmation?orderId=order-1',
          },
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CustomerOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CustomerOrders', id: 'order-1' }),
        expect.objectContaining({ type: 'Table', id: 'table-1' }),
        expect.objectContaining({ type: 'Table', id: 'session:session-1' }),
      ]),
    )
  })

  it('clears the active workspace when a placed order realtime event arrives', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    writeCustomerActiveWorkspace({
      participantRole: 'PARTICIPANT',
      restaurantName: 'Spizzala',
      tableId: 'table-1',
      tableNumber: 'Table 5',
      tableSessionId: 'session-1',
    })

    handleCustomerNotification(
      {
        type: 'table_session_update',
        routingKey: 'table_session.participant_updated',
        restaurantId: 'restaurant-1',
        eventId: 'evt-placed-order-created-2',
        occurredAt: '2026-05-11T12:13:00Z',
        data: {
          tableId: 'table-1',
          tableSessionId: 'session-1',
          changeType: 'placed_order_created',
          placedOrder: {
            id: 'order-1',
          },
        },
      },
      invalidateTags,
      state,
    )

    expect(readCustomerActiveWorkspace()).toBeNull()
  })

  it('invalidates customer table-session cache for eligible order updates linked to a session', () => {
    const invalidateTags = vi.fn()
    const state = createCustomerNotificationState()

    handleCustomerNotification(
      {
        type: 'order_update',
        routingKey: 'order.status_changed',
        restaurantId: 'restaurant-1',
        eventId: 'evt-customer-order-session-1',
        occurredAt: '2026-05-11T12:15:00Z',
        data: {
          orderId: 'order-1',
          tableSessionId: 'session-1',
          newStatus: 'READY',
        },
      },
      invalidateTags,
      state,
    )

    expect(invalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'CustomerOrders', id: 'LIST' }),
        expect.objectContaining({ type: 'CustomerOrders', id: 'order-1' }),
        expect.objectContaining({ type: 'Table', id: 'session:session-1' }),
      ]),
    )
  })
})
