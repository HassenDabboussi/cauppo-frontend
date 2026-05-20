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
  ManagerStaffMember,
} from '@/contracts/rest/manager-staff.contract'
import { ManagerStaffPage } from '@/pages/manager/manager-staff-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'

const managerApiMocks = vi.hoisted(() => ({
  useCancelManagerStaffInvitationMutation: vi.fn(),
  useCreateManagerStaffInvitationMutation: vi.fn(),
  useDeleteManagerStaffMutation: vi.fn(),
  useManagerStaffListQuery: vi.fn(),
  useResendManagerStaffInvitationMutation: vi.fn(),
  useUpdateManagerStaffMutation: vi.fn(),
  useUpdateManagerStaffStatusMutation: vi.fn(),
}))

vi.mock('@/services/api/manager-api', async () => {
  const actual = await vi.importActual('@/services/api/manager-api')

  return {
    ...actual,
    useCancelManagerStaffInvitationMutation:
      managerApiMocks.useCancelManagerStaffInvitationMutation,
    useCreateManagerStaffInvitationMutation:
      managerApiMocks.useCreateManagerStaffInvitationMutation,
    useDeleteManagerStaffMutation: managerApiMocks.useDeleteManagerStaffMutation,
    useManagerStaffListQuery: managerApiMocks.useManagerStaffListQuery,
    useResendManagerStaffInvitationMutation:
      managerApiMocks.useResendManagerStaffInvitationMutation,
    useUpdateManagerStaffMutation: managerApiMocks.useUpdateManagerStaffMutation,
    useUpdateManagerStaffStatusMutation: managerApiMocks.useUpdateManagerStaffStatusMutation,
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

const pendingRosterInvitationFixture = {
  invitationId: 'invite-pending',
  email: 'penny.pending@cauppo.test',
  name: 'Penny Pending',
  role: 'CASHIER',
  contextId: 'rest-1',
  contextName: 'North Star Bistro',
  status: 'PENDING',
  expiresAt: '2026-05-05T10:00:00.000Z',
  createdAt: '2026-04-28T10:00:00.000Z',
  cancelledAt: null,
  declinedAt: null,
} satisfies ManagerStaffInvitationLifecycle

const rosterFixture: ManagerStaffMember[] = [
  {
    id: 'staff-active-001',
    userId: 'user-active-001',
    roleId: 'role-active-001',
    name: 'Alice Active',
    email: 'alice.active@cauppo.test',
    role: 'WAITER',
    status: 'ACTIVE',
    isActive: true,
    hireDate: '2026-03-01',
    employmentType: 'FULL_TIME',
    availability: {
      monday: ['09:00-17:00'],
    },
    skills: ['floor-service'],
    invitation: null,
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-04-28T10:00:00.000Z',
    lastLoginAt: '2026-04-28T08:00:00.000Z',
  },
  {
    id: 'staff-inactive-001',
    userId: 'user-inactive-001',
    roleId: 'role-inactive-001',
    name: 'Ian Inactive',
    email: 'ian.inactive@cauppo.test',
    role: 'CHEF',
    status: 'INACTIVE',
    isActive: false,
    hireDate: '2026-02-10',
    employmentType: 'PART_TIME',
    availability: {
      friday: ['16:00-22:00'],
    },
    skills: ['prep'],
    invitation: null,
    createdAt: '2026-02-10T10:00:00.000Z',
    updatedAt: '2026-04-25T10:00:00.000Z',
    lastLoginAt: null,
  },
  {
    id: 'invite-pending',
    userId: null,
    roleId: null,
    name: 'Penny Pending',
    email: 'penny.pending@cauppo.test',
    role: 'CASHIER',
    status: 'PENDING',
    isActive: false,
    hireDate: null,
    employmentType: null,
    availability: null,
    skills: [],
    invitation: pendingRosterInvitationFixture,
    createdAt: '2026-04-28T10:00:00.000Z',
    updatedAt: '2026-04-28T10:00:00.000Z',
    lastLoginAt: null,
  },
]

const invitationFixture: ManagerStaffInvitationLifecycle[] = [
  pendingRosterInvitationFixture,
  {
    invitationId: 'invite-cancelled',
    email: 'celia.cancelled@cauppo.test',
    name: 'Celia Cancelled',
    role: 'CHEF',
    contextId: 'rest-1',
    contextName: 'North Star Bistro',
    status: 'CANCELLED',
    expiresAt: '2026-04-30T10:00:00.000Z',
    createdAt: '2026-04-23T10:00:00.000Z',
    cancelledAt: '2026-04-24T10:00:00.000Z',
    declinedAt: null,
  },
]

const workspaceFixture: ManagerStaffListResponse = {
  staff: rosterFixture,
  invitations: invitationFixture,
  pagination: {
    total: 3,
    page: 1,
    limit: 100,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
  summary: {
    totalActive: 1,
    totalInactive: 1,
    totalPending: 1,
    waitersCount: 1,
    chefsCount: 1,
    cashiersCount: 1,
    pendingInvitations: 1,
    expiredInvitations: 0,
    cancelledInvitations: 1,
    declinedInvitations: 0,
  },
}

const emptyWorkspaceFixture: ManagerStaffListResponse = {
  staff: [],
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
    totalActive: 0,
    totalInactive: 0,
    totalPending: 0,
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
let deleteStaff: ReturnType<typeof vi.fn>
let resendInvitation: ReturnType<typeof vi.fn>
let updateStaff: ReturnType<typeof vi.fn>
let updateStaffStatus: ReturnType<typeof vi.fn>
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
  updateStaff = vi.fn(() => ({
    unwrap: () =>
      Promise.resolve({
        id: 'staff-active-001',
        userId: 'user-active-001',
        roleId: 'role-active-001',
        name: 'Alice Updated',
        email: 'alice.active@cauppo.test',
        role: 'CHEF' as const,
        restaurantId: 'rest-1',
        isActive: true,
        createdAt: '2026-03-01T10:00:00.000Z',
        updatedAt: '2026-04-28T12:00:00.000Z',
        lastLoginAt: '2026-04-28T08:00:00.000Z',
      }),
  }))
  updateStaffStatus = vi.fn(() => ({
    unwrap: () =>
      Promise.resolve({
        id: 'staff-active-001',
        userId: 'user-active-001',
        roleId: 'role-active-001',
        name: 'Alice Active',
        email: 'alice.active@cauppo.test',
        role: 'WAITER' as const,
        restaurantId: 'rest-1',
        isActive: false,
        createdAt: '2026-03-01T10:00:00.000Z',
        updatedAt: '2026-04-28T12:00:00.000Z',
        lastLoginAt: '2026-04-28T08:00:00.000Z',
      }),
  }))
  deleteStaff = vi.fn(() => ({
    unwrap: () =>
      Promise.resolve({
        id: 'staff-active-001',
        userId: 'user-active-001',
        roleId: 'role-active-001',
        role: 'WAITER' as const,
        restaurantId: 'rest-1',
        isActive: false,
        deactivatedAt: '2026-04-28T12:30:00.000Z',
        message: 'Staff access has been revoked for this restaurant scope.',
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
  managerApiMocks.useUpdateManagerStaffMutation.mockImplementation(() => [
    updateStaff,
    { isLoading: false },
  ])
  managerApiMocks.useUpdateManagerStaffStatusMutation.mockImplementation(() => [
    updateStaffStatus,
    { isLoading: false },
  ])
  managerApiMocks.useDeleteManagerStaffMutation.mockImplementation(() => [
    deleteStaff,
    { isLoading: false },
  ])
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('manager staff page', () => {
  it('renders roster rows and invitation lifecycle rows together', () => {
    renderManagerStaffPage()

    expect(screen.getByRole('heading', { name: /^staff$/i })).toBeInTheDocument()
    expect(screen.queryByText(/invitation lifecycle only/i)).not.toBeInTheDocument()
    expect(screen.getByText(/^active roster$/i)).toBeInTheDocument()
    expect(screen.getByText(/alice\.active@cauppo\.test/i)).toBeInTheDocument()
    expect(screen.getByText(/ian\.inactive@cauppo\.test/i)).toBeInTheDocument()
    expect(screen.getAllByText(/penny\.pending@cauppo\.test/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/celia\.cancelled@cauppo\.test/i)).toBeInTheDocument()
  })

  it('shows the zero-state shell without manufacturing roster or invitation rows', async () => {
    const user = userEvent.setup()

    installManagerWorkspaceMock({ data: emptyWorkspaceFixture })
    renderManagerStaffPage()

    expect(screen.getByText(/^active staff$/i).parentElement?.textContent).toContain('0')
    expect(screen.getByText(/^inactive staff$/i).parentElement?.textContent).toContain('0')
    expect(screen.getByText(/^pending roster$/i).parentElement?.textContent).toContain('0')

    await user.type(screen.getByPlaceholderText(/search roster or invitations/i), 'nobody')

    expect(screen.getByText(/no roster rows match the current filters/i)).toBeInTheDocument()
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
  })

  it('updates a roster member through the edit dialog', async () => {
    const user = userEvent.setup()

    renderManagerStaffPage()

    await user.click(screen.getByRole('button', { name: /edit alice active/i }))

    const dialog = await screen.findByRole('dialog')
    const nameInput = within(dialog).getByLabelText(/staff name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Alice Updated')
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(updateStaff).toHaveBeenCalledWith({
        staffId: 'staff-active-001',
        body: {
          name: 'Alice Updated',
          role: 'WAITER',
        },
      })
    })

    expect(await screen.findByText(/staff member updated/i)).toBeInTheDocument()
  })

  it('deactivates a roster member through the status action', async () => {
    const user = userEvent.setup()

    renderManagerStaffPage()

    await user.click(screen.getByRole('button', { name: /deactivate alice active/i }))

    await waitFor(() => {
      expect(updateStaffStatus).toHaveBeenCalledWith({
        staffId: 'staff-active-001',
        body: {
          isActive: false,
        },
      })
    })

    expect(await screen.findByText(/staff member deactivated/i)).toBeInTheDocument()
  })

  it('removes staff access after explicit confirmation', async () => {
    const user = userEvent.setup()

    renderManagerStaffPage()

    await user.click(screen.getByRole('button', { name: /remove alice active/i }))

    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: /remove access/i }))

    await waitFor(() => {
      expect(deleteStaff).toHaveBeenCalledWith({ staffId: 'staff-active-001' })
    })

    expect(await screen.findByText(/staff access removed/i)).toBeInTheDocument()
  })

  it('renders the degraded retry state when the staff query fails', async () => {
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
