import { configureStore } from '@reduxjs/toolkit'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CustomerActiveOrderPage } from '@/pages/customer/active-order-page'
import { CustomerProfileShell } from '@/components/customer/customer-profile-shell'
import { CustomerOrderFeedbackPage } from '@/pages/customer/order-feedback-page'
import { CustomerProfileAccountPage } from '@/pages/customer/profile-account-page'
import { CustomerProfileActiveOrdersPage } from '@/pages/customer/profile-active-orders-page'
import { CustomerProfileFeedbacksPage } from '@/pages/customer/profile-feedbacks-page'
import { CustomerProfileOrderHistoryPage } from '@/pages/customer/profile-order-history-page'
import { CustomerProfilePage } from '@/pages/customer/profile-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'
import { writeCustomerActiveWorkspace } from '@/lib/customer-active-workspace'

const customerApiMocks = vi.hoisted(() => ({
  useCancelCustomerOrderMutation: vi.fn(),
  useGetCustomerActiveOrderQuery: vi.fn(),
  useGetCustomerFeedbackHistoryQuery: vi.fn(),
  useGetCustomerOrderDetailQuery: vi.fn(),
  useGetCustomerOrdersQuery: vi.fn(),
  useGetCustomerProfileQuery: vi.fn(),
  useSubmitCustomerFeedbackMutation: vi.fn(),
  useUpdateCustomerProfileMutation: vi.fn(),
}))

vi.mock('@/services/api/customer-api', async () => {
  const actual = await vi.importActual<typeof import('@/services/api/customer-api')>(
    '@/services/api/customer-api',
  )

  return {
    ...actual,
    useCancelCustomerOrderMutation: customerApiMocks.useCancelCustomerOrderMutation,
    useGetCustomerActiveOrderQuery: customerApiMocks.useGetCustomerActiveOrderQuery,
    useGetCustomerFeedbackHistoryQuery: customerApiMocks.useGetCustomerFeedbackHistoryQuery,
    useGetCustomerOrderDetailQuery: customerApiMocks.useGetCustomerOrderDetailQuery,
    useGetCustomerOrdersQuery: customerApiMocks.useGetCustomerOrdersQuery,
    useGetCustomerProfileQuery: customerApiMocks.useGetCustomerProfileQuery,
    useSubmitCustomerFeedbackMutation: customerApiMocks.useSubmitCustomerFeedbackMutation,
    useUpdateCustomerProfileMutation: customerApiMocks.useUpdateCustomerProfileMutation,
  }
})

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

const baseOrderDetail = {
  id: 'order-001',
  restaurantId: 'restaurant-001',
  restaurantName: 'Spizzala',
  restaurantLogoUrl: null,
  serviceMode: 'WAITER' as const,
  tableId: 'table-001',
  tableNumber: 'Table 5',
  tableSessionId: 'session-001',
  participationMode: 'SHARED_ORDER' as const,
  status: 'SERVED' as const,
  totalPrice: 45.5,
  createdAt: '2026-05-07T10:00:00Z',
  acceptedAt: '2026-05-07T10:05:00Z',
  preparingAt: '2026-05-07T10:10:00Z',
  readyAt: '2026-05-07T10:20:00Z',
  servedAt: '2026-05-07T10:30:00Z',
  paidAt: null,
  feedbackSubmitted: false,
  items: [],
  participantSections: [],
  timeline: [],
}

