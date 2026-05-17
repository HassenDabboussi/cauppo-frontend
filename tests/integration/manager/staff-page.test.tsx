import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  ManagerStaffCreateInvitationBody,
  ManagerStaffInvitationLifecycle,
  ManagerStaffListResponse,
} from '@/contracts/rest/manager-staff.contract'
import { ManagerStaffPage } from '@/pages/manager/manager-staff-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'

const managerApiMocks = vi.hoisted(() => ({
  useCancelManagerStaffInvitationMutation: vi.fn(),
  useCreateManagerStaffInvitationMutation: vi.fn(),
  useManagerStaffListQuery: vi.fn(),
  useResendManagerStaffInvitationMutation: vi.fn(),
}))

vi.mock('@/services/api/manager-api', async () => {
  const actual = await vi.importActual('@/services/api/manager-api')

  return {
    ...actual,
    useCancelManagerStaffInvitationMutation:
      managerApiMocks.useCancelManagerStaffInvitationMutation,
    useCreateManagerStaffInvitationMutation:
      managerApiMocks.useCreateManagerStaffInvitationMutation,
    useManagerStaffListQuery: managerApiMocks.useManagerStaffListQuery,
    useResendManagerStaffInvitationMutation:
      managerApiMocks.useResendManagerStaffInvitationMutation,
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

const workspaceFixture: ManagerStaffListResponse = {
  invitations: [
    {
      invitationId: 'invite-pending',
      email: 'penny.pending@cauppo.test',
      name: 'Penny Pending',
      role: 'CHEF',
      contextId: 'rest-1',
      contextName: 'North Star Bistro',
      status: 'PENDING',
      expiresAt: '2026-05-05T10:00:00.000Z',
      createdAt: '2026-04-28T10:00:00.000Z',
      cancelledAt: null,
      declinedAt: null,
    },
    {
      invitationId: 'invite-expired',
      email: 'erin.expired@cauppo.test',
      name: 'Erin Expired',
      role: 'WAITER',
      contextId: 'rest-1',
      contextName: 'North Star Bistro',
      status: 'EXPIRED',
      expiresAt: '2026-04-20T10:00:00.000Z',
      createdAt: '2026-04-13T10:00:00.000Z',
      cancelledAt: null,
      declinedAt: null,
    },
    {
      invitationId: 'invite-cancelled',
      email: 'celia.cancelled@cauppo.test',
      name: 'Celia Cancelled',
      role: 'CASHIER',
      contextId: 'rest-1',
      contextName: 'North Star Bistro',
      status: 'CANCELLED',
      expiresAt: '2026-04-30T10:00:00.000Z',
      createdAt: '2026-04-23T10:00:00.000Z',
      cancelledAt: '2026-04-24T10:00:00.000Z',
      declinedAt: null,
    },
    {
      invitationId: 'invite-declined',
      email: 'daria.declined@cauppo.test',
      name: 'Daria Declined',
      role: 'CHEF',
      contextId: 'rest-1',
      contextName: 'North Star Bistro',
      status: 'DECLINED',
      expiresAt: '2026-04-29T10:00:00.000Z',
      createdAt: '2026-04-22T10:00:00.000Z',
      cancelledAt: null,
      declinedAt: '2026-04-23T11:00:00.000Z',
    },
  ],
  pagination: {
    total: 4,
    page: 1,
    limit: 100,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
  summary: {
    totalInvitations: 4,
    waitersCount: 1,
    chefsCount: 2,
    cashiersCount: 1,
    pendingInvitations: 1,
    expiredInvitations: 1,
    cancelledInvitations: 1,
    declinedInvitations: 1,
  },
}

const emptyWorkspaceFixture: ManagerStaffListResponse = {
  invitations: [],
  pagination: {
    total: 0,
    page: 1,
    limit: 100,
    totalPages: 0,
    hasNext: false,
    hasPrevious: false,
  },
  summary: {
    totalInvitations: 0,
    waitersCount: 0,
    chefsCount: 0,
    cashiersCount: 0,
    pendingInvitations: 0,
    expiredInvitations: 0,
    cancelledInvitations: 0,
    declinedInvitations: 0,
  },
}

let cancelInvitation: ReturnType<typeof vi.fn>
let createInvitation: ReturnType<typeof vi.fn>
let resendInvitation: ReturnType<typeof vi.fn>
let refetchWorkspace: ReturnType<typeof vi.fn>

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

function renderManagerStaffPage() {
  return render(
    <Provider store={createStore()}>
      <MemoryRouter>
        <ManagerStaffPage />
      </MemoryRouter>
    </Provider>,
  )
}

function installManagerWorkspaceMock(
  overrides: Partial<{
    data: ManagerStaffListResponse
    error: unknown
    isError: boolean
    isLoading: boolean
  }> = {},
) {
  managerApiMocks.useManagerStaffListQuery.mockReturnValue({
    data: workspaceFixture,
    error: undefined,
    isError: false,
    isLoading: false,
    refetch: refetchWorkspace,
    ...overrides,
  })
}

beforeEach(() => {
  createInvitation = vi.fn((values: ManagerStaffCreateInvitationBody) => ({
    unwrap: () =>
      Promise.resolve({
        invitationId: 'invite-new',
        email: values.email,
        name: values.name,
        role: values.role,
        contextId: 'rest-1',
        contextName: 'North Star Bistro',
        status: 'PENDING',
        expiresAt: '2026-05-05T10:00:00.000Z',
        createdAt: '2026-04-28T10:00:00.000Z',
        cancelledAt: null,
        declinedAt: null,
        isExistingUser: false,
      }),
  }))
  resendInvitation = vi.fn(
    (
      invitation: Pick<ManagerStaffInvitationLifecycle, 'email' | 'invitationId' | 'name' | 'role'>,
    ) => ({
      unwrap: () =>
        Promise.resolve({
          invitationId: invitation.invitationId,
          email: invitation.email,
          name: invitation.name,
          role: invitation.role,
          contextId: 'rest-1',
          contextName: 'North Star Bistro',
          status: 'PENDING',
          expiresAt: '2026-05-06T10:00:00.000Z',
          createdAt: '2026-04-29T10:00:00.000Z',
          cancelledAt: null,
          declinedAt: null,
          isExistingUser: false,
        }),
    }),
  )
  cancelInvitation = vi.fn(() => ({
    unwrap: () =>
      Promise.resolve({
        invitationId: 'invite-pending',
        status: 'CANCELLED' as const,
        cancelledAt: '2026-04-28T12:00:00.000Z',
      }),
  }))
  refetchWorkspace = vi.fn()

  installManagerWorkspaceMock()
  managerApiMocks.useCreateManagerStaffInvitationMutation.mockImplementation(() => [
    createInvitation,
    { isLoading: false },
  ])
  managerApiMocks.useResendManagerStaffInvitationMutation.mockImplementation(() => [
    resendInvitation,
    { isLoading: false },
  ])
  managerApiMocks.useCancelManagerStaffInvitationMutation.mockImplementation(() => [
    cancelInvitation,
    { isLoading: false },
  ])
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('manager staff page', () => {
  it('renders invitation lifecycle visibility only and omits roster tabs', () => {
    renderManagerStaffPage()

    expect(screen.getByRole('heading', { name: /^staff$/i })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: /active staff/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: /inactive staff/i })).not.toBeInTheDocument()
    expect(screen.getByText(/invitation lifecycle only/i)).toBeInTheDocument()
    expect(screen.getByText(/penny\.pending@cauppo\.test/i)).toBeInTheDocument()
    expect(screen.getByText(/erin\.expired@cauppo\.test/i)).toBeInTheDocument()
    expect(screen.getByText(/celia\.cancelled@cauppo\.test/i)).toBeInTheDocument()
    expect(screen.getByText(/daria\.declined@cauppo\.test/i)).toBeInTheDocument()
  })

  it('shows the zero-state shell without manufacturing invitation rows', async () => {
    const user = userEvent.setup()

    installManagerWorkspaceMock({ data: emptyWorkspaceFixture })
    renderManagerStaffPage()

    expect(
      ['Total invitations', 'Pending', 'Expired', 'Cancelled / Declined'].map((label) =>
        screen.getByText(label).parentElement?.textContent?.replace(/\s+/g, ' ').trim(),
      ),
    ).toMatchInlineSnapshot(`
      [
        "Total invitations0",
        "Pending0",
        "Expired0",
        "Cancelled / Declined0 / 0",
      ]
    `)

    await user.type(screen.getByPlaceholderText(/search invitations/i), 'nobody')

    expect(screen.getByText(/no invitation rows yet/i)).toBeInTheDocument()
  })

  it('creates a new invitation and surfaces the invitation-sent notice', async () => {
    const user = userEvent.setup()

    renderManagerStaffPage()

    await user.click(screen.getByRole('button', { name: /invite staff/i }))

    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/staff name/i), 'Talia Ticket')
    await user.type(within(dialog).getByLabelText(/email address/i), 'talia.ticket@cauppo.test')
    await user.click(within(dialog).getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      expect(createInvitation).toHaveBeenCalledWith({
        email: 'talia.ticket@cauppo.test',
        name: 'Talia Ticket',
        role: 'WAITER',
      })
    })

    expect(await screen.findByText(/invitation sent/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        /now appears in the invitation lifecycle list with the authoritative seven-day validity window/i,
      ),
    ).toBeInTheDocument()
  })

  it('resends an expired invitation and surfaces the success notice', async () => {
    const user = userEvent.setup()

    renderManagerStaffPage()

    const expiredRow = screen.getByText(/erin\.expired@cauppo\.test/i).closest('tr')
    expect(expiredRow).not.toBeNull()

    await user.click(
      within(expiredRow as HTMLTableRowElement).getByRole('button', { name: /resend/i }),
    )

    await waitFor(() => {
      expect(resendInvitation).toHaveBeenCalledWith({
        invitationId: 'invite-expired',
        email: 'erin.expired@cauppo.test',
        name: 'Erin Expired',
        role: 'WAITER',
      })
    })

    expect(await screen.findByText(/invitation resent/i)).toBeInTheDocument()
  })

  it('cancels a pending invitation through explicit confirmation and surfaces the success notice', async () => {
    const user = userEvent.setup()

    renderManagerStaffPage()

    const pendingRow = screen.getByText(/penny\.pending@cauppo\.test/i).closest('tr')
    expect(pendingRow).not.toBeNull()

    await user.click(
      within(pendingRow as HTMLTableRowElement).getByRole('button', { name: /cancel/i }),
    )

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText(/cancel invitation\?/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }))

    await waitFor(() => {
      expect(cancelInvitation).toHaveBeenCalledWith({ invitationId: 'invite-pending' })
    })

    expect(await screen.findByText(/invitation cancelled/i)).toBeInTheDocument()
    expect(
      screen.getByText(/the invitation thread now reflects the authoritative cancelled status/i),
    ).toBeInTheDocument()
  })

  it('renders the degraded retry state when the invitation query fails', async () => {
    const user = userEvent.setup()

    installManagerWorkspaceMock({
      data: undefined,
      error: {
        status: 503,
        code: 'MANAGER_STAFF_UNAVAILABLE',
        message: 'Manager staff workspace unavailable.',
      },
      isError: true,
    })

    renderManagerStaffPage()

    expect(
      screen.getByRole('heading', { level: 5, name: /staff workspace unavailable/i }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^retry$/i }))

    expect(refetchWorkspace).toHaveBeenCalledTimes(1)
  })
})
