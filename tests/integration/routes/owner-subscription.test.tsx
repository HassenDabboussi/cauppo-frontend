import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  OwnerRestaurantSubscriptionResponse,
  OwnerSubscriptionPortfolioResponse,
} from '@/contracts/rest/owner.contract'
import { OwnerSubscriptionPage } from '@/pages/owner/owner-subscription-page'
import { baseApi } from '@/services/api/base-api'

const ownerApiMocks = vi.hoisted(() => ({
  useGetOwnerRestaurantSubscriptionQuery: vi.fn(),
  useGetOwnerSubscriptionPortfolioQuery: vi.fn(),
}))

vi.mock('@/services/api/owner-api', async () => {
  const actual = await vi.importActual('@/services/api/owner-api')

  return {
    ...actual,
    useGetOwnerRestaurantSubscriptionQuery: ownerApiMocks.useGetOwnerRestaurantSubscriptionQuery,
    useGetOwnerSubscriptionPortfolioQuery: ownerApiMocks.useGetOwnerSubscriptionPortfolioQuery,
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

vi.stubGlobal(
  'ResizeObserver',
  class ResizeObserverMock {
    observe() {}

    unobserve() {}

    disconnect() {}
  },
)

type MockQueryResult<T> = {
  data?: T
  error?: unknown
  isError: boolean
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

const portfolioFixture: OwnerSubscriptionPortfolioResponse = {
  organizationId: 'org-1',
  organizationName: 'Food Group Inc.',
  restaurants: [
    {
      restaurantId: 'rest-active',
      restaurantName: 'Spizzala',
      subscription: {
        id: 'sub-active',
        planId: 'plan-professional-monthly',
        planName: 'Professional',
        status: 'ACTIVE',
        currentPeriodStart: '2026-02-01T00:00:00Z',
        currentPeriodEnd: '2026-03-01T00:00:00Z',
        nextPaymentDate: '2026-03-01T00:00:00Z',
      },
      latestPayment: {
        id: 'pay-active',
        amount: 99,
        currency: 'TND',
        status: 'SUCCEEDED',
        paidAt: '2026-02-01T08:00:00Z',
      },
    },
    {
      restaurantId: 'rest-past-due',
      restaurantName: 'Café Luna',
      subscription: {
        id: 'sub-past-due',
        planId: 'plan-professional-monthly',
        planName: 'Professional',
        status: 'PAST_DUE',
        currentPeriodStart: '2026-01-01T00:00:00Z',
        currentPeriodEnd: '2026-02-01T00:00:00Z',
        nextPaymentDate: '2026-02-01T00:00:00Z',
      },
      latestPayment: {
        id: 'pay-past-due',
        amount: 99,
        currency: 'TND',
        status: 'FAILED',
        paidAt: '2026-02-01T08:00:00Z',
      },
    },
    {
      restaurantId: 'rest-trialing',
      restaurantName: 'Grill House',
      subscription: {
        id: 'sub-trialing',
        planId: 'plan-standard-monthly',
        planName: 'Standard',
        status: 'TRIALING',
        currentPeriodStart: '2026-02-10T00:00:00Z',
        currentPeriodEnd: '2026-03-12T00:00:00Z',
        nextPaymentDate: '2026-03-12T00:00:00Z',
      },
      latestPayment: null,
    },
    {
      restaurantId: 'rest-cancelled',
      restaurantName: 'Old Burger Joint',
      subscription: {
        id: 'sub-cancelled',
        planId: 'plan-basic-monthly',
        planName: 'Basic',
        status: 'CANCELLED',
        currentPeriodStart: '2025-12-01T00:00:00Z',
        currentPeriodEnd: '2026-01-01T00:00:00Z',
        nextPaymentDate: null,
      },
      latestPayment: {
        id: 'pay-cancelled',
        amount: 49,
        currency: 'TND',
        status: 'SUCCEEDED',
        paidAt: '2026-01-01T08:00:00Z',
      },
    },
  ],
}

const detailFixtures: Record<string, OwnerRestaurantSubscriptionResponse> = {
  'rest-active': {
    restaurant: {
      id: 'rest-active',
      name: 'Spizzala',
    },
    subscription: {
      id: 'sub-active',
      restaurantId: 'rest-active',
      plan: {
        id: 'plan-professional-monthly',
        name: 'Professional',
        price: 99,
        currency: 'TND',
        billingCycle: 'MONTHLY',
      },
      status: 'ACTIVE',
      currentPeriodStart: '2026-02-01T00:00:00Z',
      currentPeriodEnd: '2026-03-01T00:00:00Z',
      nextPaymentDate: '2026-03-01T00:00:00Z',
    },
    paymentHistory: [
      {
        id: 'pay-active',
        restaurantId: 'rest-active',
        amount: 99,
        currency: 'TND',
        status: 'SUCCEEDED',
        paymentMethodType: 'CARD',
        paymentMethodLast4: '4242',
        paidAt: '2026-02-01T08:00:00Z',
        invoiceUrl: 'https://konnect.test/invoices/pay-active',
      },
    ],
  },
  'rest-past-due': {
    restaurant: {
      id: 'rest-past-due',
      name: 'Café Luna',
    },
    subscription: {
      id: 'sub-past-due',
      restaurantId: 'rest-past-due',
      plan: {
        id: 'plan-professional-monthly',
        name: 'Professional',
        price: 99,
        currency: 'TND',
        billingCycle: 'MONTHLY',
      },
      status: 'PAST_DUE',
      currentPeriodStart: '2026-01-01T00:00:00Z',
      currentPeriodEnd: '2026-02-01T00:00:00Z',
      nextPaymentDate: '2026-02-01T00:00:00Z',
    },
    paymentHistory: [
      {
        id: 'pay-past-due',
        restaurantId: 'rest-past-due',
        amount: 99,
        currency: 'TND',
        status: 'FAILED',
        paymentMethodType: 'CARD',
        paymentMethodLast4: '4242',
        paidAt: '2026-02-01T08:00:00Z',
        invoiceUrl: 'https://konnect.test/invoices/pay-past-due',
      },
      {
        id: 'pay-older',
        restaurantId: 'rest-past-due',
        amount: 99,
        currency: 'TND',
        status: 'SUCCEEDED',
        paymentMethodType: 'CARD',
        paymentMethodLast4: '4242',
        paidAt: '2026-01-01T08:00:00Z',
        invoiceUrl: 'https://konnect.test/invoices/pay-older',
      },
    ],
  },
  'rest-trialing': {
    restaurant: {
      id: 'rest-trialing',
      name: 'Grill House',
    },
    subscription: {
      id: 'sub-trialing',
      restaurantId: 'rest-trialing',
      plan: {
        id: 'plan-standard-monthly',
        name: 'Standard',
        price: 59,
        currency: 'TND',
        billingCycle: 'MONTHLY',
      },
      status: 'TRIALING',
      currentPeriodStart: '2026-02-10T00:00:00Z',
      currentPeriodEnd: '2026-03-12T00:00:00Z',
      nextPaymentDate: '2026-03-12T00:00:00Z',
    },
    paymentHistory: [],
  },
  'rest-cancelled': {
    restaurant: {
      id: 'rest-cancelled',
      name: 'Old Burger Joint',
    },
    subscription: {
      id: 'sub-cancelled',
      restaurantId: 'rest-cancelled',
      plan: {
        id: 'plan-basic-monthly',
        name: 'Basic',
        price: 49,
        currency: 'TND',
        billingCycle: 'MONTHLY',
      },
      status: 'CANCELLED',
      currentPeriodStart: '2025-12-01T00:00:00Z',
      currentPeriodEnd: '2026-01-01T00:00:00Z',
      nextPaymentDate: null,
    },
    paymentHistory: [
      {
        id: 'pay-cancelled',
        restaurantId: 'rest-cancelled',
        amount: 49,
        currency: 'TND',
        status: 'SUCCEEDED',
        paymentMethodType: 'CARD',
        paymentMethodLast4: '1111',
        paidAt: '2026-01-01T08:00:00Z',
        invoiceUrl: 'https://konnect.test/invoices/pay-cancelled',
      },
    ],
  },
}

function createQueryResult<T>(overrides: Partial<MockQueryResult<T>> = {}): MockQueryResult<T> {
  return {
    data: undefined,
    error: undefined,
    isError: Boolean(overrides.error),
    isFetching: false,
    isLoading: false,
    refetch: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

function renderOwnerRoute() {
  const store = configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })

  const router = createMemoryRouter(
    [
      {
        path: '/',
        children: [
          {
            path: 'owner/profile',
            element: <div>Owner profile</div>,
          },
          {
            path: 'owner/subscription',
            element: <OwnerSubscriptionPage />,
          },
        ],
      },
    ],
    {
      initialEntries: ['/owner/subscription'],
    },
  )

  const view = render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  )

  return {
    router,
    ...view,
  }
}

function mockOwnerSubscriptionQueries({
  portfolio = createQueryResult<OwnerSubscriptionPortfolioResponse>({ data: portfolioFixture }),
  detailById = detailFixtures,
}: {
  detailById?: Record<string, OwnerRestaurantSubscriptionResponse>
  portfolio?: MockQueryResult<OwnerSubscriptionPortfolioResponse>
} = {}) {
  ownerApiMocks.useGetOwnerSubscriptionPortfolioQuery.mockReturnValue(portfolio)
  ownerApiMocks.useGetOwnerRestaurantSubscriptionQuery.mockImplementation(
    (restaurantId: string) => {
      if (!restaurantId || !detailById[restaurantId]) {
        return createQueryResult<OwnerRestaurantSubscriptionResponse>()
      }

      return createQueryResult<OwnerRestaurantSubscriptionResponse>({
        data: detailById[restaurantId],
      })
    },
  )
}

function expectNoPaymentExecutionControls() {
  expect(screen.queryByRole('button', { name: /pay now/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /renew subscription/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /pay now/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /renew subscription/i })).not.toBeInTheDocument()
}

describe('owner subscription route', () => {
  beforeEach(() => {
    mockOwnerSubscriptionQueries()
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('renders canonical subscription status chips and keeps the billing surface read only', async () => {
    const user = userEvent.setup()

    renderOwnerRoute()

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Spizzala' })).toBeInTheDocument()
    })

    expect(screen.getByRole('heading', { name: /billing portfolio/i })).toBeInTheDocument()
    expect(screen.getByText(/restaurant-scoped billing only/i)).toBeInTheDocument()
    expect(screen.getAllByText('TRIALING').length).toBeGreaterThan(0)
    expect(screen.getAllByText('ACTIVE').length).toBeGreaterThan(0)
    expect(screen.getAllByText('PAST_DUE').length).toBeGreaterThan(0)
    expect(screen.getAllByText('CANCELLED').length).toBeGreaterThan(0)
    expect(screen.getByText(/owner billing workspace/i)).toBeInTheDocument()

    const pastDueRow = screen.getByText('Café Luna').closest('tr')

    expect(pastDueRow).not.toBeNull()

    await user.click(
      within(pastDueRow as HTMLTableRowElement).getByRole('button', { name: /inspect billing/i }),
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Café Luna' })).toBeInTheDocument()
    })

    expect(screen.getAllByText(/subscription past due/i).length).toBeGreaterThan(0)
    expect(
      screen.queryByText(/showing the latest preserved detail snapshot/i),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /billing history/i }))

    expect(screen.getByText('FAILED')).toBeInTheDocument()
    expect(screen.getByText('SUCCEEDED')).toBeInTheDocument()
    expect(
      within(screen.getByRole('tabpanel', { name: /billing history/i })).getAllByText(
        /card •••• 4242/i,
      ),
    ).toHaveLength(2)

    expectNoPaymentExecutionControls()
  })

  it('shows degraded read-only treatment for cancelled subscriptions without renewal controls', async () => {
    const user = userEvent.setup()

    renderOwnerRoute()

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Spizzala' })).toBeInTheDocument()
    })

    const cancelledRow = screen.getByText('Old Burger Joint').closest('tr')

    expect(cancelledRow).not.toBeNull()

    await user.click(
      within(cancelledRow as HTMLTableRowElement).getByRole('button', {
        name: /inspect billing/i,
      }),
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Old Burger Joint' })).toBeInTheDocument()
    })

    expect(screen.getAllByText(/subscription cancelled/i).length).toBeGreaterThan(0)
    expect(
      screen.getAllByText(/historical billing information remains visible for owner review/i)
        .length,
    ).toBeGreaterThan(0)
    expect(
      within(cancelledRow as HTMLTableRowElement).getByRole('cell', { name: /^will not renew$/i }),
    ).toBeInTheDocument()

    expectNoPaymentExecutionControls()
  })
})
