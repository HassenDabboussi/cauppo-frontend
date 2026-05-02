import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import type { RolePayload } from '@/contracts/rest/auth.contract'
import type {
  OwnerCreateRestaurantManagerReceipt,
  OwnerInvitationListResponse,
  OwnerManagerInvitation,
  OwnerOrganization,
  OwnerRestaurantListResponse,
  OwnerRestaurantManager,
  OwnerRestaurantManagersResponse,
  OwnerRestaurantPagination,
} from '@/contracts/rest/owner.contract'
import { OwnerManagersPage } from '@/pages/owner/owner-managers-page'
import { AppShell, OwnerRouteShell } from '@/routes/route-shell'
import { baseApi } from '@/services/api/base-api'

const authSessionMocks = vi.hoisted(() => ({
  useAuthSession: vi.fn(),
}))

const ownerApiMocks = vi.hoisted(() => ({
  useCancelOwnerInvitationMutation: vi.fn(),
  useCreateOwnerRestaurantManagerMutation: vi.fn(),
  useDeleteOwnerRestaurantManagerMutation: vi.fn(),
  useGetOwnerInvitationsQuery: vi.fn(),
  useGetOwnerOrganizationQuery: vi.fn(),
  useGetOwnerRestaurantManagersQuery: vi.fn(),
  useGetOwnerRestaurantsQuery: vi.fn(),
  useLazyGetOwnerInvitationsQuery: vi.fn(),
  useUpdateOwnerRestaurantManagerMutation: vi.fn(),
}))

const logoutMocks = vi.hoisted(() => ({
  useLogout: vi.fn(),
}))

const roleSwitchMocks = vi.hoisted(() => ({
  useRoleSwitch: vi.fn(),
}))

vi.mock('@/app/providers/auth-session-provider', () => ({
  AuthSessionProvider: ({ children }: { children: ReactNode }) => children,
  useAuthSession: authSessionMocks.useAuthSession,
}))

vi.mock('@/services/api/owner-api', async () => {
  const actual = await vi.importActual('@/services/api/owner-api')

  return {
    ...actual,
    useCancelOwnerInvitationMutation: ownerApiMocks.useCancelOwnerInvitationMutation,
    useCreateOwnerRestaurantManagerMutation: ownerApiMocks.useCreateOwnerRestaurantManagerMutation,
    useDeleteOwnerRestaurantManagerMutation: ownerApiMocks.useDeleteOwnerRestaurantManagerMutation,
    useGetOwnerInvitationsQuery: ownerApiMocks.useGetOwnerInvitationsQuery,
    useGetOwnerOrganizationQuery: ownerApiMocks.useGetOwnerOrganizationQuery,
    useGetOwnerRestaurantManagersQuery: ownerApiMocks.useGetOwnerRestaurantManagersQuery,
    useGetOwnerRestaurantsQuery: ownerApiMocks.useGetOwnerRestaurantsQuery,
    useLazyGetOwnerInvitationsQuery: ownerApiMocks.useLazyGetOwnerInvitationsQuery,
    useUpdateOwnerRestaurantManagerMutation: ownerApiMocks.useUpdateOwnerRestaurantManagerMutation,
  }
})

vi.mock('@/hooks/use-logout', () => ({
  useLogout: logoutMocks.useLogout,
}))

vi.mock('@/hooks/use-role-switch', () => ({
  useRoleSwitch: roleSwitchMocks.useRoleSwitch,
}))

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

Object.defineProperties(HTMLElement.prototype, {
  hasPointerCapture: {
    configurable: true,
    value: vi.fn(() => false),
  },
  releasePointerCapture: {
    configurable: true,
    value: vi.fn(),
  },
  scrollIntoView: {
    configurable: true,
    value: vi.fn(),
  },
  setPointerCapture: {
    configurable: true,
    value: vi.fn(),
  },
})

