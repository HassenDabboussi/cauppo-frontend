import { describe, expect, it } from 'vitest'

import { calculateWaiterHistorySummary } from '@/pages/waiter/waiter-orders-page'

describe('waiter history summary', () => {
  it('derives completed count, revenue, and average order value from served history rows only', () => {
    const summary = calculateWaiterHistorySummary([
      {
        completedAt: '2026-05-04T12:00:00Z',
        createdAt: '2026-05-04T11:10:00Z',
        elapsedMinutes: 50,
        id: 'ord-served-1',
        serviceMode: 'WAITER',
        status: 'SERVED',
        tableId: 'table-1',
        tableSessionId: 'session-1',
        totalPrice: 18,
      },
      {
        completedAt: '2026-05-04T12:20:00Z',
        createdAt: '2026-05-04T11:40:00Z',
        elapsedMinutes: 40,
        id: 'ord-served-2',
        serviceMode: 'WAITER',
        status: 'SERVED',
        tableId: 'table-2',
        tableSessionId: 'session-2',
        totalPrice: 30,
      },
      {
        completedAt: '2026-05-04T12:25:00Z',
        createdAt: '2026-05-04T12:00:00Z',
        elapsedMinutes: 25,
        id: 'ord-cancelled-1',
        serviceMode: 'WAITER',
        status: 'CANCELLED',
        tableId: 'table-3',
        tableSessionId: 'session-3',
        totalPrice: 99,
      },
    ])

    expect(summary.completedCount).toBe(2)
    expect(summary.totalRevenue).toBe(48)
    expect(summary.averageOrderValue).toBe(24)
  })
})
