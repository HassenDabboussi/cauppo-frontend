import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const waiterPagePath = resolve(
  import.meta.dirname,
  '../../src/pages/waiter/waiter-assisted-ordering-page.tsx',
)
const baseApiPath = resolve(import.meta.dirname, '../../src/services/api/base-api.ts')
const tableApiPath = resolve(import.meta.dirname, '../../src/services/api/table-api.ts')
const waiterApiPath = resolve(import.meta.dirname, '../../src/services/api/waiter-api.ts')

const waiterPageSource = readFileSync(waiterPagePath, 'utf8')
const baseApiSource = readFileSync(baseApiPath, 'utf8')
const tableApiSource = readFileSync(tableApiPath, 'utf8')
const waiterApiSource = readFileSync(waiterApiPath, 'utf8')

describe('waiter assisted ordering active-role contract', () => {
  it('uses shared active-role client hooks for table context, menu loading, and order placement instead of raw fetch', () => {
    expect(waiterPageSource).toContain('useLazyGetTableContextQuery')
    expect(waiterPageSource).toContain('useLazyGetMenuQuery')
    expect(waiterPageSource).toContain('usePlaceWaiterAssistedOrderMutation')
    expect(waiterPageSource).not.toContain('await fetch(')
    expect(waiterPageSource).not.toContain('Authorization = `Bearer')
    expect(waiterPageSource).not.toContain("headers: Record<string, string>")

    expect(tableApiSource).toContain('getTableContext')
    expect(tableApiSource).toContain('getMenu')
    expect(waiterApiSource).toContain('placeWaiterAssistedOrder')
  })

  it('fails closed through the shared active-role rest gate instead of waiter-local auth fallback logic', () => {
    expect(baseApiSource).toContain('ACTIVE_ROLE_REQUIRED')
    expect(baseApiSource).toContain('applyActiveRoleRecovery')
    expect(baseApiSource).toContain("headers.set('X-Cauppo-Active-Role', activeRoleCarrier)")

    expect(waiterPageSource).not.toContain('useAuthSession')
    expect(waiterPageSource).not.toContain('X-Cauppo-Active-Role')
    expect(waiterPageSource).not.toContain('accessToken')
  })
})