type MockQueryResult<T> = {
  data?: T
  error?: unknown
  isError: boolean
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

const paginationFixture: OwnerRestaurantPagination = {
  total: 2,
  page: 1,
  limit: 100,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
}

const organizationFixture: OwnerOrganization = {
  id: 'org-1',
  name: 'Cauppo Group',
  description: 'Owner organization for manager handoff verification.',
  isActive: true,
  restaurantCount: 2,
  totalManagerCount: 4,
  totalStaffCount: 18,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-04-04T09:00:00Z',
}

const restrictedOrganizationFixture: OwnerOrganization = {
  ...organizationFixture,
  isActive: false,
  name: 'Cauppo Group (Restricted)',
}

const restaurantsFixture: OwnerRestaurantListResponse = {
  restaurants: [
    {
      id: 'rest-1',
      organizationId: 'org-1',
      name: 'North Star Bistro',
      address: '1 Marina Way, Tunis',
      phone: '+216 71 123 456',
      timezone: 'Africa/Tunis',
      serviceMode: 'WAITER',
      isActive: true,
      managerCount: 2,
      staffCount: 9,
      tableCount: 14,
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-04-04T09:05:00Z',
    },
    {
      id: 'rest-2',
      organizationId: 'org-1',
      name: 'Harbor Kitchen',
      address: '8 Harbor Road, Sousse',
      phone: '+216 73 765 432',
      timezone: 'Africa/Tunis',
      serviceMode: 'SELF_SERVICE',
      isActive: true,
      managerCount: 1,
      staffCount: 7,
      tableCount: 10,
      createdAt: '2026-02-10T00:00:00Z',
      updatedAt: '2026-04-04T09:10:00Z',
    },
  ],
  pagination: {
    ...paginationFixture,
    total: 2,
    limit: 20,
  },
}

const northStarManagers: ReadonlyArray<OwnerRestaurantManager> = [
  {
    id: 'manager-1',
    userId: 'user-1',
    roleId: 'role-1',
    name: 'Alice Active',
    email: 'alice.active@cauppo.test',
    role: 'MANAGER',
    status: 'ACTIVE',
    restaurantId: 'rest-1',
    isActive: true,
    createdAt: '2026-03-01T10:00:00Z',
    updatedAt: '2026-04-04T09:15:00Z',
    lastLoginAt: '2026-04-04T08:50:00Z',
  },
  {
    id: 'manager-2',
    userId: 'user-2',
    roleId: 'role-2',
    name: 'Ingrid Inactive',
    email: 'ingrid.inactive@cauppo.test',
    role: 'MANAGER',
    status: 'INACTIVE',
    restaurantId: 'rest-1',
    isActive: false,
    createdAt: '2026-03-05T10:00:00Z',
    updatedAt: '2026-04-04T09:20:00Z',
    lastLoginAt: null,
  },
]

const harborManagers: ReadonlyArray<OwnerRestaurantManager> = [
  {
    id: 'manager-3',
    userId: 'user-3',
    roleId: 'role-3',
    name: 'Marco Harbor',
    email: 'marco.harbor@cauppo.test',
    role: 'MANAGER',
    status: 'ACTIVE',
    restaurantId: 'rest-2',
    isActive: true,
    createdAt: '2026-03-12T09:00:00Z',
    updatedAt: '2026-04-04T09:25:00Z',
    lastLoginAt: '2026-04-04T08:00:00Z',
  },
]

const pendingInvitationsFixture: ReadonlyArray<OwnerManagerInvitation> = [
  {
    invitationId: 'invite-1',
    email: 'north.pending@cauppo.test',
    name: 'Nadia Pending',
    role: 'MANAGER',
    contextId: 'rest-1',
    status: 'PENDING',
    expiresAt: '2026-05-11T10:00:00Z',
    createdAt: '2026-04-04T10:00:00Z',
  },
  {
    invitationId: 'invite-2',
    email: 'harbor.pending@cauppo.test',
    name: 'Hatem Pending',
    role: 'MANAGER',
    contextId: 'rest-2',
    status: 'PENDING',
    expiresAt: '2026-05-11T11:00:00Z',
    createdAt: '2026-04-04T11:00:00Z',
  },
  {
    invitationId: 'invite-3',
    email: 'waiter.pending@cauppo.test',
    name: 'Wafa Waiter',
    role: 'WAITER',
    contextId: 'rest-1',
    status: 'PENDING',
    expiresAt: '2026-05-11T12:00:00Z',
    createdAt: '2026-04-04T12:00:00Z',
  },
]

const ownerRole: RolePayload = {
  roleId: 'role-owner-1',
  role: 'OWNER',
  contextId: 'org-1',
  contextName: 'Cauppo Group',
}

let currentOrganizationQuery: MockQueryResult<OwnerOrganization>
let currentRestaurantsQuery: MockQueryResult<OwnerRestaurantListResponse>
let currentRosterQueries: Record<string, MockQueryResult<OwnerRestaurantManagersResponse>>
let currentInvitationsQuery: MockQueryResult<OwnerInvitationListResponse>
let createManagerMutation: ReturnType<typeof vi.fn>
let cancelInvitationMutation: ReturnType<typeof vi.fn>
let updateManagerMutation: ReturnType<typeof vi.fn>
let deleteManagerMutation: ReturnType<typeof vi.fn>
let lazyFetchInvitations: ReturnType<typeof vi.fn>
let logoutSpy: ReturnType<typeof vi.fn>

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

function createManagersResponse(
  managers: ReadonlyArray<OwnerRestaurantManager>,
): OwnerRestaurantManagersResponse {
  return {
    managers,
    pagination: {
      ...paginationFixture,
      total: managers.length,
    },
  }
}

function createInvitationsResponse(
  invitations: ReadonlyArray<OwnerManagerInvitation>,
): OwnerInvitationListResponse {
  return {
    invitations,
    pagination: {
      ...paginationFixture,
      total: invitations.length,
    },
  }
}

function installMocks() {
  authSessionMocks.useAuthSession.mockReturnValue({
    accessToken: 'owner-access-token',
    activeRole: {
      activeRoleSessionRef: 'active-role-session-ref-owner-1',
      sessionVersion: 1,
      selectedRole: ownerRole,
      createdAt: '2026-04-04T09:00:00Z',
      idleExpiresAt: '2026-04-04T17:00:00Z',
      absoluteExpiresAt: '2026-04-11T09:00:00Z',
    },
    authEntry: { status: 'idle' },
    binding: null,
    clearRecoveryNotice: vi.fn(),
    idToken: 'owner-id-token',
    roles: [ownerRole],
    recovery: null,
    token: 'owner-access-token',
    tokenSet: { accessToken: 'owner-access-token', refreshToken: 'owner-refresh-token' },
    userName: 'Olivia Owner',
    isAuthEntryPending: false,
    isInitialized: true,
    isAuthenticated: true,
    isRoleReady: true,
    postAuthResolution: {
      state: 'direct-land',
      destination: '/owner',
      selectedRole: ownerRole,
      roles: [ownerRole],
    },
    primaryRoleLabel: ownerRole.contextName,
    hasRole: (role: string) => role === 'OWNER',
  })

  logoutMocks.useLogout.mockImplementation(() => ({
    isLoggingOut: false,
    logout: logoutSpy,
  }))
  roleSwitchMocks.useRoleSwitch.mockImplementation(() => ({
    isSwitchingRole: false,
    switchRole: vi.fn(),
  }))

  ownerApiMocks.useGetOwnerOrganizationQuery.mockImplementation(() => currentOrganizationQuery)
  ownerApiMocks.useGetOwnerRestaurantsQuery.mockImplementation(() => currentRestaurantsQuery)
  ownerApiMocks.useGetOwnerRestaurantManagersQuery.mockImplementation(
    (args: { restaurantId: string } | undefined, options?: { skip?: boolean }) => {
      if (options?.skip || !args?.restaurantId) {
        return createQueryResult<OwnerRestaurantManagersResponse>()
      }

      return (
        currentRosterQueries[args.restaurantId] ??
        createQueryResult<OwnerRestaurantManagersResponse>({
          data: createManagersResponse([]),
        })
      )
    },
  )
  ownerApiMocks.useGetOwnerInvitationsQuery.mockImplementation(
    (_args: unknown, options?: { skip?: boolean }) => {
      if (options?.skip) {
        return createQueryResult<OwnerInvitationListResponse>()
      }

      return currentInvitationsQuery
    },
  )
  ownerApiMocks.useLazyGetOwnerInvitationsQuery.mockImplementation(() => [lazyFetchInvitations])
  ownerApiMocks.useCreateOwnerRestaurantManagerMutation.mockImplementation(() => [
    createManagerMutation,
    { isLoading: false, error: undefined },
  ])
  ownerApiMocks.useCancelOwnerInvitationMutation.mockImplementation(() => [
    cancelInvitationMutation,
    { isLoading: false, error: undefined },
  ])
  ownerApiMocks.useUpdateOwnerRestaurantManagerMutation.mockImplementation(() => [
    updateManagerMutation,
    { isLoading: false, error: undefined },
  ])
  ownerApiMocks.useDeleteOwnerRestaurantManagerMutation.mockImplementation(() => [
    deleteManagerMutation,
    { isLoading: false, error: undefined },
  ])
}

function resetMockState() {
  currentOrganizationQuery = createQueryResult<OwnerOrganization>({
    data: organizationFixture,
  })
  currentRestaurantsQuery = createQueryResult<OwnerRestaurantListResponse>({
    data: restaurantsFixture,
  })
  currentRosterQueries = {
    'rest-1': createQueryResult<OwnerRestaurantManagersResponse>({
      data: createManagersResponse(northStarManagers),
    }),
    'rest-2': createQueryResult<OwnerRestaurantManagersResponse>({
      data: createManagersResponse(harborManagers),
    }),
  }
  currentInvitationsQuery = createQueryResult<OwnerInvitationListResponse>({
    data: createInvitationsResponse(pendingInvitationsFixture),
  })
  createManagerMutation = vi.fn(
    (payload: { body: { email: string; name: string }; restaurantId: string }) => ({
      unwrap: () =>
        Promise.resolve<OwnerCreateRestaurantManagerReceipt>({
          id: 'receipt-1',
          userId: null,
          roleId: null,
          name: payload.body.name,
          email: payload.body.email,
          role: 'MANAGER',
          status: 'PENDING',
          restaurantId: payload.restaurantId,
          isActive: false,
          createdAt: '2026-04-04T13:00:00Z',
          updatedAt: '2026-04-04T13:00:00Z',
          lastLoginAt: null,
        }),
    }),
  )
  cancelInvitationMutation = vi.fn((invitationId: string) => ({
    unwrap: () =>
      Promise.resolve({
        invitationId,
        status: 'CANCELLED' as const,
        cancelledAt: '2026-04-04T14:00:00Z',
      }),
  }))
  updateManagerMutation = vi.fn(() => ({
    unwrap: () => Promise.resolve(undefined),
  }))
  deleteManagerMutation = vi.fn(() => ({
    unwrap: () => Promise.resolve(undefined),
  }))
  lazyFetchInvitations = vi.fn(() => ({
    unwrap: () => Promise.resolve(currentInvitationsQuery.data ?? createInvitationsResponse([])),
  }))
  logoutSpy = vi.fn().mockResolvedValue(undefined)

  installMocks()
}

function createRouter(initialEntry: '/owner' | '/owner/managers') {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <AppShell />,
        children: [
          {
            path: 'owner',
            element: <OwnerRouteShell />,
            children: [
              {
                index: true,
                element: (
                  <section>
                    <h1>Owner Landing</h1>
                  </section>
                ),
              },
              {
                path: 'managers',
                element: <OwnerManagersPage />,
              },
            ],
          },
        ],
      },
    ],
    {
      initialEntries: [initialEntry],
    },
  )
}

