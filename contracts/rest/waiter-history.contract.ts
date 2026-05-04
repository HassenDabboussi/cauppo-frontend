export interface WaiterHistoryQuery {
  tab: 'completed' | 'history'
  since: string
}

export interface WaiterHistoryOrder {
  id: string
  status: 'SERVED' | 'CANCELLED'
  serviceMode: 'WAITER' | 'SELF_SERVICE'
  tableId: string
  tableSessionId: string | null
  createdAt: string
  completedAt: string
  totalPrice: number
}

export interface WaiterHistoryResponse {
  orders: ReadonlyArray<WaiterHistoryOrder>
  counts: {
    active: number
    completed: number
  }
}

export function getWaiterHistorySince(now = new Date()): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  ).toISOString()
}