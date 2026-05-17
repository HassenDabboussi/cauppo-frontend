import { describe, expect, it } from 'vitest'

import { normalizeCustomerTableTarget } from '@/lib/customer-scanner'

const canonicalTableId = '660e8400-e29b-41d4-a716-446655440001'
const cauppoOrigin = 'https://app.cauppo.localhost'

describe('normalizeCustomerTableTarget', () => {
  it('accepts a raw canonical table id', () => {
    expect(normalizeCustomerTableTarget(canonicalTableId, [cauppoOrigin])).toEqual({
      source: 'PASTED_TABLE_ID',
      tableId: canonicalTableId,
    })
  })

  it('accepts a relative table url payload', () => {
    expect(normalizeCustomerTableTarget(`/table/${canonicalTableId}`, [cauppoOrigin])).toEqual({
      source: 'PASTED_TABLE_URL',
      tableId: canonicalTableId,
    })
  })

  it('accepts a full absolute table url payload', () => {
    expect(
      normalizeCustomerTableTarget(`${cauppoOrigin}/table/${canonicalTableId}/menu?source=qr`, [
        cauppoOrigin,
      ]),
    ).toEqual({
      source: 'PASTED_TABLE_URL',
      tableId: canonicalTableId,
    })
  })

  it('rejects unsupported payloads', () => {
    expect(
      normalizeCustomerTableTarget('https://example.com/not-cauppo', [cauppoOrigin]),
    ).toBeNull()
    expect(normalizeCustomerTableTarget('table-7', [cauppoOrigin])).toBeNull()
    expect(normalizeCustomerTableTarget('/table/not-a-uuid', [cauppoOrigin])).toBeNull()
  })
})
