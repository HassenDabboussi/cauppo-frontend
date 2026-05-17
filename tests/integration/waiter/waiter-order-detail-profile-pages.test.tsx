import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { WaiterOrderDetailPage } from '@/pages/waiter/waiter-order-detail-page'
import { WaiterProfilePage } from '@/pages/waiter/waiter-profile-page'

const waiterApiMocks = vi.hoisted(() => ({
  useGetWaiterOrderDetailQuery: vi.fn(),
  useServeOrderMutation: vi.fn(),
}))

const profileApiMocks = vi.hoisted(() => ({
  useGetUserProfileQuery: vi.fn(),
  useUpdateUserProfileMutation: vi.fn(),
}))

vi.mock('@/services/api/waiter-api', () => ({
  useGetWaiterOrderDetailQuery: waiterApiMocks.useGetWaiterOrderDetailQuery,
  useServeOrderMutation: waiterApiMocks.useServeOrderMutation,
}))

vi.mock('@/services/api/profile-api', () => ({
  useGetUserProfileQuery: profileApiMocks.useGetUserProfileQuery,
  useUpdateUserProfileMutation: profileApiMocks.useUpdateUserProfileMutation,
}))

const baseOrderDetail = {
  acceptedAt: '2026-05-16T10:05:00Z',
  acceptedBy: null,
  cancelledAt: null,
  createdAt: '2026-05-16T10:00:00Z',
  customerId: null,
  customerName: '',
  id: 'ord-waiter-001',
  items: [
    {
      extras: [{ name: 'Cheese', price: 1.5 }],
      extrasPrice: 1.5,
      id: 'line-001',
      itemPrice: 12,
      lineTotal: 13.5,
      menuItemId: 'item-001',
      name: 'Classic Burger',
      notes: 'No onions',
      quantity: 1,
    },
  ],
  paidAt: null,
  participantSections: [
    {
      customerId: '',
      displayName: 'Casey Floor Captain',
      lines: [
        { id: 'line-001', menuItemId: 'item-001', menuItemName: 'Classic Burger', quantity: 1 },
      ],
      participantId: '',
      role: 'WAITER',
      subtotal: 13.5,
    },
  ],
  participationMode: null,
  preparingStartedAt: '2026-05-16T10:06:00Z',
  readyAt: '2026-05-16T10:12:00Z',
  restaurantId: 'rest-001',
  servedAt: '2026-05-16T10:15:00Z',
  status: 'SERVED',
  tableId: 'table-001',
  tableNumber: '7',
  tableSessionId: null,
  tableTotal: 13.5,
  timeline: [
    { actor: null, status: 'PENDING', timestamp: '2026-05-16T10:00:00Z' },
    { actor: null, status: 'ACCEPTED', timestamp: '2026-05-16T10:05:00Z' },
    { actor: null, status: 'PREPARING', timestamp: '2026-05-16T10:06:00Z' },
    { actor: null, status: 'READY', timestamp: '2026-05-16T10:12:00Z' },
    { actor: null, status: 'SERVED', timestamp: '2026-05-16T10:15:00Z' },
  ],
  totalPrice: 13.5,
}

const baseProfile = {
  avatarUrl: null,
  email: 'waiter@cauppo.test',
  id: 'waiter-user-001',
  name: 'Casey Floor Captain',
  roles: [
    {
      contextId: 'rest-001',
      contextName: 'Cauppo Bistro',
      contextType: 'RESTAURANT',
      isActive: true,
      role: 'WAITER',
      roleId: 'role-waiter-001',
    },
  ],
  username: 'casey.waiter',
}

function renderWaiterOrderDetailPage() {
  return render(
    <MemoryRouter initialEntries={['/waiter/orders/ord-waiter-001']}>
      <Routes>
        <Route element={<WaiterOrderDetailPage />} path='/waiter/orders/:orderId' />
      </Routes>
    </MemoryRouter>,
  )
}

function renderWaiterProfilePage() {
  return render(
    <MemoryRouter>
      <WaiterProfilePage />
    </MemoryRouter>,
  )
}

