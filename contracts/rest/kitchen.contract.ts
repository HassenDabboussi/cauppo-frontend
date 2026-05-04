/**
 * CDC Consumer Contract - Kitchen API Responses
 * Producer: order-service
 * Consumer: frontend kitchen surfaces
 *
 * This contract specifies the minimum response shape the frontend
 * kitchen Kanban display requires from the order-service kitchen endpoints.
 * All assertions here must be satisfiable by the producer.
 * Additive fields are allowed as long as this minimum contract holds.
 */

// ------------------------------------------------------------------
// Endpoints
// ------------------------------------------------------------------

export const KITCHEN_ENDPOINTS = {
  queue: '/v1/kitchen/orders/queue',
  preparing: '/v1/kitchen/orders/preparing',
  ready: '/v1/kitchen/orders/ready',
  completed: '/v1/kitchen/orders/completed',
  stats: '/v1/kitchen/stats',
  prepare: (orderId: string) => `/v1/orders/${encodeURIComponent(orderId)}/prepare`,
  readyAction: (orderId: string) => `/v1/orders/${encodeURIComponent(orderId)}/ready`,
} as const

// ------------------------------------------------------------------
// Shared types
// ------------------------------------------------------------------

export type KitchenOrderStatus =
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'PAID'
  | 'CANCELLED'

export type ServiceMode = 'WAITER' | 'SELF_SERVICE'

export interface KitchenOrderItem {
  id: string
  menuItemId: string
  menuItemName: string
  quantity: number
  notes: string
  itemPrice: number
  extrasPrice: number
  selectedExtras: ReadonlyArray<{
    id: string
    name: string
    price: number
  }>
}

// ------------------------------------------------------------------
// Queue (ACCEPTED)
// ------------------------------------------------------------------

export interface KitchenQueueOrder {
  id: string
  status: 'ACCEPTED'
  serviceMode: ServiceMode
  tableId: string
  tableNumber: string
  tableSessionId: string | null
  sessionDinerCount: number | null
  items: ReadonlyArray<KitchenOrderItem>
  createdAt: string
}

export interface KitchenQueueResponse {
  orders: ReadonlyArray<KitchenQueueOrder>
  count: number
}

// ------------------------------------------------------------------
// Preparing
// ------------------------------------------------------------------

export interface KitchenPreparingOrder {
  id: string
  status: 'PREPARING'
  serviceMode: ServiceMode
  tableId: string
  tableNumber: string
  tableSessionId: string | null
  sessionDinerCount: number | null
  items: ReadonlyArray<KitchenOrderItem>
  prepared_by: string | null
  preparing_started_at: string
  createdAt: string
}

export interface KitchenPreparingResponse {
  orders: ReadonlyArray<KitchenPreparingOrder>
  count: number
}

// ------------------------------------------------------------------
// Ready
// ------------------------------------------------------------------

export interface KitchenReadyOrder {
  id: string
  status: 'READY'
  serviceMode: ServiceMode
  tableId: string
  tableNumber: string
  tableSessionId: string | null
  sessionDinerCount: number | null
  items: ReadonlyArray<KitchenOrderItem>
  ready_at: string
  createdAt: string
}

export interface KitchenReadyResponse {
  orders: ReadonlyArray<KitchenReadyOrder>
  count: number
}

// ------------------------------------------------------------------
// Completed (SERVED / PAID) — added in Sprint 25 Task 2
// ------------------------------------------------------------------

export interface KitchenCompletedOrder {
  id: string
  status: 'SERVED' | 'PAID'
  serviceMode: ServiceMode
  tableId: string
  tableNumber: string
  tableSessionId: string | null
  itemCount: number
  completionTime: string
}

export interface KitchenCompletedResponse {
  orders: ReadonlyArray<KitchenCompletedOrder>
  count: number
}

// ------------------------------------------------------------------
// Stats
// ------------------------------------------------------------------

export interface KitchenStatsResponse {
  queueCount: number
  preparingCount: number
  readyCount: number
  completedToday: number
}

// ------------------------------------------------------------------
// Transition mutations
// ------------------------------------------------------------------

export interface KitchenPrepareOrderResponse {
  id: string
  status: 'PREPARING'
  prepared_by: string
  preparing_started_at: string
}

export interface KitchenReadyOrderResponse {
  id: string
  status: 'READY'
  ready_at: string
}

// ------------------------------------------------------------------
// Error responses for transition mutations
// ------------------------------------------------------------------

export type KitchenMutationErrorCode =
  | 'FORBIDDEN'
  | 'ORDER_NOT_FOUND'
  | 'INVALID_STATE_TRANSITION'
  | 'VALIDATION_ERROR'

export interface KitchenMutationErrorResponse {
  error: {
    code: KitchenMutationErrorCode
    message: string
  }
  traceId?: string
  timestamp?: string
  path?: string
}
