import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const waiterHistoryContractPath = resolve(
  import.meta.dirname,
  '../../contracts/rest/waiter-history.contract.ts',
)
const waiterOrdersPagePath = resolve(
  import.meta.dirname,
  '../../src/pages/waiter/waiter-orders-page.tsx',
)
const waiterApiPath = resolve(import.meta.dirname, '../../src/services/api/waiter-api.ts')

const waiterHistoryContractSource = readFileSync(waiterHistoryContractPath, 'utf8')
const waiterOrdersPageSource = readFileSync(waiterOrdersPagePath, 'utf8')
const waiterApiSource = readFileSync(waiterApiPath, 'utf8')

describe('waiter history contract', () => {
  it('defines a since-bounded completed-history consumer contract with the timing and monetary fields needed for frontend-derived summaries', () => {
    expect(waiterHistoryContractSource).toContain("tab: 'completed' | 'history'")
    expect(waiterHistoryContractSource).toContain('since: string')
    expect(waiterHistoryContractSource).toContain('createdAt: string')
    expect(waiterHistoryContractSource).toContain('completedAt: string')
    expect(waiterHistoryContractSource).toContain('totalPrice: number')
  })

  it('requires the completed-orders surface to derive totals from returned history rows instead of placeholder math', () => {
    expect(waiterApiSource).toContain('params.since')
    expect(waiterOrdersPageSource).toContain('tab === \'completed\'')
    expect(waiterOrdersPageSource).toContain('reduce(')
    expect(waiterOrdersPageSource).toContain('order.totalPrice')
    expect(waiterOrdersPageSource).not.toContain('const totalRevenue = servedOrders.length')
    expect(waiterOrdersPageSource).not.toContain('servedOrders.length * 10')
  })
})