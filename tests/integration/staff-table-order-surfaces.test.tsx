import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CashierQueueOrder } from '@/contracts/rest/cashier.contract'
import { CashierAwaitingTab } from '@/pages/cashier/cashier-awaiting-tab'
import { KitchenQueuePanel } from '@/pages/kitchen/kitchen-queue-panel'
import { WaiterOrdersPage } from '@/pages/waiter/waiter-orders-page'

const waiterApiMocks = vi.hoisted(() => ({
  useAcceptOrderMutation: vi.fn(),
  useGetWaiterOrdersQuery: vi.fn(),
  useGetWaiterStatsQuery: vi.fn(),
  useServeOrderMutation: vi.fn(),
}))

const kitchenApiMocks = vi.hoisted(() => ({
  useGetKitchenQueueQuery: vi.fn(),
  usePrepareOrderMutation: vi.fn(),
}))

vi.mock('@/services/api/waiter-api', () => ({
  useAcceptOrderMutation: waiterApiMocks.useAcceptOrderMutation,
  useGetWaiterOrdersQuery: waiterApiMocks.useGetWaiterOrdersQuery,
  useGetWaiterStatsQuery: waiterApiMocks.useGetWaiterStatsQuery,
  useServeOrderMutation: waiterApiMocks.useServeOrderMutation,
}))

vi.mock('@/services/api/kitchen-api', () => ({
  useGetKitchenQueueQuery: kitchenApiMocks.useGetKitchenQueueQuery,
  usePrepareOrderMutation: kitchenApiMocks.usePrepareOrderMutation,
}))

const tableWaiterOrder = {
  id: 'order-shared-001',
  status: 'PENDING' as const,
  serviceMode: 'WAITER' as const,
  tableId: 'table-007',
  tableNumber: '7',
  tableSessionId: 'session-007',
  createdAt: '2026-05-10T10:00:00Z',
  completedAt: null,
  totalPrice: 32,
  tableTotal: 32,
  elapsedMinutes: 4,
  participationMode: 'SHARED_ORDER' as const,
  placedByDisplayName: 'Mina',
  organizerDisplayName: 'Mina',
  participantCount: 3,
  sessionParticipantCount: 3,
  participantSections: [
    {
      participantId: 'participant-mina',
      customerId: 'customer-mina',
      displayName: 'Mina',
      role: 'ORGANIZER' as const,
      subtotal: 20,
      lines: [
        {
          id: 'line-mina-1',
          menuItemId: 'menu-pizza',
          menuItemName: 'Pizza',
          quantity: 1,
          notes: null,
          lineTotal: 20,
        },
      ],
    },
    {
      participantId: 'participant-rafi',
      customerId: 'customer-rafi',
      displayName: 'Rafi',
      role: 'PARTICIPANT' as const,
      subtotal: 12,
      lines: [
        {
          id: 'line-rafi-1',
          menuItemId: 'menu-pasta',
          menuItemName: 'Pasta',
          quantity: 1,
          notes: null,
          lineTotal: 12,
        },
      ],
    },
  ],
}

const cashierTableOrder: CashierQueueOrder = {
  id: 'cashier-shared-001',
  status: 'SERVED',
  serviceMode: 'WAITER',
  tableId: 'table-007',
  tableNumber: 'Table 7',
  tableSessionId: 'session-007',
  itemCount: 3,
  totalPrice: 32,
  tableTotal: 32,
  paidAt: null,
  elapsedMinutes: 8,
  participationMode: 'SHARED_ORDER',
  placedByDisplayName: 'Mina',
  organizerDisplayName: 'Mina',
  participantCount: 3,
  sessionParticipantCount: 3,
  participantSections: [
    {
      participantId: 'participant-mina',
      customerId: 'customer-mina',
      displayName: 'Mina',
      role: 'ORGANIZER',
      subtotal: 20,
      lines: [
        { id: 'line-mina-1', menuItemId: 'menu-pizza', name: 'Pizza', quantity: 1, lineTotal: 20 },
      ],
    },
    {
      participantId: 'participant-rafi',
      customerId: 'customer-rafi',
      displayName: 'Rafi',
      role: 'PARTICIPANT',
      subtotal: 12,
      lines: [
        { id: 'line-rafi-1', menuItemId: 'menu-pasta', name: 'Pasta', quantity: 1, lineTotal: 12 },
      ],
    },
  ],
}