function renderOwnerManagersRoute(initialEntry: '/owner' | '/owner/managers' = '/owner/managers') {
  const store = configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })

  const router = createRouter(initialEntry)
  const element = (
    <Provider store={store}>
      <AuthSessionProvider>
        <RouterProvider router={router} />
      </AuthSessionProvider>
    </Provider>
  )

  const view = render(element)

  return {
    router,
    rerenderRoute: () => view.rerender(element),
    ...view,
  }
}

function getTableByCaption(caption: RegExp) {
  const accessibleTable = screen.queryByRole('table', { name: caption })

  if (accessibleTable instanceof HTMLTableElement) {
    return accessibleTable
  }

  const captionElement = screen.getByText(caption)
  const tableElement = captionElement.closest('table')

  if (!(tableElement instanceof HTMLTableElement)) {
    throw new Error(`Unable to resolve a table for caption ${caption}`)
  }

  return tableElement
}

function getColumnHeaders(tableElement: HTMLTableElement) {
  return within(tableElement)
    .getAllByRole('columnheader')
    .map((columnHeader) => columnHeader.textContent?.trim() ?? '')
}

async function selectRestaurant(user: ReturnType<typeof userEvent.setup>, restaurantName: string) {
  const combobox = screen.getByRole('combobox', { name: /restaurant scope/i })

  await user.click(combobox)
  const listbox = await screen.findByRole('listbox')
  await user.click(within(listbox).getByText(restaurantName))
}

