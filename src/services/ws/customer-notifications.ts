import type { TagDescription } from '@reduxjs/toolkit/query'

import {
  createCustomerRealtimeRefreshTags,
  customerFeedbackRootTag,
} from '@/services/api/customer-api'
import { clearCustomerActiveWorkspace } from '@/lib/customer-active-workspace'

const maxTrackedCustomerEventIds = 128

const customerRefreshableStatusSet = new Set([
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'PAID',
  'CANCELLED',
])

const tableSessionRefreshRoutingKeys = new Set([
  'table_session.created',
  'table_session.participant_joined',
  'table_session.participant_updated',
  'table_session.completed',
])

const tableSessionRefreshChangeTypes = new Set([
  'created',
  'participant_joined',
  'participant_updated',
  'participant_left',
  'shared_cart_updated',
  'readiness_updated',
  'placed_order_created',
  'completed',
])

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

type CustomerNotificationType = 'order.refresh' | 'feedback.refresh' | 'table-session.refresh'

export type CustomerNotificationEvent = {
  type: CustomerNotificationType
  clearsActiveWorkspace?: boolean
  orderId?: string
  tableId?: string
  tableSessionId?: string
  eventId: string
  occurredAt: string
}

export type CustomerNotificationState = {
  latestOccurredAt: string | null
  seenEventIds: Set<string>
  seenEventOrder: string[]
}

const readPlacedOrderId = (data: Record<string, unknown>): string | undefined => {
  const placedOrder = isRecord(data.placedOrder) ? data.placedOrder : null

  return placedOrder && isNonEmptyString(placedOrder.id) ? placedOrder.id : undefined
}

type CustomerTags = 'CustomerOrders' | 'CustomerFeedback'
type CustomerInvalidationTags = CustomerTags | 'Table'

export const createCustomerNotificationState = (): CustomerNotificationState => ({
  latestOccurredAt: null,
  seenEventIds: new Set<string>(),
  seenEventOrder: [],
})

const compareOccurredAt = (left: string | null, right: string): number => {
  const leftTime = left ? Date.parse(left) : Number.NaN
  const rightTime = Date.parse(right)

  if (Number.isNaN(leftTime) || Number.isNaN(rightTime)) {
    return 0
  }

  if (leftTime === rightTime) {
    return 0
  }

  return leftTime < rightTime ? -1 : 1
}

const parseCustomerRealtimeEvent = (parsedMessage: unknown): CustomerNotificationEvent | null => {
  if (!isRecord(parsedMessage)) {
    return null
  }

  const routingKey = isNonEmptyString(parsedMessage.routingKey) ? parsedMessage.routingKey : ''
  const data = isRecord(parsedMessage.data) ? parsedMessage.data : {}
  const eventId = isNonEmptyString(parsedMessage.eventId) ? parsedMessage.eventId : ''
  const occurredAt = isNonEmptyString(parsedMessage.occurredAt) ? parsedMessage.occurredAt : ''

  if (!eventId) {
    return null
  }

  if (
    parsedMessage.type === 'table_session_update' &&
    tableSessionRefreshRoutingKeys.has(routingKey)
  ) {
    const changeType = isNonEmptyString(data.changeType) ? data.changeType : ''

    if (changeType && !tableSessionRefreshChangeTypes.has(changeType)) {
      const normalizedChangeType = changeType.toLowerCase()

      if (!tableSessionRefreshChangeTypes.has(normalizedChangeType)) {
        return null
      }
    }

    return {
      type: 'table-session.refresh',
      clearsActiveWorkspace:
        routingKey === 'table_session.completed' || changeType === 'placed_order_created',
      orderId: readPlacedOrderId(data),
      tableId: isNonEmptyString(data.tableId) ? data.tableId : undefined,
      tableSessionId: isNonEmptyString(data.tableSessionId) ? data.tableSessionId : undefined,
      eventId,
      occurredAt,
    }
  }

  if (parsedMessage.type !== 'order_update') {
    return null
  }

  const orderId = isNonEmptyString(data.orderId) ? data.orderId : ''

  if (!orderId) {
    return null
  }

  if (routingKey === 'order.status_changed') {
    const newStatus = isNonEmptyString(data.newStatus) ? data.newStatus : ''

    if (!customerRefreshableStatusSet.has(newStatus)) {
      return null
    }

    return {
      type: 'order.refresh',
      orderId,
      tableSessionId: isNonEmptyString(data.tableSessionId) ? data.tableSessionId : undefined,
      eventId,
      occurredAt,
    }
  }

  if (routingKey === 'order.cancelled' || routingKey === 'order.paid') {
    return {
      type: 'order.refresh',
      orderId,
      tableSessionId: isNonEmptyString(data.tableSessionId) ? data.tableSessionId : undefined,
      eventId,
      occurredAt,
    }
  }

  if (routingKey === 'feedback.submitted') {
    return {
      type: 'feedback.refresh',
      orderId,
      eventId,
      occurredAt,
    }
  }

  return null
}

const shouldIgnoreCustomerEvent = (
  event: CustomerNotificationEvent,
  state: CustomerNotificationState | undefined,
): boolean => {
  if (!event.eventId) {
    return true
  }

  if (!state) {
    return false
  }

  if (state.seenEventIds.has(event.eventId)) {
    return true
  }

  if (!event.occurredAt || !state.latestOccurredAt) {
    return false
  }

  return compareOccurredAt(state.latestOccurredAt, event.occurredAt) > 0
}

const recordCustomerEvent = (
  event: CustomerNotificationEvent,
  state: CustomerNotificationState | undefined,
) => {
  if (!state || !event.eventId) {
    return
  }

  state.seenEventIds.add(event.eventId)
  state.seenEventOrder.push(event.eventId)

  while (state.seenEventOrder.length > maxTrackedCustomerEventIds) {
    const expiredEventId = state.seenEventOrder.shift()
    if (expiredEventId) {
      state.seenEventIds.delete(expiredEventId)
    }
  }

  if (!state.latestOccurredAt || compareOccurredAt(state.latestOccurredAt, event.occurredAt) <= 0) {
    state.latestOccurredAt = event.occurredAt
  }
}

export const handleCustomerNotification = (
  parsedMessage: unknown,
  invalidateTags: (tags: Array<TagDescription<CustomerInvalidationTags>>) => void,
  state?: CustomerNotificationState,
) => {
  const event = parseCustomerRealtimeEvent(parsedMessage)

  if (!event || shouldIgnoreCustomerEvent(event, state)) {
    return
  }

  recordCustomerEvent(event, state)

  if (event.clearsActiveWorkspace) {
    clearCustomerActiveWorkspace(event.tableId ?? null, event.tableSessionId ?? null)
  }

  const tags: Array<TagDescription<CustomerInvalidationTags>> = createCustomerRealtimeRefreshTags(
    event.orderId,
  )

  if (event.type === 'table-session.refresh') {
    if (event.tableId) {
      tags.push({ type: 'Table', id: event.tableId })
    }
  }

  if (event.tableSessionId) {
    tags.push({ type: 'Table', id: `session:${event.tableSessionId}` })
  }

  if (event.type === 'feedback.refresh') {
    tags.push(customerFeedbackRootTag)
  }

  invalidateTags(tags)
}