describe('staff table-order surfaces', () => {
  beforeEach(() => {
    waiterApiMocks.useAcceptOrderMutation.mockReturnValue([
      vi.fn(() => ({ unwrap: () => Promise.resolve(undefined) })),
      { isLoading: false },
    ])
    waiterApiMocks.useServeOrderMutation.mockReturnValue([
      vi.fn(() => ({ unwrap: () => Promise.resolve(undefined) })),
      { isLoading: false },
    ])
    waiterApiMocks.useGetWaiterStatsQuery.mockReturnValue({
      data: {
        serviceMode: 'WAITER',
        activeOrders: 2,
        completedToday: 0,
        occupiedTables: 1,
        todayRevenue: 0,
      },
      isError: false,
      isLoading: false,
    })
    kitchenApiMocks.usePrepareOrderMutation.mockReturnValue([vi.fn(), { isLoading: false }])
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows waiter active table orders with participant context and order-level actions', () => {
    waiterApiMocks.useGetWaiterOrdersQuery.mockReturnValue({
      data: {
        orders: [tableWaiterOrder],
        counts: { active: 1, completed: 0 },
      },
      isLoading: false,
      isError: false,
    })

    render(
      <MemoryRouter initialEntries={['/waiter/orders']}>
        <WaiterOrdersPage />
      </MemoryRouter>,
    )

    expect(screen.getAllByText(/table total/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/shared table order/i).length).toBeGreaterThanOrEqual(1)
    fireEvent.click(screen.getByRole('button', { name: /table 7/i }))
    expect(screen.getByText(/participant sections/i)).toBeInTheDocument()
    expect(screen.getByText(/mina/i)).toBeInTheDocument()
    expect(screen.getByText(/rafi/i)).toBeInTheDocument()
    expect(screen.queryByText(/linked order/i)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /accept/i })).toHaveLength(1)
  })

  it('shows kitchen session chips and related-ticket cues without removing order actions', () => {
    kitchenApiMocks.useGetKitchenQueueQuery.mockReturnValue({
      data: {
        orders: [
          {
            id: 'kitchen-order-001',
            status: 'ACCEPTED',
            serviceMode: 'WAITER',
            tableId: 'table-007',
            tableNumber: '7',
            tableSessionId: 'session-007',
            participationMode: 'SHARED_ORDER',
            participantCount: 3,
            sessionParticipantCount: 3,
            participantSections: [
              {
                participantId: 'participant-mina',
                customerId: 'customer-mina',
                displayName: 'Mina',
                role: 'ORGANIZER',
                subtotal: 20,
                lines: [
                  {
                    id: 'line-mina-1',
                    menuItemId: 'menu-pizza',
                    menuItemName: 'Pizza',
                    quantity: 1,
                    notes: null,
                  },
                ],
              },
            ],
            items: [
              {
                id: 'item-001',
                menuItemId: 'menu-001',
                menuItemName: 'Margherita Pizza',
                quantity: 1,
                notes: '',
                itemPrice: 12,
                extrasPrice: 0,
                selectedExtras: [],
              },
            ],
          },
        ],
        count: 1,
      },
      isLoading: false,
      isError: false,
    })

    render(<KitchenQueuePanel />)

    expect(screen.getByText(/session/i)).toBeInTheDocument()
    expect(screen.getByText(/shared table order/i)).toBeInTheDocument()
    expect(screen.getByText(/3 diners/i)).toBeInTheDocument()
    expect(screen.getByText(/participant sections/i)).toBeInTheDocument()
    expect(screen.getByText(/mina/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start cooking/i })).toBeInTheDocument()
  })

  it('shows cashier table-order total and participant label while payment remains order-level', () => {
    render(
      <CashierAwaitingTab
        errorMessage={null}
        isError={false}
        isLoading={false}
        onRetry={vi.fn()}
        onViewTicket={vi.fn()}
        orders={[cashierTableOrder]}
      />,
    )

    expect(screen.getAllByText(/table 7/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/shared table order/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/table total/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/participant sections/i)).toBeInTheDocument()
    expect(screen.queryByText(/payable orders/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/group total/i)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /open ticket to pay/i })).toHaveLength(1)
  })
})
