import { configureStore } from '@reduxjs/toolkit'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CustomerSharedCartParticipantSection } from '@/contracts/rest/customer-session.contract'
import { TablePage } from '@/pages/customer/table-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer, setAuthenticatedSession } from '@/store/auth-slice'
import { readCustomerActiveWorkspace } from '@/lib/customer-active-workspace'

const tableApiMocks = vi.hoisted(() => ({
  useAddSharedCartLineMutation: vi.fn(),
  useCreateTableSessionMutation: vi.fn(),
  useDeleteSharedCartLineMutation: vi.fn(),
  useGetMenuQuery: vi.fn(),
  useGetMenuItemQuery: vi.fn(),
  useGetTableContextQuery: vi.fn(),
  useGetTableSessionQuery: vi.fn(),
  useJoinTableSessionMutation: vi.fn(),
  useLeaveTableSessionMutation: vi.fn(),
  useSearchMenuQuery: vi.fn(),
  useUpdateSharedCartLineMutation: vi.fn(),
  useUpdateTableSessionReadinessMutation: vi.fn(),
}))

const customerApiMocks = vi.hoisted(() => ({
  useCreateCustomerOrderMutation: vi.fn(),
  useGetCustomerActiveOrderQuery: vi.fn(),
  useValidateCustomerPromoMutation: vi.fn(),
}))

vi.mock('@/services/api/table-api', async () => {
  const actual = await vi.importActual<typeof import('@/services/api/table-api')>(
    '@/services/api/table-api',
  )

  return {
    ...actual,
    useAddSharedCartLineMutation: tableApiMocks.useAddSharedCartLineMutation,
    useCreateTableSessionMutation: tableApiMocks.useCreateTableSessionMutation,
    useDeleteSharedCartLineMutation: tableApiMocks.useDeleteSharedCartLineMutation,
    useGetMenuItemQuery: tableApiMocks.useGetMenuItemQuery,
    useGetMenuQuery: tableApiMocks.useGetMenuQuery,
    useGetTableContextQuery: tableApiMocks.useGetTableContextQuery,
    useGetTableSessionQuery: tableApiMocks.useGetTableSessionQuery,
    useJoinTableSessionMutation: tableApiMocks.useJoinTableSessionMutation,
    useLeaveTableSessionMutation: tableApiMocks.useLeaveTableSessionMutation,
    useSearchMenuQuery: tableApiMocks.useSearchMenuQuery,
    useUpdateSharedCartLineMutation: tableApiMocks.useUpdateSharedCartLineMutation,
    useUpdateTableSessionReadinessMutation: tableApiMocks.useUpdateTableSessionReadinessMutation,
  }
})

vi.mock('@/services/api/customer-api', async () => {
  const actual = await vi.importActual<typeof import('@/services/api/customer-api')>(
    '@/services/api/customer-api',
  )

  return {
    ...actual,
    useCreateCustomerOrderMutation: customerApiMocks.useCreateCustomerOrderMutation,
    useGetCustomerActiveOrderQuery: customerApiMocks.useGetCustomerActiveOrderQuery,
    useValidateCustomerPromoMutation: customerApiMocks.useValidateCustomerPromoMutation,
  }
})

vi.stubGlobal(
  'matchMedia',
  vi.fn().mockReturnValue({
    matches: false,
    media: '',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
)

function createStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })

  store.dispatch(
    setAuthenticatedSession({
      tokenSet: {
        accessToken: 'customer-access-token',
        refreshToken: 'customer-refresh-token',
        idToken: 'customer-id-token',
        accessTokenExpiresAt: '2099-01-01T00:00:00Z',
      },
      binding: {
        issuer: 'https://zitadel.cauppo.test',
        subject: 'customer-user-1',
        sid: 'sid-customer-1',
        clientId: 'customer-client-1',
      },
      user: {
        id: 'customer-user-1',
        name: 'Customer Test',
        email: 'customer@cauppo.test',
        username: 'customer_test',
      },
    }),
  )

  return store
}

function createMutationMock<TResult>(result: TResult) {
  return vi.fn(() => ({
    unwrap: () => Promise.resolve(result),
  }))
}

let sharedCartSections: CustomerSharedCartParticipantSection[] = []

function getSharedCartTableTotal() {
  return sharedCartSections.reduce((sum, section) => sum + section.subtotal, 0)
}

