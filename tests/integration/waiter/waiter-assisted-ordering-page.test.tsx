import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { DraftCartItem } from '@/components/customer/menu-item-sheet'
import { WaiterAssistedOrderingPage } from '@/pages/waiter/waiter-assisted-ordering-page'

const waiterApiMocks = vi.hoisted(() => ({
  useCreateWaiterOrderMutation: vi.fn(),
}))

const tableApiMocks = vi.hoisted(() => ({
  useGetMenuQuery: vi.fn(),
  useGetTableContextQuery: vi.fn(),
}))

const menuSheetMocks = vi.hoisted(() => ({
  renderCount: 0,
}))

vi.mock('@/services/api/waiter-api', () => ({
  useCreateWaiterOrderMutation: waiterApiMocks.useCreateWaiterOrderMutation,
}))

vi.mock('@/services/api/table-api', () => ({
  useGetMenuQuery: tableApiMocks.useGetMenuQuery,
  useGetTableContextQuery: tableApiMocks.useGetTableContextQuery,
}))

vi.mock('@/components/customer/menu-item-sheet', () => ({
  MenuItemSheet: ({
    onAddToCart,
    selectedItemId,
  }: {
    onAddToCart: (item: DraftCartItem) => Promise<void>
    selectedItemId: string | null
  }) => {
    menuSheetMocks.renderCount += 1

    if (!selectedItemId) {
      return <div data-testid='menu-item-sheet-idle'>Mock MenuItemSheet idle</div>
    }

    return (
      <div data-testid='menu-item-sheet'>
        <button
          onClick={() =>
            void onAddToCart({
              imageUrl: null,
              itemPrice: 12,
              menuItemId: selectedItemId,
              name: 'Classic Burger',
              notes: null,
              quantity: 1,
              selectedExtras: [],
            })
          }
          type='button'
        >
          Add plain burger
        </button>
        <button
          onClick={() =>
            void onAddToCart({
              imageUrl: null,
              itemPrice: 12,
              menuItemId: selectedItemId,
              name: 'Classic Burger',
              notes: 'No onions',
              quantity: 1,
              selectedExtras: [],
            })
          }
          type='button'
        >
          Add burger with notes
        </button>
        <button
          onClick={() =>
            void onAddToCart({
              imageUrl: null,
              itemPrice: 12,
              menuItemId: selectedItemId,
              name: 'Classic Burger',
              notes: null,
              quantity: 1,
              selectedExtras: [{ id: 'extra-cheese', name: 'Cheese', price: 1.5 }],
            })
          }
          type='button'
        >
          Add burger with cheese
        </button>
      </div>
    )
  },
  // type-only import compatibility in the page
}))

const validTableId = '660e8400-e29b-41d4-a716-446655440001'

function CurrentPathProbe() {
  const location = useLocation()

  return (
    <div>
      <div aria-label='current path'>{location.pathname}</div>
      <div aria-label='current search'>{location.search}</div>
    </div>
  )
}

function renderWaiterAssistPage(initialEntry = `/waiter/assist?tableId=${validTableId}`) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<WaiterAssistedOrderingPage />} path='/waiter/assist' />
        <Route element={<CurrentPathProbe />} path='/waiter/orders/:orderId' />
      </Routes>
    </MemoryRouter>,
  )
}

function renderAssistPageWithInitialEntry(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<WaiterAssistedOrderingPage />} path='/waiter/assist' />
        <Route element={<CurrentPathProbe />} path='/waiter/orders/:orderId' />
      </Routes>
    </MemoryRouter>,
  )
}

const menuFixture = {
  categories: [
    {
      id: 'cat-burgers',
      name: 'Burgers',
      items: [
        {
          id: 'item-burger',
          name: 'Classic Burger',
          description: 'Chargrilled burger with fries',
          imageUrl: null,
          isAvailable: true,
          price: 12,
        },
      ],
    },
  ],
}

const tableContextFixture = {
  activeSession: null,
  menuId: 'menu-001',
  restaurant: {
    id: 'rest-001',
    logoImageUrl: null,
    name: 'Cauppo Bistro',
    serviceMode: 'WAITER',
  },
  table: {
    id: validTableId,
    number: '7',
    restaurantId: 'rest-001',
  },
}

