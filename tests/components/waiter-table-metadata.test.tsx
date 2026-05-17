import { describe, expect, it } from 'vitest'

import { formatWaiterTableLabel } from '@/pages/waiter/waiter-orders-page'

describe('formatWaiterTableLabel', () => {
  it('renders a human-readable table label when metadata exists', () => {
    expect(formatWaiterTableLabel('12')).toBe('Table 12')
    expect(formatWaiterTableLabel('A7')).toBe('Table A7')
  })

  it('returns a friendly fallback when table metadata is unavailable', () => {
    expect(formatWaiterTableLabel(null)).toBe('Table unavailable')
    expect(formatWaiterTableLabel('   ')).toBe('Table unavailable')
  })
})
