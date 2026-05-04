/**
 * CDC Consumer Contract - Kitchen WebSocket Messages
 * Producer: notification-service
 * Consumer: frontend kitchen surfaces
 *
 * This contract specifies the minimum message shapes the frontend
 * kitchen display requires from the notification-service WebSocket
 * push stream for the `kitchen` audience.
 *
 * All messages are delivered inside the standard WsMessageEnvelope
 * (see ws-envelope.consumer.contract.ts). This contract defines the
 * required contents of the `data` field for kitchen-relevant events.
 */

// ------------------------------------------------------------------
// Shared envelope reference (from ws-envelope.consumer.contract.ts)
// ------------------------------------------------------------------

interface WsMessageEnvelope {
  eventId: string
  occurredAt: string
  routingKey: string
  restaurantId: string
  data: Record<string, unknown>
}

// ------------------------------------------------------------------
// Kitchen-specific data payloads
// ------------------------------------------------------------------

/**
 * order.created — new order placed by customer or waiter.
 * Routed to kitchen audience when service mode is SELF_SERVICE
 * or after waiter acceptance in WAITER mode.
 */
export interface KitchenWsOrderCreatedData {
  orderId: string
  tableNumber: string
  tableId: string
  status: 'PENDING' | 'ACCEPTED'
  serviceMode: 'WAITER' | 'SELF_SERVICE'
  itemCount: number
}

/**
 * order.status_changed — order transitioned to a new status.
 * Kitchen cares about: ACCEPTED, PREPARING, READY, SERVED, PAID.
 */
export interface KitchenWsOrderStatusChangedData {
  orderId: string
  tableNumber: string
  tableId: string
  previousStatus: string
  newStatus: 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'PAID' | 'CANCELLED'
  serviceMode: 'WAITER' | 'SELF_SERVICE'
  preparedBy?: string
  preparingStartedAt?: string
  readyAt?: string
  servedAt?: string
  paidAt?: string
}

/**
 * menu_item.availability_changed — item stock changed.
 * Kitchen needs to know when items go out of stock.
 */
export interface KitchenWsMenuItemAvailabilityChangedData {
  itemId: string
  restaurantId: string
  name: string
  isAvailable: boolean
  reason?: string
}

// ------------------------------------------------------------------
// Kitchen event union type
// ------------------------------------------------------------------

export type KitchenWsEventData =
  | KitchenWsOrderCreatedData
  | KitchenWsOrderStatusChangedData
  | KitchenWsMenuItemAvailabilityChangedData

// ------------------------------------------------------------------
// Event type guard helpers
// ------------------------------------------------------------------

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const isKitchenWsOrderCreated = (
  data: unknown,
): data is KitchenWsOrderCreatedData => {
  if (!isRecord(data)) return false
  return (
    typeof data.orderId === 'string' &&
    typeof data.tableNumber === 'string' &&
    typeof data.status === 'string'
  )
}

export const isKitchenWsOrderStatusChanged = (
  data: unknown,
): data is KitchenWsOrderStatusChangedData => {
  if (!isRecord(data)) return false
  return (
    typeof data.orderId === 'string' &&
    typeof data.newStatus === 'string' &&
    typeof data.previousStatus === 'string'
  )
}

export const isKitchenWsMenuItemAvailabilityChanged = (
  data: unknown,
): data is KitchenWsMenuItemAvailabilityChangedData => {
  if (!isRecord(data)) return false
  return (
    typeof data.itemId === 'string' &&
    typeof data.name === 'string' &&
    typeof data.isAvailable === 'boolean'
  )
}