describe('waiter assisted ordering page', () => {
  const createOrderSpy = vi.fn()

  beforeEach(() => {
    menuSheetMocks.renderCount = 0
    createOrderSpy.mockReset()
    createOrderSpy.mockReturnValue({
      unwrap: () => Promise.resolve({ id: 'order-waiter-001' }),
    })

    waiterApiMocks.useCreateWaiterOrderMutation.mockReturnValue([
      createOrderSpy,
      { error: undefined, isLoading: false },
    ])

    tableApiMocks.useGetTableContextQuery.mockReturnValue({
      data: tableContextFixture,
      error: undefined,
      isError: false,
      isLoading: false,
    })

    tableApiMocks.useGetMenuQuery.mockReturnValue({
      data: menuFixture,
      error: undefined,
      isError: false,
      isLoading: false,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('uses MenuItemSheet for item customization and keeps distinct notes and extras as separate cart lines', async () => {
    renderWaiterAssistPage()

    expect(screen.getByTestId('menu-item-sheet-idle')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /classic burger/i }))
    expect(await screen.findByTestId('menu-item-sheet')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /add plain burger/i }))
    fireEvent.click(screen.getByRole('button', { name: /classic burger/i }))
    fireEvent.click(screen.getByRole('button', { name: /add burger with notes/i }))
    fireEvent.click(screen.getByRole('button', { name: /classic burger/i }))
    fireEvent.click(screen.getByRole('button', { name: /add burger with cheese/i }))

    fireEvent.click(screen.getByRole('button', { name: /cart/i }))

    expect(await screen.findByText(/order cart/i)).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: /remove classic burger from cart/i }),
    ).toHaveLength(3)
    expect(screen.getByText(/note: no onions/i)).toBeInTheDocument()
    expect(screen.getByText('Cheese')).toBeInTheDocument()
  })

  it('updates quantity and removes cart lines before placement', async () => {
    renderWaiterAssistPage()

    fireEvent.click(screen.getByRole('button', { name: /classic burger/i }))
    fireEvent.click(await screen.findByRole('button', { name: /add plain burger/i }))
    fireEvent.click(screen.getByRole('button', { name: /cart/i }))

    await screen.findByText(/order cart/i)

    fireEvent.click(screen.getByRole('button', { name: /increase quantity for classic burger/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cart 2/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /remove classic burger from cart/i }))

    await waitFor(() => {
      expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument()
    })
  })

  it('submits only the direct waiter-order payload and navigates to the waiter order detail', async () => {
    renderWaiterAssistPage()

    fireEvent.click(screen.getByRole('button', { name: /classic burger/i }))
    fireEvent.click(await screen.findByRole('button', { name: /add burger with notes/i }))
    fireEvent.click(screen.getByRole('button', { name: /classic burger/i }))
    fireEvent.click(screen.getByRole('button', { name: /add burger with cheese/i }))
    fireEvent.click(screen.getByRole('button', { name: /cart/i }))
    fireEvent.click(screen.getByRole('button', { name: /place order/i }))

    await waitFor(() => {
      expect(createOrderSpy).toHaveBeenCalledWith({
        tableId: validTableId,
        items: [
          {
            menuItemId: 'item-burger',
            notes: 'No onions',
            quantity: 1,
            selectedExtras: [],
          },
          {
            menuItemId: 'item-burger',
            notes: null,
            quantity: 1,
            selectedExtras: ['extra-cheese'],
          },
        ],
      })
    })

    expect(screen.getByLabelText(/current path/i)).toHaveTextContent(
      '/waiter/orders/order-waiter-001',
    )
  })

  it('shows actionable errors for an invalid table id, empty cart, and placement failures', async () => {
    renderAssistPageWithInitialEntry('/waiter/assist?tableId=not-a-table-id')

    expect(await screen.findByText(/does not contain a valid table id/i)).toBeInTheDocument()

    cleanup()

    renderWaiterAssistPage()

    fireEvent.click(screen.getByRole('button', { name: /cart/i }))

    expect(await screen.findByText(/your cart is empty/i)).toBeInTheDocument()
    expect(
      screen.getByText(/add menu items before placing the assisted order/i),
    ).toBeInTheDocument()

    cleanup()

    waiterApiMocks.useCreateWaiterOrderMutation.mockReturnValue([
      vi.fn(() => ({
        unwrap: () =>
          Promise.reject({ code: 'INVALID_EXTRAS', message: 'invalid extras', status: 400 }),
      })),
      { error: undefined, isLoading: false },
    ])

    renderWaiterAssistPage()

    fireEvent.click(screen.getByRole('button', { name: /classic burger/i }))
    fireEvent.click(await screen.findByRole('button', { name: /add burger with cheese/i }))
    fireEvent.click(screen.getByRole('button', { name: /cart/i }))
    fireEvent.click(screen.getByRole('button', { name: /place order/i }))

    expect(
      await screen.findByText(/selected extras is no longer valid for its menu item/i),
    ).toBeInTheDocument()
  })
})