function createSessionDetail(tableSessionId = 'session-001', participantCount = 2) {
  return {
    placedOrder: null,
    sharedCart: {
      participants: sharedCartSections,
      tableTotal: getSharedCartTableTotal(),
    },
    tableSession: {
      id: tableSessionId,
      myParticipationMode: 'SHARED_ORDER',
      participantCount,
      status: 'ACTIVE',
      tableId: 'table-001',
      tableNumber: 'Table 5',
    },
  } as const
}

function CurrentPathProbe() {
  const location = useLocation()

  return <output aria-label='Current path'>{location.pathname}</output>
}

function renderTablePage(initialEntry = '/table/table-001/menu') {
  return render(
    <Provider store={createStore()}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route element={<CurrentPathProbe />} path='/scanner' />
          <Route element={<Navigate replace to='menu' />} path='/table/:tableId' />
          <Route
            element={
              <>
                <TablePage view='menu' />
                <CurrentPathProbe />
              </>
            }
            path='/table/:tableId/menu'
          />
          <Route
            element={
              <>
                <TablePage view='cart' />
                <CurrentPathProbe />
              </>
            }
            path='/table/:tableId/cart'
          />
          <Route element={<CurrentPathProbe />} path='*' />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('customer table page ordering', () => {
  beforeEach(() => {
    window.localStorage.clear()
    sharedCartSections = []

    tableApiMocks.useGetTableContextQuery.mockReturnValue({
      data: {
        activeSession: {
          id: 'session-001',
          status: 'ACTIVE',
          participantCount: 2,
          organizerName: 'Customer Test',
          joinOptions: ['SHARED_ORDER', 'BROWSE_ONLY'],
        },
        menuId: 'menu-001',
        restaurant: {
          id: 'restaurant-001',
          name: 'Spizzala',
          logoImageUrl: null,
          address: '123 Main St',
          phone: '555-0101',
          serviceMode: 'WAITER',
        },
        table: {
          id: 'table-001',
          number: 'Table 5',
          restaurantId: 'restaurant-001',
        },
      },
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    tableApiMocks.useGetTableSessionQuery.mockImplementation(() => ({
      data: createSessionDetail(),
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    }))

    tableApiMocks.useGetMenuQuery.mockReturnValue({
      data: {
        id: 'menu-001',
        name: 'Main Menu',
        restaurantId: 'restaurant-001',
        restaurantName: 'Spizzala',
        updatedAt: '2026-05-07T10:00:00Z',
        categories: [
          {
            id: 'category-001',
            items: [
              {
                description: 'Fresh basil and mozzarella',
                extras: [{ id: 'extra-001', name: 'Extra Cheese', price: 2 }],
                hasPromotion: true,
                id: 'item-001',
                imageUrl: null,
                isAvailable: true,
                name: 'Margherita Pizza',
                price: 12,
                promotionalPrice: 10,
              },
            ],
            name: 'Pizza',
            sortOrder: 1,
          },
        ],
      },
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    tableApiMocks.useSearchMenuQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isError: false,
      isFetching: false,
    })

    tableApiMocks.useGetMenuItemQuery.mockReturnValue({
      data: {
        categoryId: 'category-001',
        categoryName: 'Pizza',
        description: 'Fresh basil and mozzarella',
        extras: [{ id: 'extra-001', name: 'Extra Cheese', price: 2 }],
        hasPromotion: true,
        id: 'item-001',
        imageUrl: null,
        isAvailable: true,
        name: 'Margherita Pizza',
        price: 12,
        promotionalPrice: 10,
      },
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
    })

    tableApiMocks.useCreateTableSessionMutation.mockReturnValue([
      createMutationMock({
        participant: {
          id: 'participant-001',
          participationMode: 'SHARED_ORDER',
          role: 'ORGANIZER',
        },
        tableSession: {
          id: 'session-001',
          participantCount: 2,
          status: 'ACTIVE',
          tableId: 'table-001',
        },
      }),
      { error: undefined, isError: false, isLoading: false },
    ])
    tableApiMocks.useJoinTableSessionMutation.mockReturnValue([
      createMutationMock({
        participant: {
          id: 'participant-001',
          participationMode: 'SHARED_ORDER',
          role: 'ORGANIZER',
        },
        tableSession: { id: 'session-001', participantCount: 2, status: 'ACTIVE' },
      }),
      { error: undefined, isError: false, isLoading: false },
    ])
    tableApiMocks.useLeaveTableSessionMutation.mockReturnValue([
      createMutationMock({
        effect: 'SESSION_ENDED_FOR_ALL',
        participant: {
          leftAt: '2026-05-07T12:30:00Z',
          role: 'ORGANIZER',
        },
        status: 'COMPLETED',
        tableSessionId: 'session-001',
      }),
      { error: undefined, isError: false, isLoading: false },
    ])
    tableApiMocks.useAddSharedCartLineMutation.mockReturnValue([
      vi.fn(({ notes, quantity, selectedExtras }) => ({
        unwrap: () => {
          sharedCartSections = [
            {
              customerId: 'customer-user-1',
              displayName: 'Customer Test',
              lines: [
                {
                  canEdit: true,
                  canRemove: true,
                  id: 'cart-line-001',
                  lineTotal: 28,
                  menuItemId: 'item-001',
                  menuItemName: 'Margherita Pizza',
                  notes,
                  ownerParticipantId: 'participant-001',
                  quantity,
                  selectedExtras,
                },
              ],
              participantId: 'participant-001',
              ready: false,
              role: 'ORGANIZER',
              subtotal: 28,
            },
          ]

          return Promise.resolve({
            participants: sharedCartSections,
            tableSessionId: 'session-001',
            tableTotal: getSharedCartTableTotal(),
          })
        },
      })),
      { error: undefined, isError: false, isLoading: false },
    ])
    tableApiMocks.useUpdateSharedCartLineMutation.mockReturnValue([
      createMutationMock({
        participants: sharedCartSections,
        tableSessionId: 'session-001',
        tableTotal: getSharedCartTableTotal(),
      }),
      { error: undefined, isError: false, isLoading: false },
    ])
    tableApiMocks.useDeleteSharedCartLineMutation.mockReturnValue([
      createMutationMock({
        participants: [],
        tableSessionId: 'session-001',
        tableTotal: 0,
      }),
      { error: undefined, isError: false, isLoading: false },
    ])
    tableApiMocks.useUpdateTableSessionReadinessMutation.mockReturnValue([
      vi.fn(() => ({
        unwrap: () =>
          Promise.resolve({
            participantId: 'participant-001',
            placedOrder: {
              confirmationPath: '/checkout/confirmation?orderId=order-001',
              id: 'order-001',
              participantSections: sharedCartSections,
              status: 'PENDING',
              totalPrice: 28,
            },
            ready: true,
            tableSessionId: 'session-001',
          }),
      })),
      { error: undefined, isError: false, isLoading: false },
    ])

    customerApiMocks.useGetCustomerActiveOrderQuery.mockReturnValue({
      data: { order: null },
    })
    customerApiMocks.useValidateCustomerPromoMutation.mockReturnValue([
      createMutationMock({
        applicable: true,
        applicableItemIds: ['item-001'],
        applicableItems: [{ discountAmount: 2, menuItemId: 'item-001', quantity: 2 }],
        estimatedDiscount: 4,
        promotion: {
          applicationType: 'CODE_REQUIRED',
          code: 'SAVE4',
          description: 'Save on pizza',
          discountType: 'FIXED_AMOUNT',
          discountValue: 4,
          id: 'promo-001',
          name: 'Save 4',
          scope: 'ORDER',
        },
        reason: '',
      }),
      { isLoading: false },
    ])
    customerApiMocks.useCreateCustomerOrderMutation.mockReturnValue([
      createMutationMock({
        appliedPromotionId: 'promo-001',
        confirmedAt: null,
        createdAt: '2026-05-07T12:00:00Z',
        discountAmount: 4,
        id: 'order-001',
        items: [],
        participationMode: 'SHARED_ORDER',
        restaurantId: 'restaurant-001',
        serviceMode: 'WAITER',
        status: 'PENDING',
        subtotal: 24,
        tableId: 'table-001',
        tableNumber: 'Table 5',
        tableSessionId: 'session-001',
        totalPrice: 24,
      }),
      { isLoading: false },
    ])
  })

  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    vi.clearAllMocks()
  })

  it('adds menu items to cart, validates promo, and submits an order from the table flow', async () => {
    renderTablePage()

    fireEvent.click(screen.getByRole('button', { name: /view margherita pizza/i }))

    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.change(screen.getByLabelText(/notes/i), {
      target: { value: 'Extra crispy please' },
    })
    fireEvent.click(screen.getByRole('button', { name: /increase margherita pizza|increase/i }))
    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }))

    expect(await screen.findByText(/shared cart/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/current path/i)).toHaveTextContent('/table/table-001/cart')
    expect(screen.getByText(/2 items across the table/i)).toBeInTheDocument()
    expect(screen.getByText('Customer Test')).toBeInTheDocument()
    expect(screen.getByText(/subtotal 28\.00 DT/i)).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText(/enter promo code/i), {
      target: { value: 'SAVE4' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^apply$/i }))

    expect(await screen.findByText(/promo applied/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /ready to order/i }))

    await waitFor(() => {
      expect(screen.getByText(/you're all set/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('link', { name: /track order/i })).toHaveAttribute(
      'href',
      '/order/order-001',
    )
    expect(screen.getByRole('button', { name: /scan again to order more/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /back to menu/i })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: /customer navigation/i }),
    ).not.toBeInTheDocument()
    expect(readCustomerActiveWorkspace()).toBeNull()
  })

  it('uses the active session id on refresh for an already-joined customer', async () => {
    renderTablePage()

    expect(tableApiMocks.useGetTableSessionQuery).toHaveBeenCalledWith(
      { tableSessionId: 'session-001' },
      { skip: false },
    )

    expect(screen.getByRole('button', { name: /view margherita pizza/i })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Join Existing Session', exact: true }),
    ).not.toBeInTheDocument()
    expect(screen.getByText(/shared table order: add your items/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /view session/i })).not.toBeInTheDocument()
  })

  it('shows a friendly empty state when the table has no menu configured', async () => {
    tableApiMocks.useGetTableContextQuery.mockReturnValue({
      data: {
        activeSession: {
          id: 'session-001',
          status: 'ACTIVE',
          participantCount: 2,
          organizerName: 'Customer Test',
          joinOptions: ['SHARED_ORDER', 'BROWSE_ONLY'],
        },
        menuId: 'null',
        restaurant: {
          id: 'restaurant-001',
          name: 'Spizzala',
          logoImageUrl: null,
          address: '123 Main St',
          phone: '555-0101',
          serviceMode: 'WAITER',
        },
        table: {
          id: 'table-001',
          number: 'Table 5',
          restaurantId: 'restaurant-001',
        },
      },
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderTablePage()

    expect(tableApiMocks.useGetMenuQuery).toHaveBeenCalledWith({ menuId: 'null' }, { skip: true })
    expect(await screen.findByText('This table does not have a menu yet')).toBeInTheDocument()
    expect(
      screen.getByText(/ask the restaurant team to assign a menu before ordering can begin/i),
    ).toBeInTheDocument()
  })

  it('redirects the legacy table route to the menu route', async () => {
    renderTablePage('/table/table-001')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /view margherita pizza/i })).toBeInTheDocument()
    })
  })

  it('preserves the cart view route across direct refresh entry and guards scan-again navigation', async () => {
    renderTablePage('/table/table-001/cart')

    expect(await screen.findByText(/your cart is empty/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /hub/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^cart$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /scan again/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^session$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^menu$/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /scan again/i }))
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText(/leave and end this shared session/i)).toBeInTheDocument()
    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument()
  })

  it('auto-starts a shared session for the first diner and lands directly in menu', async () => {
    const createSession = createMutationMock({
      participant: {
        id: 'participant-organizer-001',
        participationMode: 'SHARED_ORDER',
        role: 'ORGANIZER',
      },
      tableSession: {
        id: 'session-new-001',
        participantCount: 1,
        status: 'ACTIVE',
        tableId: 'table-001',
      },
    })

    tableApiMocks.useGetTableContextQuery.mockReturnValue({
      data: {
        activeSession: null,
        menuId: 'menu-001',
        restaurant: {
          id: 'restaurant-001',
          name: 'Spizzala',
          logoImageUrl: null,
          address: '123 Main St',
          phone: '555-0101',
          serviceMode: 'WAITER',
        },
        table: {
          id: 'table-001',
          number: 'Table 5',
          restaurantId: 'restaurant-001',
        },
      },
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })
    tableApiMocks.useGetTableSessionQuery.mockImplementation(({ tableSessionId }) => ({
      data: tableSessionId ? createSessionDetail(tableSessionId, 1) : undefined,
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    }))
    tableApiMocks.useCreateTableSessionMutation.mockReturnValue([
      createSession,
      { error: undefined, isError: false, isLoading: false },
    ])

    renderTablePage('/table/table-001/menu')

    await waitFor(() => {
      expect(createSession).toHaveBeenCalledWith({
        participationMode: 'SHARED_ORDER',
        tableId: 'table-001',
      })
    })

    expect(
      await screen.findByRole('button', { name: /view margherita pizza/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /start shared session/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/choose once how you want to participate/i)).not.toBeInTheDocument()
  })

  it('shows a one-time later-diner participation prompt and joins shared mode before menu', async () => {
    tableApiMocks.useGetTableSessionQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })
    const joinSession = createMutationMock({
      participant: {
        id: 'participant-shared-001',
        participationMode: 'SHARED_ORDER',
        role: 'PARTICIPANT',
      },
      tableSession: { id: 'session-001', participantCount: 3, status: 'ACTIVE' },
    })
    tableApiMocks.useJoinTableSessionMutation.mockReturnValue([
      joinSession,
      { error: undefined, isError: false, isLoading: false },
    ])

    renderTablePage('/table/table-001/menu')

    expect(await screen.findByText(/choose once how you want to participate/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /join existing session/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /join shared order/i }))

    await waitFor(() => {
      expect(joinSession).toHaveBeenCalledWith({
        participationMode: 'SHARED_ORDER',
        tableId: 'table-001',
        tableSessionId: 'session-001',
      })
    })
  })

  it('lets browse-only participants reach menu without order submission ability', async () => {
    tableApiMocks.useGetTableSessionQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })
    const joinBrowseOnly = createMutationMock({
      participant: {
        id: 'participant-browse-001',
        participationMode: 'BROWSE_ONLY',
        role: 'PARTICIPANT',
      },
      tableSession: { id: 'session-001', participantCount: 3, status: 'ACTIVE' },
    })
    tableApiMocks.useJoinTableSessionMutation.mockReturnValue([
      joinBrowseOnly,
      { error: undefined, isError: false, isLoading: false },
    ])

    renderTablePage('/table/table-001/menu')

    fireEvent.click(await screen.findByRole('button', { name: /browse only/i }))

    await waitFor(() => {
      expect(joinBrowseOnly).toHaveBeenCalledWith({
        participationMode: 'BROWSE_ONLY',
        tableId: 'table-001',
        tableSessionId: 'session-001',
      })
    })

    expect(await screen.findByText(/browse only: you can read the menu/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /view margherita pizza/i }))

    expect(await screen.findByRole('button', { name: /add to cart/i })).toBeDisabled()
    expect(screen.getByText(/browse-only participation stays read-only/i)).toBeInTheDocument()
  })

  it('applies the Scan Again leave action before navigating to scanner', async () => {
    const leaveSession = createMutationMock({
      effect: 'SESSION_ENDED_FOR_ALL',
      participant: {
        leftAt: '2026-05-07T12:30:00Z',
        role: 'ORGANIZER',
      },
      status: 'COMPLETED',
      tableSessionId: 'session-001',
    })
    tableApiMocks.useLeaveTableSessionMutation.mockReturnValue([
      leaveSession,
      { error: undefined, isError: false, isLoading: false },
    ])

    renderTablePage('/table/table-001/cart')

    fireEvent.click(await screen.findByRole('button', { name: /scan again/i }))
    fireEvent.click(await screen.findByRole('button', { name: /^scan again$/i }))

    await waitFor(() => {
      expect(leaveSession).toHaveBeenCalledWith({
        tableId: 'table-001',
        tableSessionId: 'session-001',
      })
    })
  })

  it('confirmation Scan Again to Order More is guarded before scanner navigation', async () => {
    renderTablePage()

    fireEvent.click(screen.getByRole('button', { name: /view margherita pizza/i }))
    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }))
    fireEvent.click(await screen.findByRole('button', { name: /ready to order/i }))

    expect(await screen.findByText(/you're all set/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /scan again to order more/i }))

    await waitFor(() => {
      expect(screen.getByLabelText(/current path/i)).toHaveTextContent('/scanner')
    })
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
