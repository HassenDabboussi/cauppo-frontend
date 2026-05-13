import type { TagDescription } from '@reduxjs/toolkit/query'
import { playNewOrderChime } from '@/lib/sound-utils'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

const isKitchenCompletionStatus = (status: string): status is 'SERVED' | 'PAID' =>
  status === 'SERVED' || status === 'PAID'

export type KitchenOrderEvent = {
  type:
    | 'order.queued'
    | 'order.preparing'
    | 'order.ready'
    | 'order.completed'
    | 'stats.update'
    | 'menu_item.availability_changed'
  routingKey: string
  restaurantId: string
  orderId?: string
  tableNumber?: string
  itemCount?: number
  eventId: string
  occurredAt: string
  data: Record<string, unknown>
}

const parseKitchenOrderEvent = (parsedMessage: unknown): KitchenOrderEvent | null => {
  if (!isRecord(parsedMessage)) return null
  if (parsedMessage.type !== 'order_update') return null

  const routingKey = isNonEmptyString(parsedMessage.routingKey) ? parsedMessage.routingKey : ''

  let eventType: KitchenOrderEvent['type'] | null = null

  if (routingKey === 'order.created' || routingKey === 'order.queued') {
    eventType = 'order.queued'
  } else if (routingKey === 'order.status_changed') {
    const data = isRecord(parsedMessage.data) ? parsedMessage.data : {}
    const newStatus = isNonEmptyString(data.newStatus) ? data.newStatus : ''
    if (newStatus === 'ACCEPTED') {
      eventType = 'order.queued'
    } else if (newStatus === 'PREPARING') {
      eventType = 'order.preparing'
    } else if (newStatus === 'READY') {
      eventType = 'order.ready'
    } else if (isKitchenCompletionStatus(newStatus)) {
      eventType = 'order.completed'
    }
  } else if (routingKey === 'stats.update') {
    eventType = 'stats.update'
  } else if (routingKey === 'menu_item.availability_changed') {
    eventType = 'menu_item.availability_changed'
  }

  if (!eventType) return null

  const data = isRecord(parsedMessage.data) ? parsedMessage.data : {}

  return {
    type: eventType,
    routingKey,
    restaurantId: isNonEmptyString(parsedMessage.restaurantId) ? parsedMessage.restaurantId : '',
    orderId: isNonEmptyString(data.orderId) ? data.orderId : undefined,
    tableNumber: isNonEmptyString(data.tableNumber) ? data.tableNumber : undefined,
    itemCount: typeof data.itemCount === 'number' ? data.itemCount : undefined,
    eventId: isNonEmptyString(parsedMessage.eventId) ? parsedMessage.eventId : '',
    occurredAt: isNonEmptyString(parsedMessage.occurredAt) ? parsedMessage.occurredAt : '',
    data,
  }
}

export type KitchenToastPayload = {
  type: KitchenOrderEvent['type']
  orderId?: string
  tableNumber?: string
  itemCount?: number
  eventId: string
}

export const KITCHEN_ORDER_TOAST_EVENT = 'cauppo:kitchen-order-toast' as const

export const emitKitchenOrderToast = (payload: KitchenToastPayload) => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<KitchenToastPayload>(KITCHEN_ORDER_TOAST_EVENT, { detail: payload }),
  )
}

type KitchenTags = 'KitchenOrders' | 'KitchenStats'

export const handleKitchenNotification = (
  parsedMessage: unknown,
  invalidateTags: (tags: Array<TagDescription<KitchenTags>>) => void,
) => {
  const event = parseKitchenOrderEvent(parsedMessage)
  if (!event) return

  const tags: Array<TagDescription<KitchenTags>> = []

  switch (event.type) {
    case 'order.queued':
      tags.push(
        { type: 'KitchenOrders', id: 'QUEUE' },
        { type: 'KitchenStats', id: 'CURRENT' },
      )
      break
    case 'order.preparing':
      tags.push(
        { type: 'KitchenOrders', id: 'QUEUE' },
        { type: 'KitchenOrders', id: 'PREPARING' },
        { type: 'KitchenStats', id: 'CURRENT' },
      )
      break
    case 'order.ready':
      tags.push(
        { type: 'KitchenOrders', id: 'PREPARING' },
        { type: 'KitchenOrders', id: 'READY' },
        { type: 'KitchenOrders', id: 'COMPLETED' },
        { type: 'KitchenStats', id: 'CURRENT' },
      )
      break
    case 'order.completed':
      tags.push(
        { type: 'KitchenOrders', id: 'READY' },
        { type: 'KitchenOrders', id: 'COMPLETED' },
        { type: 'KitchenStats', id: 'CURRENT' },
      )
      break
    case 'stats.update':
      tags.push({ type: 'KitchenStats', id: 'CURRENT' })
      break
    case 'menu_item.availability_changed':
      // No cache invalidation needed for menu availability in kitchen
      break
  }

  if (tags.length > 0) {
    invalidateTags(tags)
  }

  if (event.type === 'order.queued' && event.tableNumber) {
    playNewOrderChime()
    emitKitchenOrderToast({
      type: event.type,
      orderId: event.orderId,
      tableNumber: event.tableNumber,
      itemCount: event.itemCount,
      eventId: event.eventId,
    })
  }
}
