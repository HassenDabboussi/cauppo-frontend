import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const waiterLayoutPath = resolve(import.meta.dirname, '../../src/pages/waiter/waiter-layout.tsx')
const waiterOrdersPagePath = resolve(
  import.meta.dirname,
  '../../src/pages/waiter/waiter-orders-page.tsx',
)

const waiterLayoutSource = readFileSync(waiterLayoutPath, 'utf8')
const waiterOrdersPageSource = readFileSync(waiterOrdersPagePath, 'utf8')

describe('waiter layout loading guard', () => {
  it('keeps the waiter shell mounted while stats are loading or temporarily unavailable', () => {
    expect(waiterLayoutSource).toContain('<Outlet />')
    expect(waiterLayoutSource).toContain('Skeleton')
    expect(waiterLayoutSource).toContain('Alert')
    expect(waiterLayoutSource).not.toContain('if (statsLoading) {')
    expect(waiterLayoutSource).not.toContain('return <WaiterSelfServicePage />')
  })

  it('moves waiter-only action blocking to the orders surface instead of layout-wide gating', () => {
    expect(waiterOrdersPageSource).toContain('useGetWaiterStatsQuery')
    expect(waiterOrdersPageSource).toContain('waiterActionsEnabled')
    expect(waiterOrdersPageSource).toContain('Self-service mode is active')
  })
})
