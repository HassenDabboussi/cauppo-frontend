import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  OwnerOrganizationTransferResponse,
  OwnerOrganizationTransferState,
} from '@/contracts/rest/owner.contract'
import { OwnerTransferPage } from '@/pages/owner/owner-transfer-page'
import { baseApi } from '@/services/api/base-api'

const ownerApiMocks = vi.hoisted(() => ({
  useCancelOwnerOrganizationTransferMutation: vi.fn(),
  useCreateOwnerOrganizationTransferMutation: vi.fn(),
  useGetOwnerOrganizationTransferQuery: vi.fn(),
}))

vi.mock('@/services/api/owner-api', async () => {
  const actual = await vi.importActual('@/services/api/owner-api')

  return {
    ...actual,
    useCancelOwnerOrganizationTransferMutation:
      ownerApiMocks.useCancelOwnerOrganizationTransferMutation,
    useCreateOwnerOrganizationTransferMutation:
      ownerApiMocks.useCreateOwnerOrganizationTransferMutation,
    useGetOwnerOrganizationTransferQuery: ownerApiMocks.useGetOwnerOrganizationTransferQuery,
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

const pendingTransferFixture: OwnerOrganizationTransferState = {
  transferId: 'transfer-pending',
  status: 'PENDING',
  targetEmail: 'pending@user.com',
  targetUser: {
    email: 'pending@user.com',
    name: 'Pending Recipient',
  },
  expiresAt: '2026-10-12T15:00:00Z',
  createdAt: '2026-10-11T15:00:00Z',
  cancelledAt: null,
  expiredAt: null,
}

const cancelledTransferFixture: OwnerOrganizationTransferState = {
  transferId: 'transfer-cancelled',
  status: 'CANCELLED',
  targetEmail: 'other@user.com',
  targetUser: {
    email: 'other@user.com',
    name: 'Other Owner',
  },
  expiresAt: '2026-10-12T15:00:00Z',
  createdAt: '2026-10-11T15:00:00Z',
  cancelledAt: '2026-10-11T16:00:00Z',
  expiredAt: null,
}

const expiredTransferFixture: OwnerOrganizationTransferState = {
  transferId: 'transfer-expired',
  status: 'EXPIRED',
  targetEmail: 'old@user.com',
  targetUser: {
    email: 'old@user.com',
    name: 'Old Recipient',
  },
  expiresAt: '2026-10-01T15:00:00Z',
  createdAt: '2026-09-30T15:00:00Z',
  cancelledAt: null,
  expiredAt: '2026-10-01T15:00:00Z',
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
            path: 'owner/transfer',
            element: <OwnerTransferPage />,
          },
        ],
      },
    ],
    {
      initialEntries: ['/owner/transfer'],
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

function mockTransferQueries({
  createTransfer = vi.fn(() => ({ unwrap: () => Promise.resolve({ transferId: 'created' }) })),
  cancelTransfer = vi.fn(() => ({ unwrap: () => Promise.resolve({ transferId: 'cancelled' }) })),
  transferQuery = createQueryResult<OwnerOrganizationTransferResponse>({
    data: { transfer: pendingTransferFixture },
  }),
}: {
  cancelTransfer?: ReturnType<typeof vi.fn>
  createTransfer?: ReturnType<typeof vi.fn>
  transferQuery?: MockQueryResult<OwnerOrganizationTransferResponse>
} = {}) {
  ownerApiMocks.useGetOwnerOrganizationTransferQuery.mockReturnValue(transferQuery)
  ownerApiMocks.useCreateOwnerOrganizationTransferMutation.mockReturnValue([
    createTransfer,
    { isLoading: false },
  ])
  ownerApiMocks.useCancelOwnerOrganizationTransferMutation.mockReturnValue([
    cancelTransfer,
    { isLoading: false },
  ])

  return {
    cancelTransfer,
    createTransfer,
  }
}

function expectNoRecipientControls() {
  expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /complete/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /decline/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /accept/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /complete/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /decline/i })).not.toBeInTheDocument()
}

describe('owner transfer route', () => {
  beforeEach(() => {
    mockTransferQueries()
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('renders the current-owner pending transfer treatment with cancel-only controls', async () => {
    renderOwnerRoute()

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /ownership transfer/i }),
      ).toBeInTheDocument()
    })

    expect(screen.getByText(/current-owner scope only/i)).toBeInTheDocument()
    expect(screen.getByText(/pending recipient/i)).toBeInTheDocument()
    expect(screen.getByText('PENDING')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /cancel transfer/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /initiate transfer/i })).toBeDisabled()
    expect(screen.getByText(/expires:/i)).toBeInTheDocument()
    expect(screen.getByText(/awaiting recipient action/i)).toBeInTheDocument()

    expectNoRecipientControls()
  })

  it.each([
    {
      fixture: cancelledTransferFixture,
      helperCopy: /cancelled by you/i,
      label: 'CANCELLED',
      testName: 'cancelled',
    },
    {
      fixture: expiredTransferFixture,
      helperCopy: /transfer expired/i,
      label: 'EXPIRED',
      testName: 'expired',
    },
  ])(
    'renders the $testName transfer treatment without cancel or recipient completion controls',
    async ({ fixture, helperCopy, label }) => {
      mockTransferQueries({
        transferQuery: createQueryResult<OwnerOrganizationTransferResponse>({
          data: { transfer: fixture },
        }),
      })

      renderOwnerRoute()

      await waitFor(() => {
        expect(screen.getByText(label, { selector: 'div' })).toBeInTheDocument()
      })

      expect(screen.getByText(helperCopy)).toBeInTheDocument()
      expect(screen.getByText(/expires:/i)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /cancel transfer/i })).not.toBeInTheDocument()

      expectNoRecipientControls()
    },
  )

  it('keeps initiation in the current-owner page and requires TRANSFER confirmation before submit', async () => {
    const user = userEvent.setup()
    const { createTransfer } = mockTransferQueries({
      transferQuery: createQueryResult<OwnerOrganizationTransferResponse>({
        data: { transfer: null },
      }),
      createTransfer: vi.fn(() => ({
        unwrap: () =>
          Promise.resolve({
            transferId: 'transfer-new',
            status: 'PENDING',
          }),
      })),
    })

    renderOwnerRoute()

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /ownership transfer/i }),
      ).toBeInTheDocument()
    })

    const initiateButton = screen.getByRole('button', { name: /initiate transfer/i })

    expect(initiateButton).toBeDisabled()

    await user.type(screen.getByLabelText(/recipient email/i), 'newowner@example.com')
    await user.type(screen.getByLabelText(/confirmation/i), 'TRANSFER')

    expect(initiateButton).toBeEnabled()

    await user.click(initiateButton)

    await waitFor(() => {
      expect(createTransfer).toHaveBeenCalledWith({ targetEmail: 'newowner@example.com' })
    })

    expect(screen.getByText(/transfer initiated/i)).toBeInTheDocument()
    expectNoRecipientControls()
  })
})
