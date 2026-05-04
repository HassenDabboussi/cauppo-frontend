import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const waiterOrdersContractPath = resolve(
  import.meta.dirname,
  '../../contracts/rest/waiter-orders.contract.ts',
)
const waiterOrdersPagePath = resolve(
  import.meta.dirname,
  '../../src/pages/waiter/waiter-orders-page.tsx',
)
const waiterAssistedOrderingPagePath = resolve(
  import.meta.dirname,
  '../../src/pages/waiter/waiter-assisted-ordering-page.tsx',
)

const waiterOrdersContractSource = readFileSync(waiterOrdersContractPath, 'utf8')
const waiterOrdersPageSource = readFileSync(waiterOrdersPagePath, 'utf8')
const waiterAssistedOrderingPageSource = readFileSync(waiterAssistedOrderingPagePath, 'utf8')

describe('waiter table metadata contract', () => {
  it('defines human-readable table metadata on waiter-facing order rows', () => {
    expect(waiterOrdersContractSource).toContain('tableNumber: string | null')
  })

  it('forbids raw tableId-first rendering in waiter order cards and preserves friendly assisted-order confirmation labels', () => {
    expect(waiterOrdersPageSource).toContain('tableNumber')
    expect(waiterOrdersPageSource).not.toContain('order.tableId.slice(')
    expect(waiterAssistedOrderingPageSource).toContain('tableContext?.table.number ??')
    expect(waiterAssistedOrderingPageSource).not.toContain('tableContext?.table.id')
  })
})