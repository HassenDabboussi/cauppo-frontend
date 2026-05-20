import type {
  ManagerAnalyticsOverviewSuccessResponse,
  ManagerAnalyticsPopularItem,
  ManagerAnalyticsRecentOrder,
  OrderStatus,
} from '@/contracts/rest/manager-analytics.contract'

type UnknownRecord = Record<string, unknown>

type ManagerAnalyticsLiveUpdateMessage = {
  type: 'analytics.live_update'
  timestamp: string
  data: {
    todayRevenue: number
    todayOrdersCount: number
    todayAverageOrderValue: number
    activeOrdersCount: number
    servedOrdersCount: number
    lastOrder?: ManagerAnalyticsRecentOrder
  }
}

type ManagerAnalyticsPopularItemsMessage = {
  type: 'analytics.popular_items'
  timestamp: string
  data: {
    popularItems: ReadonlyArray<ManagerAnalyticsPopularItem>
  }
}

type ManagerAnalyticsOrderStatusChangedMessage = {
  type: 'order.status_changed'
  timestamp: string
  data: {
    orderId: string
    tableNumber: string
    previousStatus: string
    newStatus: ManagerAnalyticsRecentOrder['status']
    activeOrdersCount: number
    servedOrdersCount: number
  }
}

export type ManagerAnalyticsLiveMessage =
  | ManagerAnalyticsLiveUpdateMessage
  | ManagerAnalyticsPopularItemsMessage
  | ManagerAnalyticsOrderStatusChangedMessage

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

const isString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

const orderStatuses: readonly OrderStatus[] = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'PAID',
  'CANCELLED',
]

const isOrderStatus = (value: unknown): value is OrderStatus =>
  isString(value) && orderStatuses.includes(value as OrderStatus)

const isRecentOrder = (value: unknown): value is ManagerAnalyticsRecentOrder => {
  if (!isRecord(value)) {
    return false
  }

  return (
    isString(value.id) &&
    isString(value.tableNumber) &&
    isNumber(value.totalPrice) &&
    isString(value.status) &&
    isNumber(value.itemCount) &&
    isString(value.createdAt)
  )
}

const isPopularItem = (value: unknown): value is ManagerAnalyticsPopularItem => {
  if (!isRecord(value)) {
    return false
  }

  return (
    isString(value.menuItemId) &&
    isString(value.name) &&
    isNumber(value.orderedCount) &&
    isNumber(value.revenue)
  )
}

export const parseManagerAnalyticsLiveMessage = (
  value: unknown,
): ManagerAnalyticsLiveMessage | null => {
  if (
    !isRecord(value) ||
    !isString(value.type) ||
    !isString(value.timestamp) ||
    !isRecord(value.data)
  ) {
    return null
  }

  if (
    value.type === 'analytics.live_update' &&
    isNumber(value.data.todayRevenue) &&
    isNumber(value.data.todayOrdersCount) &&
    isNumber(value.data.todayAverageOrderValue) &&
    isNumber(value.data.activeOrdersCount) &&
    isNumber(value.data.servedOrdersCount) &&
    (!('lastOrder' in value.data) ||
      value.data.lastOrder === undefined ||
      isRecentOrder(value.data.lastOrder))
  ) {
    return {
      type: value.type,
      timestamp: value.timestamp,
      data: {
        todayRevenue: value.data.todayRevenue,
        todayOrdersCount: value.data.todayOrdersCount,
        todayAverageOrderValue: value.data.todayAverageOrderValue,
        activeOrdersCount: value.data.activeOrdersCount,
        servedOrdersCount: value.data.servedOrdersCount,
        ...(isRecentOrder(value.data.lastOrder) ? { lastOrder: value.data.lastOrder } : {}),
      },
    }
  }

  if (
    value.type === 'analytics.popular_items' &&
    Array.isArray(value.data.popularItems) &&
    value.data.popularItems.every(isPopularItem)
  ) {
    return {
      type: value.type,
      timestamp: value.timestamp,
      data: {
        popularItems: value.data.popularItems,
      },
    }
  }

  if (
    value.type === 'order.status_changed' &&
    isString(value.data.orderId) &&
    isString(value.data.tableNumber) &&
    isString(value.data.previousStatus) &&
    isOrderStatus(value.data.newStatus) &&
    isNumber(value.data.activeOrdersCount) &&
    isNumber(value.data.servedOrdersCount)
  ) {
    return {
      type: value.type,
      timestamp: value.timestamp,
      data: {
        orderId: value.data.orderId,
        tableNumber: value.data.tableNumber,
        previousStatus: value.data.previousStatus,
        newStatus: value.data.newStatus,
        activeOrdersCount: value.data.activeOrdersCount,
        servedOrdersCount: value.data.servedOrdersCount,
      },
    }
  }

  return null
}

const mergeRecentOrders = (
  currentOrders: ReadonlyArray<ManagerAnalyticsRecentOrder>,
  nextOrder: ManagerAnalyticsRecentOrder,
): ReadonlyArray<ManagerAnalyticsRecentOrder> => {
  const dedupedOrders = currentOrders.filter((order) => order.id !== nextOrder.id)
  const targetLength = dedupedOrders.length > 0 ? dedupedOrders.length : 5

  return [nextOrder, ...dedupedOrders].slice(0, targetLength)
}

const updateRecentOrderStatus = (
  currentOrders: ReadonlyArray<ManagerAnalyticsRecentOrder>,
  input: ManagerAnalyticsOrderStatusChangedMessage['data'],
): ReadonlyArray<ManagerAnalyticsRecentOrder> =>
  currentOrders.map((order) =>
    order.id === input.orderId ? { ...order, status: input.newStatus } : order,
  )

export const mergeManagerOverviewWithLiveMessage = (
  overview: ManagerAnalyticsOverviewSuccessResponse,
  message: ManagerAnalyticsLiveMessage,
): ManagerAnalyticsOverviewSuccessResponse => {
  const freshness = {
    status: 'fresh' as const,
    asOf: message.timestamp,
    source: 'websocket' as const,
  }

  if (message.type === 'analytics.live_update') {
    return {
      ...overview,
      todayRevenue: message.data.todayRevenue,
      todayOrdersCount: message.data.todayOrdersCount,
      todayAverageOrderValue: message.data.todayAverageOrderValue,
      activeOrdersCount: message.data.activeOrdersCount,
      servedOrdersCount: message.data.servedOrdersCount,
      recentOrders: message.data.lastOrder
        ? mergeRecentOrders(overview.recentOrders, message.data.lastOrder)
        : overview.recentOrders,
      freshness,
    }
  }

  if (message.type === 'analytics.popular_items') {
    return {
      ...overview,
      popularItems: message.data.popularItems,
      freshness,
    }
  }

  return {
    ...overview,
    activeOrdersCount: message.data.activeOrdersCount,
    servedOrdersCount: message.data.servedOrdersCount,
    recentOrders: updateRecentOrderStatus(overview.recentOrders, message.data),
    freshness,
  }
}