describe('waiter order detail and profile pages', () => {
  const serveOrderSpy = vi.fn()
  const updateProfileSpy = vi.fn()

  beforeEach(() => {
    serveOrderSpy.mockReset()
    serveOrderSpy.mockReturnValue({ unwrap: () => Promise.resolve(undefined) })
    updateProfileSpy.mockReset()
    updateProfileSpy.mockReturnValue({
      unwrap: () => Promise.resolve({ ...baseProfile, name: 'Updated Waiter Name' }),
    })

    waiterApiMocks.useServeOrderMutation.mockReturnValue([serveOrderSpy, { isLoading: false }])
    profileApiMocks.useUpdateUserProfileMutation.mockReturnValue([
      updateProfileSpy,
      { isLoading: false },
    ])
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders participant role/display data plus a paid timeline state for waiter order detail', () => {
    waiterApiMocks.useGetWaiterOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        paidAt: '2026-05-16T10:21:00Z',
        status: 'PAID',
        timeline: [
          ...baseOrderDetail.timeline,
          { actor: null, status: 'PAID', timestamp: '2026-05-16T10:21:00Z' },
        ],
      },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderWaiterOrderDetailPage()

    expect(screen.getByRole('heading', { name: /order #ord-wait/i })).toBeInTheDocument()
    expect(screen.getByText('Casey Floor Captain')).toBeInTheDocument()
    expect(screen.getByText('WAITER')).toBeInTheDocument()
    expect(screen.getByText(/note: no onions/i)).toBeInTheDocument()
    expect(screen.getByText(/extras: cheese/i)).toBeInTheDocument()
    expect(screen.getAllByText('Paid').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /serve order/i })).not.toBeInTheDocument()
  })

  it('renders a cancelled timeline state for waiter order detail', () => {
    waiterApiMocks.useGetWaiterOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        acceptedAt: null,
        cancelledAt: '2026-05-16T10:07:00Z',
        preparingStartedAt: null,
        readyAt: null,
        servedAt: null,
        status: 'CANCELLED',
        timeline: [
          { actor: null, status: 'PENDING', timestamp: '2026-05-16T10:00:00Z' },
          { actor: null, status: 'CANCELLED', timestamp: '2026-05-16T10:07:00Z' },
        ],
      },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderWaiterOrderDetailPage()

    expect(screen.getAllByText('Cancelled').length).toBeGreaterThan(0)
  })

  it('only shows the serve action for ready orders and uses the real serve mutation', async () => {
    waiterApiMocks.useGetWaiterOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        servedAt: null,
        status: 'READY',
      },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderWaiterOrderDetailPage()

    fireEvent.click(screen.getByRole('button', { name: /serve order/i }))

    await waitFor(() => {
      expect(serveOrderSpy).toHaveBeenCalledWith('ord-waiter-001')
    })
  })

  it('renders waiter profile data and persists name edits through the profile mutation', async () => {
    profileApiMocks.useGetUserProfileQuery.mockReturnValue({
      data: baseProfile,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderWaiterProfilePage()

    expect(screen.getByRole('heading', { name: /profile/i })).toBeInTheDocument()
    expect(screen.getByText(baseProfile.email)).toBeInTheDocument()
    expect(screen.getByText(baseProfile.username)).toBeInTheDocument()
    expect(screen.getByText('Cauppo Bistro')).toBeInTheDocument()

    const nameSection = screen.getByText('Name').closest('div')?.parentElement
    expect(nameSection).not.toBeNull()

    fireEvent.click(
      within(nameSection as HTMLElement).getAllByRole('button')[0] as HTMLButtonElement,
    )
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Updated Waiter Name' },
    })
    fireEvent.click(
      within(nameSection as HTMLElement).getAllByRole('button')[0] as HTMLButtonElement,
    )

    await waitFor(() => {
      expect(updateProfileSpy).toHaveBeenCalledWith({ name: 'Updated Waiter Name' })
    })
  })
})