describe('owner managers route', () => {
  beforeEach(() => {
    resetMockState()
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('reaches /owner/managers from the owner workspace and renders the scoped empty-state shell', async () => {
    const user = userEvent.setup()
    const { router } = renderOwnerManagersRoute('/owner')

    const navigation = screen.getByRole('navigation', { name: /owner navigation/i })
    await user.click(within(navigation).getByRole('link', { name: /^managers$/i }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/owner/managers')
    })

    expect(screen.getByRole('heading', { name: /^managers$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /invite manager/i })).toBeDisabled()
    expect(screen.getAllByText(/no restaurant selected/i)).toHaveLength(2)
    expect(screen.getByText(/please select a restaurant to view its managers/i)).toBeInTheDocument()
    expect(
      screen.getByText(/please select a restaurant to view its pending invitations/i),
    ).toBeInTheDocument()
  })

  it('scopes roster and pending surfaces by restaurant while keeping active, inactive, and pending records separate', async () => {
    const user = userEvent.setup()

    renderOwnerManagersRoute('/owner/managers')
    await selectRestaurant(user, 'North Star Bistro')

    const northRosterTable = getTableByCaption(/north star bistro manager roster/i)
    const northPendingTable = getTableByCaption(/north star bistro manager invitations/i)

    expect(getColumnHeaders(northRosterTable)).toMatchInlineSnapshot(`
      [
        "Name",
        "Email",
        "Status",
        "Actions",
      ]
    `)
    expect(getColumnHeaders(northPendingTable)).toMatchInlineSnapshot(`
      [
        "Email",
        "Status",
        "Lifecycle",
        "Actions",
      ]
    `)

    expect(within(northRosterTable).getByText(/alice active/i)).toBeInTheDocument()
    expect(within(northRosterTable).queryByText(/ingrid inactive/i)).not.toBeInTheDocument()
    expect(
      within(northRosterTable).queryByText(/north\.pending@cauppo\.test/i),
    ).not.toBeInTheDocument()

    expect(within(northPendingTable).getByText(/north\.pending@cauppo\.test/i)).toBeInTheDocument()
    expect(within(northPendingTable).queryByText(/alice active/i)).not.toBeInTheDocument()
    expect(
      within(northPendingTable).queryByText(/waiter\.pending@cauppo\.test/i),
    ).not.toBeInTheDocument()
    expect(
      within(northPendingTable).queryByText(/harbor\.pending@cauppo\.test/i),
    ).not.toBeInTheDocument()
    expect(
      within(northPendingTable).getByRole('button', { name: /resend invite/i }),
    ).toBeInTheDocument()
    expect(
      within(northPendingTable).getByRole('button', { name: /cancel invite/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /inactive roster/i }))

    await waitFor(() => {
      expect(within(northRosterTable).getByText(/ingrid inactive/i)).toBeInTheDocument()
    })

    expect(within(northRosterTable).queryByText(/alice active/i)).not.toBeInTheDocument()
    expect(within(northPendingTable).getByText(/north\.pending@cauppo\.test/i)).toBeInTheDocument()
  })

  it('uses the approved invite sheet structure and refresh path after a successful invitation', async () => {
    const user = userEvent.setup()
    const invitedManagerEmail = 'leila@cauppo.test'
    const invitedManagerName = 'Leila Mansouri'

    currentInvitationsQuery.refetch = vi.fn().mockImplementation(async () => {
      currentInvitationsQuery.data = createInvitationsResponse([
        ...pendingInvitationsFixture,
        {
          invitationId: 'invite-4',
          email: invitedManagerEmail,
          name: invitedManagerName,
          role: 'MANAGER',
          contextId: 'rest-1',
          status: 'PENDING',
          expiresAt: '2026-04-11T13:00:00Z',
          createdAt: '2026-04-04T13:00:00Z',
        },
      ])

      return { data: currentInvitationsQuery.data }
    })

    renderOwnerManagersRoute('/owner/managers')
    await selectRestaurant(user, 'North Star Bistro')
    await user.click(screen.getByRole('button', { name: /invite manager/i }))

    const inviteSheet = await screen.findByRole('dialog')

    expect(
      within(inviteSheet).getByRole('heading', { name: /invite a new manager/i }),
    ).toBeInTheDocument()
    expect(
      within(inviteSheet).getByText(/send a manager invitation for north star bistro/i),
    ).toBeInTheDocument()
    expect(within(inviteSheet).getByLabelText(/manager name/i)).toBeInTheDocument()
    expect(within(inviteSheet).getByLabelText(/email address/i)).toBeInTheDocument()
    expect(inviteSheet).toHaveTextContent(/the role is fixed to\s*manager/i)
    expect(inviteSheet).toHaveTextContent(/lifecycle controls stay visible/i)
    expect(within(inviteSheet).getByRole('button', { name: /^cancel$/i })).toBeInTheDocument()
    expect(
      within(inviteSheet).getByRole('button', { name: /send invitation/i }),
    ).toBeInTheDocument()

    await user.type(
      within(inviteSheet).getByRole('textbox', { name: /manager name/i }),
      invitedManagerName,
    )
    await user.type(
      within(inviteSheet).getByRole('textbox', { name: /email address/i }),
      invitedManagerEmail,
    )
    await user.click(within(inviteSheet).getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      expect(createManagerMutation).toHaveBeenCalledWith({
        restaurantId: 'rest-1',
        body: {
          email: invitedManagerEmail,
          name: invitedManagerName,
        },
      })
    })

    await waitFor(() => {
      expect(currentInvitationsQuery.refetch).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText(/sent invitations refreshed/i)).toBeInTheDocument()
    expect(await screen.findByText(/invitation sent/i)).toBeInTheDocument()

    const pendingTable = getTableByCaption(/north star bistro manager invitations/i)
    expect(within(pendingTable).getByText(invitedManagerEmail)).toBeInTheDocument()
  })

  it('preserves the last good roster and pending snapshots when later refreshes fail', async () => {
    const user = userEvent.setup()
    const { rerenderRoute } = renderOwnerManagersRoute('/owner/managers')

    await selectRestaurant(user, 'North Star Bistro')

    expect(screen.getByText(/alice active/i)).toBeInTheDocument()
    expect(screen.getByText(/north\.pending@cauppo\.test/i)).toBeInTheDocument()

    currentRosterQueries['rest-1'].error = {
      status: 503,
      code: 'MANAGER_ROSTER_UNAVAILABLE',
      message: 'Roster refresh failed.',
    }
    currentRosterQueries['rest-1'].isError = true

    currentInvitationsQuery.error = {
      status: 503,
      code: 'INVITATIONS_UNAVAILABLE',
      message: 'Invitation refresh failed.',
    }
    currentInvitationsQuery.isError = true

    rerenderRoute()

    const rosterTable = getTableByCaption(/north star bistro manager roster/i)
    const pendingTable = getTableByCaption(/north star bistro manager invitations/i)

    expect(within(rosterTable).getByText(/alice active/i)).toBeInTheDocument()
    expect(within(pendingTable).getByText(/north\.pending@cauppo\.test/i)).toBeInTheDocument()
    expect(screen.queryByText(/roster unavailable/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/pending invitations unavailable/i)).not.toBeInTheDocument()
  })

  it('renders restricted state as read-only without hiding roster or pending invitation data', async () => {
    const user = userEvent.setup()

    currentOrganizationQuery = createQueryResult<OwnerOrganization>({
      data: restrictedOrganizationFixture,
    })

    renderOwnerManagersRoute('/owner/managers')
    await selectRestaurant(user, 'North Star Bistro')

    expect(screen.getByText(/manager writes are restricted/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /invite manager/i })).toBeDisabled()

    const rosterTable = getTableByCaption(/north star bistro manager roster/i)
    const pendingTable = getTableByCaption(/north star bistro manager invitations/i)
    const rosterActionButtons = within(rosterTable).getAllByRole('button')

    expect(within(rosterTable).getByText(/alice active/i)).toBeInTheDocument()
    expect(within(pendingTable).getByText(/north\.pending@cauppo\.test/i)).toBeInTheDocument()
    expect(rosterActionButtons.every((button) => button.hasAttribute('disabled'))).toBe(true)
  })

  it('keeps resend inline with pending and expired invitation states while roster rows remain assignment-only', async () => {
    const user = userEvent.setup()
    const now = Date.now()
    const dayInMilliseconds = 24 * 60 * 60 * 1000
    const sevenDaysFromNow = new Date(now + 7 * dayInMilliseconds).toISOString()
    const twoDaysAgo = new Date(now - 2 * dayInMilliseconds).toISOString()
    const refreshedPendingExpiry = new Date(now + 7 * dayInMilliseconds).toISOString()

    currentInvitationsQuery = createQueryResult<OwnerInvitationListResponse>({
      data: createInvitationsResponse([
        {
          invitationId: 'invite-1',
          email: 'north.pending@cauppo.test',
          name: 'Nadia Pending',
          role: 'MANAGER',
          contextId: 'rest-1',
          status: 'PENDING',
          expiresAt: sevenDaysFromNow,
          createdAt: new Date(now - 60_000).toISOString(),
        },
        {
          invitationId: 'invite-expired',
          email: 'north.expired@cauppo.test',
          name: 'Eden Expired',
          role: 'MANAGER',
          contextId: 'rest-1',
          status: 'EXPIRED',
          expiresAt: twoDaysAgo,
          createdAt: new Date(now - 8 * dayInMilliseconds).toISOString(),
        },
        {
          invitationId: 'invite-cancelled',
          email: 'north.cancelled@cauppo.test',
          name: 'Celia Cancelled',
          role: 'MANAGER',
          contextId: 'rest-1',
          status: 'CANCELLED',
          expiresAt: sevenDaysFromNow,
          createdAt: new Date(now - dayInMilliseconds).toISOString(),
          cancelledAt: new Date(now - 30_000).toISOString(),
        },
        {
          invitationId: 'invite-other-restaurant',
          email: 'harbor.pending@cauppo.test',
          name: 'Hatem Pending',
          role: 'MANAGER',
          contextId: 'rest-2',
          status: 'PENDING',
          expiresAt: sevenDaysFromNow,
          createdAt: new Date(now - 60_000).toISOString(),
        },
      ]),
    })

    let resolveResend: ((value: OwnerCreateRestaurantManagerReceipt) => void) | undefined
    const resendPromise = new Promise<OwnerCreateRestaurantManagerReceipt>((resolve) => {
      resolveResend = resolve
    })

    createManagerMutation = vi.fn(
      (payload: { body: { email: string; name: string }; restaurantId: string }) => ({
        unwrap: () => resendPromise,
      }),
    )

    lazyFetchInvitations = vi.fn(() => ({
      unwrap: async () => {
        const refreshedInvitations = createInvitationsResponse([
          {
            invitationId: 'invite-1',
            email: 'north.pending@cauppo.test',
            name: 'Nadia Pending',
            role: 'MANAGER',
            contextId: 'rest-1',
            status: 'PENDING',
            expiresAt: sevenDaysFromNow,
            createdAt: new Date(now - 60_000).toISOString(),
          },
          {
            invitationId: 'invite-expired-resend',
            email: 'north.expired@cauppo.test',
            name: 'Eden Expired',
            role: 'MANAGER',
            contextId: 'rest-1',
            status: 'PENDING',
            expiresAt: refreshedPendingExpiry,
            createdAt: new Date(now + 60_000).toISOString(),
          },
        ])

        currentInvitationsQuery.data = refreshedInvitations

        return refreshedInvitations
      },
    }))

    installMocks()

    renderOwnerManagersRoute('/owner/managers')
    await selectRestaurant(user, 'North Star Bistro')

    const rosterTable = getTableByCaption(/north star bistro manager roster/i)
    const invitationsTable = getTableByCaption(/north star bistro manager invitations/i)

    expect(screen.getByText(/invitations are valid for 7 days/i)).toBeInTheDocument()
    expect(within(rosterTable).getByText(/alice active/i)).toBeInTheDocument()
    expect(within(rosterTable).queryByText(/north\.pending@cauppo\.test/i)).not.toBeInTheDocument()
    expect(within(rosterTable).queryByText(/north\.expired@cauppo\.test/i)).not.toBeInTheDocument()

    const pendingRow = screen.getByText(/north\.pending@cauppo\.test/i).closest('tr')
    const expiredRow = screen.getByText(/north\.expired@cauppo\.test/i).closest('tr')
    const cancelledRow = screen.getByText(/north\.cancelled@cauppo\.test/i).closest('tr')

    expect(pendingRow).not.toBeNull()
    expect(expiredRow).not.toBeNull()
    expect(cancelledRow).not.toBeNull()

    expect(within(invitationsTable).queryByText(/alice active/i)).not.toBeInTheDocument()
    expect(
      within(invitationsTable).queryByText(/harbor\.pending@cauppo\.test/i),
    ).not.toBeInTheDocument()
    expect(within(pendingRow as HTMLTableRowElement).getByText(/^PENDING$/i)).toBeInTheDocument()
    expect(
      within(pendingRow as HTMLTableRowElement).getByText(/In 7 days \(.+\)/i),
    ).toBeInTheDocument()
    expect(within(expiredRow as HTMLTableRowElement).getByText(/^EXPIRED$/i)).toBeInTheDocument()
    expect(within(expiredRow as HTMLTableRowElement).getByText(/Expired .+/i)).toBeInTheDocument()
    expect(
      within(cancelledRow as HTMLTableRowElement).getByText(/^CANCELLED$/i),
    ).toBeInTheDocument()
    expect(
      within(cancelledRow as HTMLTableRowElement).getByText(/Cancelled .+/i),
    ).toBeInTheDocument()
    expect(
      within(pendingRow as HTMLTableRowElement).getByRole('button', { name: /cancel invite/i }),
    ).toBeInTheDocument()
    expect(
      within(expiredRow as HTMLTableRowElement).getByRole('button', { name: /resend invite/i }),
    ).toBeInTheDocument()
    expect(
      within(expiredRow as HTMLTableRowElement).queryByRole('button', { name: /cancel invite/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/manager name/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/email address/i)).not.toBeInTheDocument()

    await user.click(
      within(expiredRow as HTMLTableRowElement).getByRole('button', { name: /resend invite/i }),
    )

    const resendDialog = await screen.findByRole('alertdialog')
    expect(within(resendDialog).getByText(/fresh 7-day manager invitation/i)).toBeInTheDocument()
    await user.click(within(resendDialog).getByRole('button', { name: /^resend invitation$/i }))

    await waitFor(() => {
      expect(createManagerMutation).toHaveBeenCalledWith({
        restaurantId: 'rest-1',
        body: {
          email: 'north.expired@cauppo.test',
          name: 'Eden Expired',
        },
      })
    })

    expect(
      await within(expiredRow as HTMLTableRowElement).findByRole('button', {
        name: /resending\.\.\./i,
      }),
    ).toBeDisabled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    resolveResend?.({
      id: 'receipt-expired-resend',
      userId: null,
      roleId: null,
      name: 'Eden Expired',
      email: 'north.expired@cauppo.test',
      role: 'MANAGER',
      status: 'PENDING',
      restaurantId: 'rest-1',
      isActive: false,
      createdAt: new Date(now + 60_000).toISOString(),
      updatedAt: new Date(now + 60_000).toISOString(),
      lastLoginAt: null,
    })

    await waitFor(() => {
      expect(lazyFetchInvitations).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText(/invitation replaced/i)).toBeInTheDocument()
    expect(screen.getByText(/fresh 7-day manager invitation window/i)).toBeInTheDocument()

    const refreshedRow = within(invitationsTable)
      .getByText(/north\.expired@cauppo\.test/i)
      .closest('tr')

    expect(refreshedRow).not.toBeNull()
    expect(within(refreshedRow as HTMLTableRowElement).getByText(/^PENDING$/i)).toBeInTheDocument()
    expect(
      within(refreshedRow as HTMLTableRowElement).getByText(/In 7 days \(.+\)/i),
    ).toBeInTheDocument()
    expect(
      within(refreshedRow as HTMLTableRowElement).queryByRole('button', { name: /cancel invite/i }),
    ).toBeInTheDocument()
  })

  it('cancels pending manager invitations through explicit confirmation and keeps the lifecycle row visible', async () => {
    const user = userEvent.setup()

    lazyFetchInvitations = vi.fn(() => ({
      unwrap: async () => {
        const refreshedInvitations = createInvitationsResponse([
          {
            ...pendingInvitationsFixture[0],
            status: 'CANCELLED',
            cancelledAt: '2026-04-04T14:00:00Z',
          },
        ])

        currentInvitationsQuery.data = refreshedInvitations

        return refreshedInvitations
      },
    }))

    installMocks()

    renderOwnerManagersRoute('/owner/managers')
    await selectRestaurant(user, 'North Star Bistro')

    const invitationsTable = getTableByCaption(/north star bistro manager invitations/i)
    const pendingRow = within(invitationsTable)
      .getByText(/north\.pending@cauppo\.test/i)
      .closest('tr')

    expect(pendingRow).not.toBeNull()

    await user.click(
      within(pendingRow as HTMLTableRowElement).getByRole('button', { name: /cancel invite/i }),
    )

    const cancelDialog = await screen.findByRole('alertdialog')
    expect(within(cancelDialog).getByText(/stays visible as cancelled/i)).toBeInTheDocument()
    await user.click(within(cancelDialog).getByRole('button', { name: /^cancel invitation$/i }))

    await waitFor(() => {
      expect(cancelInvitationMutation).toHaveBeenCalledWith('invite-1')
    })
    await waitFor(() => {
      expect(lazyFetchInvitations).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText(/invitation cancelled/i)).toBeInTheDocument()
    const cancelledRow = within(invitationsTable)
      .getByText(/north\.pending@cauppo\.test/i)
      .closest('tr')

    expect(cancelledRow).not.toBeNull()
    expect(
      within(cancelledRow as HTMLTableRowElement).getByText(/^CANCELLED$/i),
    ).toBeInTheDocument()
  })
})
