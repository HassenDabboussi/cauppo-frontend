import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KitchenOrderCard } from '@/components/kitchen/kitchen-order-card'
import { KitchenOrderDetailModal } from '@/components/kitchen/kitchen-order-detail-modal'
import type { KitchenQueueOrder } from '@/contracts/rest/kitchen.contract'

vi.mock('@/services/api/kitchen-api', async () => {
  const actual = await vi.importActual('@/services/api/kitchen-api')

  return {
    ...actual,
    usePrepareOrderMutation: () => [vi.fn(), { isLoading: false }],
    useReadyOrderMutation: () => [vi.fn(), { isLoading: false }],
  }
})

const queueOrderFixture: KitchenQueueOrder = {
  id: 'order-kitchen-001',
  status: 'ACCEPTED',
  serviceMode: 'WAITER',
  tableId: 'table-001',
  tableNumber: '7',
  tableSessionId: 'session-001',
  items: [
    {
      id: 'item-001',
      menuItemId: 'menu-001',
      menuItemName: 'Margherita Pizza',
      quantity: 2,
      notes: 'Extra cheese',
      itemPrice: 12,
      extrasPrice: 2,
      selectedExtras: [{ id: 'extra-001', name: 'Olives', price: 1 }],
    },
  ],
}

afterEach(() => {
  cleanup()
})

describe('kitchen data rendering', () => {
  it('renders queue cards from shipped producer fields only', () => {
    render(
      <KitchenOrderCard
        order={queueOrderFixture}
        statusColor='#2563EB'
      />,
    )

    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('Margherita Pizza')).toBeInTheDocument()
    expect(screen.getByText('Olives')).toBeInTheDocument()
    expect(screen.getByText('"Extra cheese"')).toBeInTheDocument()
    expect(screen.queryByText(/Session/i)).not.toBeInTheDocument()
  })

  it('renders detail modal items, extras, and notes without undocumented session fields', () => {
    render(
      <KitchenOrderDetailModal
        order={queueOrderFixture}
        onClose={vi.fn()}
      />,
    )

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Margherita Pizza')).toBeInTheDocument()
    expect(within(dialog).getByText('Olives')).toBeInTheDocument()
    expect(within(dialog).getByText('Customer Notes')).toBeInTheDocument()
    expect(within(dialog).getByText(/Margherita Pizza:/)).toBeInTheDocument()
    expect(within(dialog).getAllByText(/Extra cheese/)).toHaveLength(2)
    expect(within(dialog).queryByText(/Table session with/i)).not.toBeInTheDocument()
  })
})