describe('customer profile pages', () => {
  beforeEach(() => {
    window.localStorage.clear()
    customerApiMocks.useGetCustomerProfileQuery.mockReturnValue({
      data: {
        id: 'profile-001',
        userId: 'user-001',
        name: 'Customer Example',
        email: 'customer@example.com',
        username: 'customer_example',
        sex: null,
        birthDate: null,
        province: null,
        age: null,
        createdAt: '2026-05-07T10:00:00Z',
        updatedAt: '2026-05-07T10:00:00Z',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useGetCustomerActiveOrderQuery.mockReturnValue({
      data: { order: null },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useCancelCustomerOrderMutation.mockReturnValue([
      vi.fn(() => ({ unwrap: () => Promise.resolve(undefined) })),
      { isLoading: false },
    ])
    customerApiMocks.useGetCustomerOrdersQuery.mockReturnValue({
      data: {
        orders: [],
        pagination: {
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useGetCustomerFeedbackHistoryQuery.mockReturnValue({
      data: {
        feedback: [],
        pagination: {
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
  })

  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    vi.clearAllMocks()
  })

  it('presents profile as Customer Hub with Live Now first and Scan to Order navigation', () => {
    customerApiMocks.useGetCustomerActiveOrderQuery.mockReturnValue({
      data: {
        order: {
          id: 'order-live-001',
          status: 'PREPARING',
          serviceMode: 'WAITER',
          tableId: 'table-001',
          tableSessionId: 'session-001',
          participationMode: 'SHARED_ORDER',
          tableNumber: 'Table 5',
          restaurantId: 'restaurant-001',
          restaurantName: 'Spizzala',
          restaurantLogoUrl: null,
          totalPrice: 45.5,
          itemCount: 3,
          createdAt: '2026-05-07T10:00:00Z',
        },
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useGetCustomerOrdersQuery.mockReturnValue({
      data: {
        orders: [
          {
            id: 'order-live-001',
            restaurantId: 'restaurant-001',
            restaurantName: 'Spizzala',
            restaurantLogoUrl: null,
            tableNumber: 'Table 5',
            tableSessionId: 'session-001',
            participationMode: 'SHARED_ORDER',
            status: 'PREPARING',
            totalPrice: 45.5,
            itemCount: 3,
            createdAt: '2026-05-07T10:00:00Z',
            fulfilledAt: null,
            paidAt: null,
            feedbackSubmitted: false,
          },
        ],
        pagination: {
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile']}>
          <Routes>
            <Route element={<CustomerProfileShell />} path='/profile'>
              <Route element={<CustomerProfilePage />} index />
              <Route element={<CustomerProfileActiveOrdersPage />} path='active-orders' />
              <Route element={<CustomerProfileOrderHistoryPage />} path='orders' />
              <Route element={<CustomerProfileFeedbacksPage />} path='feedbacks' />
              <Route element={<CustomerProfileAccountPage />} path='account' />
            </Route>
            <Route element={<div>Scanner page</div>} path='/scanner' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getAllByText(/customer hub/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /live now 1/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /order history/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /feedbacks/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /account/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /scan to order/i })).toBeInTheDocument()
    expect(screen.getByText(/spizzala/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /track order/i })).toHaveAttribute(
      'href',
      '/order/order-live-001',
    )
  })

  it('shows Live Now empty state as the hub home with a scanner path', () => {
    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile']}>
          <Routes>
            <Route element={<CustomerProfileShell />} path='/profile'>
              <Route element={<CustomerProfilePage />} index />
              <Route element={<CustomerProfileActiveOrdersPage />} path='active-orders' />
            </Route>
            <Route element={<div>Scanner page</div>} path='/scanner' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByRole('heading', { name: /live now/i })).toBeInTheDocument()
    expect(screen.getByText(/no live orders right now/i)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /scan to order/i })[0]).toBeInTheDocument()
  })

  it('guards Hub Scan to Order with the active-session exit dialog', async () => {
    writeCustomerActiveWorkspace({
      participantRole: 'ORGANIZER',
      restaurantName: 'Spizzala',
      tableId: 'table-001',
      tableNumber: 'Table 5',
      tableSessionId: 'session-001',
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile']}>
          <Routes>
            <Route element={<CustomerProfileShell />} path='/profile'>
              <Route element={<CustomerProfilePage />} index />
              <Route element={<CustomerProfileActiveOrdersPage />} path='active-orders' />
            </Route>
            <Route element={<div>Scanner page</div>} path='/scanner' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.click(screen.getAllByRole('button', { name: /scan to order/i })[0])

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText(/end this dining session at table table 5/i)).toBeInTheDocument()
  })

  it('guards customer logout with the active-session exit dialog', async () => {
    writeCustomerActiveWorkspace({
      participantRole: 'PARTICIPANT',
      restaurantName: 'Spizzala',
      tableId: 'table-001',
      tableNumber: 'Table 5',
      tableSessionId: 'session-001',
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile']}>
          <Routes>
            <Route element={<CustomerProfileShell />} path='/profile'>
              <Route element={<CustomerProfilePage />} index />
              <Route element={<CustomerProfileActiveOrdersPage />} path='active-orders' />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /log out/i }))

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText(/leave this dining session at table table 5/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /leave and log out/i })).toBeInTheDocument()
  })

  it('frames active orders as Live Now with table-order context', () => {
    customerApiMocks.useGetCustomerOrdersQuery.mockReturnValue({
      data: {
        orders: [
          {
            id: 'order-live-001',
            restaurantId: 'restaurant-001',
            restaurantName: 'Spizzala',
            restaurantLogoUrl: null,
            tableNumber: 'Table 5',
            tableSessionId: 'session-001',
            participationMode: 'SHARED_ORDER',
            placedByDisplayName: 'You',
            organizerDisplayName: 'Mina',
            participantCount: 4,
            status: 'PREPARING',
            totalPrice: 45.5,
            itemCount: 3,
            createdAt: '2026-05-07T10:00:00Z',
            fulfilledAt: null,
            paidAt: null,
            feedbackSubmitted: false,
          },
        ],
        pagination: {
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile/active-orders']}>
          <Routes>
            <Route element={<CustomerProfileActiveOrdersPage />} path='/profile/active-orders' />
            <Route element={<div>Order tracking</div>} path='/order/:orderId' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByRole('heading', { name: /live now/i })).toBeInTheDocument()
    expect(screen.getByText(/shared table order/i)).toBeInTheDocument()
    expect(screen.getByText(/table 5/i)).toBeInTheDocument()
    expect(screen.getByText(/4 diners in this visit/i)).toBeInTheDocument()
    expect(screen.getByText(/organizer: mina/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /track order/i })).toHaveAttribute(
      'href',
      '/order/order-live-001',
    )
  })

  it('shows feedback CTA for served waiter-mode orders', () => {
    customerApiMocks.useGetCustomerOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        id: 'order-served-001',
        status: 'SERVED',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/order/order-served-001']}>
          <Routes>
            <Route element={<CustomerActiveOrderPage />} path='/order/:orderId' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByRole('link', { name: /rate your experience/i })).toBeInTheDocument()
  })

  it('hides feedback CTA for paid waiter-mode orders', () => {
    customerApiMocks.useGetCustomerOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        id: 'order-paid-001',
        status: 'PAID',
        paidAt: '2026-05-07T10:45:00Z',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/order/order-paid-001']}>
          <Routes>
            <Route element={<CustomerActiveOrderPage />} path='/order/:orderId' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.queryByRole('link', { name: /rate your experience/i })).not.toBeInTheDocument()
  })

  it('blocks the feedback form when the order is not feedback-eligible', () => {
    customerApiMocks.useGetCustomerOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        id: 'order-paid-001',
        status: 'PAID',
        paidAt: '2026-05-07T10:45:00Z',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useSubmitCustomerFeedbackMutation.mockReturnValue([
      vi.fn(),
      { isLoading: false, isError: false, error: undefined },
    ])

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/order/order-paid-001/feedback']}>
          <Routes>
            <Route element={<CustomerOrderFeedbackPage />} path='/order/:orderId/feedback' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByText(/not currently eligible for feedback/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /submit feedback/i })).not.toBeInTheDocument()
  })

  it('keeps the profile page stable when update fails', async () => {
    const updateProfile = vi.fn().mockReturnValue({
      unwrap: vi.fn().mockRejectedValue(new Error('Update failed')),
    })

    customerApiMocks.useGetCustomerProfileQuery.mockReturnValue({
      data: {
        id: 'profile-001',
        userId: 'user-001',
        name: 'Customer Example',
        email: 'customer@example.com',
        username: 'customer_example',
        sex: 'MALE',
        birthDate: '1995-05-07',
        province: 'West Java',
        age: 31,
        createdAt: '2026-05-07T10:00:00Z',
        updatedAt: '2026-05-07T10:00:00Z',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useUpdateCustomerProfileMutation.mockReturnValue([
      updateProfile,
      {
        isLoading: false,
        isError: true,
        error: { message: 'Profile changes could not be saved.' },
      },
    ])

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile/account']}>
          <Routes>
            <Route element={<CustomerProfileAccountPage />} path='/profile/account' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Updated Customer Example' },
    })
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(updateProfile).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText(/profile changes could not be saved/i)).toBeInTheDocument()
    expect(screen.queryByText(/profile updated/i)).not.toBeInTheDocument()
  })

  it('reveals optional account details without collapsing the account form', () => {
    customerApiMocks.useGetCustomerProfileQuery.mockReturnValue({
      data: {
        id: 'profile-001',
        userId: 'user-001',
        name: 'Customer Example',
        email: 'customer@example.com',
        username: 'customer_example',
        sex: 'MALE',
        birthDate: '1995-05-07',
        province: 'West Java',
        age: 31,
        createdAt: '2026-05-07T10:00:00Z',
        updatedAt: '2026-05-07T10:00:00Z',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useUpdateCustomerProfileMutation.mockReturnValue([
      vi.fn(),
      { isLoading: false, isError: false, error: undefined },
    ])

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile/account']}>
          <Routes>
            <Route element={<CustomerProfileAccountPage />} path='/profile/account' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /personal details \(optional\)/i }))

    expect(screen.getByLabelText(/sex/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/birth date/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/province/i)).toBeInTheDocument()
  })

  it('keeps optional account details expanded when saved profile data already exists', () => {
    customerApiMocks.useGetCustomerProfileQuery.mockReturnValue({
      data: {
        id: 'profile-001',
        userId: 'user-001',
        name: 'Customer Example',
        email: 'customer@example.com',
        username: 'customer_example',
        sex: null,
        birthDate: null,
        province: 'West Java',
        age: null,
        createdAt: '2026-05-07T10:00:00Z',
        updatedAt: '2026-05-07T10:00:00Z',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useUpdateCustomerProfileMutation.mockReturnValue([
      vi.fn(),
      { isLoading: false, isError: false, error: undefined },
    ])

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile/account']}>
          <Routes>
            <Route element={<CustomerProfileAccountPage />} path='/profile/account' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByLabelText(/province/i)).toHaveValue('West Java')
    fireEvent.click(screen.getByRole('button', { name: /personal details \(optional\)/i }))
    expect(screen.getByLabelText(/province/i)).toHaveValue('West Java')
  })

  it('shows cancel action only while the customer order is pending', () => {
    customerApiMocks.useGetCustomerOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        id: 'order-pending-001',
        status: 'PENDING',
        acceptedAt: null,
        preparingAt: null,
        readyAt: null,
        servedAt: null,
        timeline: [{ status: 'PENDING', timestamp: '2026-05-07T10:00:00Z' }],
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/order/order-pending-001']}>
          <Routes>
            <Route element={<CustomerActiveOrderPage />} path='/order/:orderId' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByRole('button', { name: /cancel order/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to table/i })).toHaveAttribute(
      'href',
      '/table/table-001/menu',
    )
  })

  it('submits customer cancellation from the active order page', async () => {
    const cancelOrder = vi.fn().mockReturnValue({
      unwrap: () => Promise.resolve(undefined),
    })

    customerApiMocks.useCancelCustomerOrderMutation.mockReturnValue([
      cancelOrder,
      { isLoading: false },
    ])
    customerApiMocks.useGetCustomerOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        id: 'order-pending-001',
        status: 'PENDING',
        acceptedAt: null,
        preparingAt: null,
        readyAt: null,
        servedAt: null,
        timeline: [{ status: 'PENDING', timestamp: '2026-05-07T10:00:00Z' }],
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/order/order-pending-001']}>
          <Routes>
            <Route element={<CustomerActiveOrderPage />} path='/order/:orderId' />
            <Route element={<div>Table page</div>} path='/table/:tableId/menu' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /cancel order/i }))
    fireEvent.click(await screen.findByRole('button', { name: /^cancel order$/i }))

    await waitFor(() => {
      expect(cancelOrder).toHaveBeenCalledWith('order-pending-001')
    })
  })

  it('filters and searches order history while keeping leave-feedback actions visible', () => {
    customerApiMocks.useGetCustomerOrdersQuery.mockReturnValue({
      data: {
        orders: [
          {
            id: 'order-paid-001',
            restaurantId: 'restaurant-001',
            restaurantName: 'Spizzala',
            restaurantLogoUrl: null,
            tableNumber: 'Table 5',
            tableSessionId: 'session-001',
            participationMode: 'SHARED_ORDER',
            status: 'PAID',
            totalPrice: 45.5,
            itemCount: 3,
            createdAt: '2026-05-07T10:00:00Z',
            fulfilledAt: '2026-05-07T10:30:00Z',
            paidAt: '2026-05-07T10:45:00Z',
            feedbackSubmitted: false,
          },
          {
            id: 'order-cancelled-001',
            restaurantId: 'restaurant-002',
            restaurantName: 'Burger Town',
            restaurantLogoUrl: null,
            tableNumber: 'Table 2',
            tableSessionId: 'session-002',
            participationMode: 'SHARED_ORDER',
            status: 'CANCELLED',
            totalPrice: 18,
            itemCount: 1,
            createdAt: '2026-05-06T10:00:00Z',
            fulfilledAt: null,
            paidAt: null,
            feedbackSubmitted: false,
          },
        ],
        pagination: {
          total: 2,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile/orders']}>
          <Routes>
            <Route element={<CustomerProfileOrderHistoryPage />} path='/profile/orders' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /cancelled \(1\)/i }))
    expect(screen.getByText(/burger town/i)).toBeInTheDocument()
    expect(screen.queryByText(/spizzala/i)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /all \(2\)/i }))
    fireEvent.change(screen.getByPlaceholderText(/search orders/i), {
      target: { value: 'spizzala' },
    })

    expect(screen.getByText(/spizzala/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /leave feedback/i })).toBeInTheDocument()
  })

  it('shows feedback history empty state with order history link', () => {
    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/profile/feedbacks']}>
          <Routes>
            <Route element={<CustomerProfileFeedbacksPage />} path='/profile/feedbacks' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByText(/no reviews yet/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /view order history/i })).toBeInTheDocument()
  })

  it('submits feedback with selected tags and shows success state', async () => {
    const submitFeedback = vi.fn().mockReturnValue({
      unwrap: () => Promise.resolve(undefined),
    })

    customerApiMocks.useGetCustomerOrderDetailQuery.mockReturnValue({
      data: {
        ...baseOrderDetail,
        id: 'order-served-001',
        status: 'SERVED',
      },
      isLoading: false,
      isError: false,
      error: undefined,
    })
    customerApiMocks.useSubmitCustomerFeedbackMutation.mockReturnValue([
      submitFeedback,
      { isLoading: false, isError: false, error: undefined },
    ])

    render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={['/order/order-served-001/feedback']}>
          <Routes>
            <Route element={<CustomerOrderFeedbackPage />} path='/order/:orderId/feedback' />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /rate 4 stars/i }))
    fireEvent.click(screen.getByRole('button', { name: /fast service/i }))
    fireEvent.change(screen.getByPlaceholderText(/what made it great/i), {
      target: { value: 'Everything arrived hot.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /submit detailed review/i }))

    await waitFor(() => {
      expect(submitFeedback).toHaveBeenCalledWith({
        orderId: 'order-served-001',
        rating: 4,
        comment: 'Everything arrived hot.\n\nFast service',
      })
    })

    expect(await screen.findByText(/thank you/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /view my feedbacks/i })).toBeInTheDocument()
  })
})
