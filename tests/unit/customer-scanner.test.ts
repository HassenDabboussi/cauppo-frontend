import { describe, expect, it } from 'vitest'

import {
  isCanonicalTableId,
  normalizeCustomerTableTarget,
} from '@/lib/customer-scanner'

describe('customer scanner table-target normalization', () => {
  const tableId = '660e8400-e29b-41d4-a716-446655440001'

  it('accepts a raw canonical table UUID', () => {
    expect(isCanonicalTableId(tableId)).toBe(true)
    expect(normalizeCustomerTableTarget(tableId)).toEqual({
      source: 'PASTED_TABLE_ID',
      tableId,
})
  })

  it('accepts a Cauppo table URL from an allowed origin', () => {
    expect(
      normalizeCustomerTableTarget(`https://app.cauppo.app/table/${tableId}`, [
        'https://app.cauppo.app',
      ]),
    ).toEqual({
      source: 'PASTED_TABLE_URL',
      tableId,
    })
  })

  it('rejects table URLs from disallowed origins', () => {
    expect(
      normalizeCustomerTableTarget(`https://example.com/table/${tableId}`, [
        'https://app.cauppo.app',
      ]),
    ).toBeNull()
  })

  it('rejects non-canonical manual payloads', () => {
    expect(normalizeCustomerTableTarget('Table 5')).toBeNull()
    expect(normalizeCustomerTableTarget('restaurant-code:spizzala')).toBeNull()
    expect(normalizeCustomerTableTarget('https://app.cauppo.app/menu')).toBeNull()
  })
})
