import type { TagDescription } from '@reduxjs/toolkit/query'

import {
  cashierOrdersRootTag,
  cashierSummaryRootTag,
  getCashierOrderTag,
} from '@/services/api/cashier-api'

const maxTrackedCashierEventIds = 128

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

type CashierNotificationType = 'queue.refresh' | 'paid.refresh'

export type CashierNotificationEvent = {
  type: CashierNotificationType
  routingKey: string
  restaurantId: string
  orderId: string
  eventId: string
  occurredAt: string
  data: Record<string, unknown>
}

export type CashierNotificationState = {
  latestOccurredAt: string | null
  seenEventIds: Set<string>
  seenEventOrder: string[]
}

type CashierTags = 'CashierOrders' | 'CashierSummary'

export const createCashierNotificationState = (): CashierNotificationState => ({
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

const parseCashierOrderEvent = (parsedMessage: unknown): CashierNotificationEvent | null => {
  if (!isRecord(parsedMessage) || parsedMessage.type !== 'order_update') {
    return null
  }

  const routingKey = isNonEmptyString(parsedMessage.routingKey) ? parsedMessage.routingKey : ''
  const data = isRecord(parsedMessage.data) ? parsedMessage.data : {}

  let eventType: CashierNotificationType | null = null

  if (routingKey === 'order.status_changed') {
    const newStatus = isNonEmptyString(data.newStatus) ? data.newStatus : ''
    if (newStatus === 'READY' || newStatus === 'SERVED') {
      eventType = 'queue.refresh'
    }
  } else if (routingKey === 'order.paid') {
    eventType = 'paid.refresh'
  }

  if (!eventType) {
    return null
  }

  return {
    type: eventType,
    routingKey,
    restaurantId: isNonEmptyString(parsedMessage.restaurantId) ? parsedMessage.restaurantId : '',
    orderId: isNonEmptyString(data.orderId) ? data.orderId : '',
    eventId: isNonEmptyString(parsedMessage.eventId) ? parsedMessage.eventId : '',
    occurredAt: isNonEmptyString(parsedMessage.occurredAt) ? parsedMessage.occurredAt : '',
    data,
  }
}

const shouldIgnoreCashierEvent = (
  event: CashierNotificationEvent,
  state: CashierNotificationState | undefined,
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

const recordCashierEvent = (
  event: CashierNotificationEvent,
  state: CashierNotificationState | undefined,
) => {
  if (!state || !event.eventId) {
    return
  }

  state.seenEventIds.add(event.eventId)
  state.seenEventOrder.push(event.eventId)

  while (state.seenEventOrder.length > maxTrackedCashierEventIds) {
    const expiredEventId = state.seenEventOrder.shift()
    if (expiredEventId) {
      state.seenEventIds.delete(expiredEventId)
    }
  }

  if (!state.latestOccurredAt || compareOccurredAt(state.latestOccurredAt, event.occurredAt) <= 0) {
    state.latestOccurredAt = event.occurredAt
  }
}

export const createCashierRealtimeRefreshTags = (
  orderId?: string | null,
): Array<TagDescription<CashierTags>> => {
  const tags: Array<TagDescription<CashierTags>> = [cashierOrdersRootTag, cashierSummaryRootTag]

  if (isNonEmptyString(orderId)) {
    tags.push(getCashierOrderTag(orderId))
  }

  return tags
}

export const handleCashierNotification = (
  parsedMessage: unknown,
  invalidateTags: (tags: Array<TagDescription<CashierTags>>) => void,
  state?: CashierNotificationState,
) => {
  const event = parseCashierOrderEvent(parsedMessage)
  if (!event) {
    return
  }

  if (shouldIgnoreCashierEvent(event, state)) {
    return
  }

  recordCashierEvent(event, state)
  invalidateTags(createCashierRealtimeRefreshTags(event.orderId))
}
