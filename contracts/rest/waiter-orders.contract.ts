export const WAITER_ORDERS_ENDPOINTS = {
  accept: (orderId: string) => `/v1/orders/${encodeURIComponent(orderId)}/accept`,
  collection: '/v1/waiter/orders',
  serve: (orderId: string) => `/v1/orders/${encodeURIComponent(orderId)}/serve`,
  stats: '/v1/waiter/stats',
} as const

export interface WaiterOrderSummary {
  id: string
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED'
  serviceMode: 'WAITER' | 'SELF_SERVICE'
  tableId: string
  tableNumber: string | null
  tableSessionId: string | null
  createdAt: string
  completedAt: string | null
  totalPrice: number
  elapsedMinutes: number | null
}

export interface WaiterOrdersCounts {
  active: number
  completed: number
}

export interface WaiterOrdersResponse {
  orders: ReadonlyArray<WaiterOrderSummary>
  counts: WaiterOrdersCounts
}

export type WaiterOrdersQuery =
  | {
      tab?: 'active'
      status?: WaiterOrderSummary['status']
      since?: string
    }
  | {
      tab: 'completed' | 'history'
      status?: WaiterOrderSummary['status']
      since: string
    }

export interface WaiterStatsResponse {
  serviceMode: 'WAITER' | 'SELF_SERVICE'
  activeOrders: number
  completedToday: number
  occupiedTables: number
  todayRevenue: number
}

export interface WaiterAcceptOrderResponse {
  id: string
  status: 'ACCEPTED'
  serviceMode: string
  tableId: string
  tableSessionId: string
  participationMode: string
  tableNumber: string
  restaurantId: string
  subtotal: number
  appliedPromotionId: string | null
  discountAmount: number | null
  totalPrice: number
  createdAt: string
  accepted_by: string
  confirmed_at: string
  items: ReadonlyArray<{
    id: string
    menuItemId: string
    menuItemName: string
    quantity: number
    notes: string
    itemPrice: number
    extrasPrice: number
    wasPromo?: boolean
    promotionId?: string | null
    discountApplied: number
    lineTotal: number
    selectedExtras: ReadonlyArray<{
      id: string
      name: string
      price: number
    }>
  }>
}

export interface WaiterServeOrderResponse {
  id: string
  status: 'SERVED'
  serviceMode: string
  tableId: string
  tableSessionId: string
  participationMode: string
  tableNumber: string
  restaurantId: string
  subtotal: number
  appliedPromotionId: string | null
  discountAmount: number | null
  totalPrice: number
  createdAt: string
  served_at: string
  served_by: string
  items: ReadonlyArray<{
    id: string
    menuItemId: string
    menuItemName: string
    quantity: number
    notes: string
    itemPrice: number
    extrasPrice: number
    wasPromo?: boolean
    promotionId?: string | null
    discountApplied: number
    lineTotal: number
    selectedExtras: ReadonlyArray<{
      id: string
      name: string
      price: number
    }>
  }>
}

export interface WaiterAssistedOrderItemInput {
  menuItemId: string
  quantity: number
  notes?: string
  selectedExtras: ReadonlyArray<string>
}

export interface WaiterAssistedOrderRequest {
  tableId: string
  tableSessionId?: string
  participationMode: 'SHARED_ORDER'
  items: ReadonlyArray<WaiterAssistedOrderItemInput>
}

export interface WaiterAssistedOrderResponse {
  id: string
}
