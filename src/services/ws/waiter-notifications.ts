import type { TagDescription } from '@reduxjs/toolkit/query'
import type {
  WaiterOrdersResponse,
  WaiterStatsResponse,
} from '../../../contracts/rest/waiter-orders.contract'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

export type WaiterOrderEvent = {
  type: 'ORDER_PLACED' | 'ORDER_ACCEPTED' | 'ORDER_READY'
  routingKey: string
  restaurantId: string
  orderId: string
  tableNumber: string
  eventId: string
  occurredAt: string
  data: Record<string, unknown>
}

const parseWaiterOrderEvent = (parsedMessage: unknown): WaiterOrderEvent | null => {
  if (!isRecord(parsedMessage)) return null
  if (parsedMessage.type !== 'order_update') return null

  const routingKey = isNonEmptyString((parsedMessage as Record<string, unknown>).routingKey)
    ? (parsedMessage as Record<string, unknown>).routingKey as string
    : ''

  let eventType: WaiterOrderEvent['type'] | null = null

  if (routingKey === 'order.created') {
    const data = (parsedMessage as Record<string, unknown>).data
    if (isRecord(data) && (data as Record<string, unknown>).serviceMode !== 'SELF_SERVICE') {
      eventType = 'ORDER_PLACED'
    }
  } else if (routingKey === 'order.status_changed') {
    const data = (parsedMessage as Record<string, unknown>).data
    const newStatus = isRecord(data) ? (data as Record<string, unknown>).newStatus : undefined
    if (newStatus === 'ACCEPTED') {
      eventType = 'ORDER_ACCEPTED'
    } else if (newStatus === 'READY') {
      eventType = 'ORDER_READY'
    }
  }

  if (!eventType) return null

  const data = isRecord((parsedMessage as Record<string, unknown>).data)
    ? ((parsedMessage as Record<string, unknown>).data as Record<string, unknown>)
    : {}

  return {
    type: eventType,
    routingKey,
    restaurantId: isNonEmptyString((parsedMessage as Record<string, unknown>).restaurantId)
      ? (parsedMessage as Record<string, unknown>).restaurantId as string
      : '',
    orderId: isNonEmptyString(data.orderId) ? data.orderId as string : '',
    tableNumber: isNonEmptyString(data.tableNumber) ? data.tableNumber as string : '',
    eventId: isNonEmptyString((parsedMessage as Record<string, unknown>).eventId)
      ? (parsedMessage as Record<string, unknown>).eventId as string
      : '',
    occurredAt: isNonEmptyString((parsedMessage as Record<string, unknown>).occurredAt)
      ? (parsedMessage as Record<string, unknown>).occurredAt as string
      : '',
    data,
  }
}

export type WaiterToastPayload = {
  type: WaiterOrderEvent['type']
  orderId: string
  tableNumber: string
  eventId: string
}

export const WAITER_ORDER_TOAST_EVENT = 'cauppo:waiter-order-toast' as const

export const emitWaiterOrderToast = (payload: WaiterToastPayload) => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<WaiterToastPayload>(WAITER_ORDER_TOAST_EVENT, { detail: payload }),
  )
}

type WaiterTags = 'WaiterOrders' | 'WaiterStats'

export const handleWaiterNotification = (
  parsedMessage: unknown,
  invalidateTags: (tags: Array<TagDescription<WaiterTags>>) => void,
) => {
  const event = parseWaiterOrderEvent(parsedMessage)
  if (!event) return

  invalidateTags([
    { type: 'WaiterOrders', id: 'LIST' },
    { type: 'WaiterStats', id: 'CURRENT' },
  ])

  emitWaiterOrderToast({
    type: event.type,
    orderId: event.orderId,
    tableNumber: event.tableNumber,
    eventId: event.eventId,
  })
}
