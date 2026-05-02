import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RolePayload } from '@/contracts/rest/auth.contract'
import type {
  AcceptedInvitationResponse,
  InvitationValidationResponse,
} from '@/contracts/rest/invitations.contract'
import { InvitationLandingPage } from '@/pages/invitations/invitation-landing-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer, setAuthenticatedSession } from '@/store/auth-slice'

const authSessionMocks = vi.hoisted(() => ({
  useAuthSession: vi.fn(),
}))

const authApiMocks = vi.hoisted(() => ({
  useLazyMyRolesQuery: vi.fn(),
}))

const invitationApiMocks = vi.hoisted(() => ({
  useAcceptInvitationMutation: vi.fn(),
  useValidateInvitationQuery: vi.fn(),
}))

vi.mock('@/app/providers/auth-session-provider', () => ({
  AuthSessionProvider: ({ children }: { children: ReactNode }) => children,
  useAuthSession: authSessionMocks.useAuthSession,
}))

vi.mock('@/services/api/auth-api', async () => {
  const actual = await vi.importActual('@/services/api/auth-api')

  return {
    ...actual,
    useLazyMyRolesQuery: authApiMocks.useLazyMyRolesQuery,
  }
})

vi.mock('@/services/api/invitations-api', async () => {
  const actual = await vi.importActual('@/services/api/invitations-api')

  return {
    ...actual,
    useAcceptInvitationMutation: invitationApiMocks.useAcceptInvitationMutation,
    useValidateInvitationQuery: invitationApiMocks.useValidateInvitationQuery,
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

const customerRole: RolePayload = {
  roleId: 'role-customer-1',
  role: 'CUSTOMER',
  contextId: null,
  contextName: null,
  contextType: null,
}

const managerRole: RolePayload = {
  roleId: 'role-manager-1',
  role: 'MANAGER',
  contextId: 'rest-1',
  contextName: 'North Star Bistro',
  contextType: 'RESTAURANT',
}

const validInvitation: InvitationValidationResponse = {
  isValid: true,
  status: 'PENDING',
  email: 'manager.invited@cauppo.test',
  name: 'Mira Manager',
  role: 'MANAGER',
  contextId: 'rest-1',
  invitedBy: 'owner-1',
  invitedByName: 'Test Owner',
  expiresAt: '2026-05-05T10:00:00.000Z',
  userExists: false,
}

const cancelledInvitation: InvitationValidationResponse = {
  ...validInvitation,
  isValid: false,
  status: 'CANCELLED',
  message: 'This invitation was cancelled. Ask the restaurant owner to send a new invitation.',
  recoveryAction: 'REQUEST_NEW_INVITATION',
}

const acceptedInvitation: AcceptedInvitationResponse = {
  message: 'Invitation accepted successfully',
  user: {
    id: 'user-1',
    name: validInvitation.name,
    email: validInvitation.email,
    username: 'mira_manager',
  },
  role: {
    roleId: managerRole.roleId,
    role: 'MANAGER',
    contextId: managerRole.contextId ?? 'rest-1',
    contextName: managerRole.contextName ?? 'North Star Bistro',
  },
  isNewUser: true,
  continuation: {
    authority: 'USER_SERVICE',
    nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
  },
}

let acceptInvitation: ReturnType<typeof vi.fn>
let loadRoles: ReturnType<typeof vi.fn>

function createStore(authenticatedUserEmail: string | null = null) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })

  if (authenticatedUserEmail) {
    store.dispatch(
      setAuthenticatedSession({
        tokenSet: {
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
          idToken: 'id-token',
          tokenType: 'Bearer',
          scope: 'openid profile email offline_access',
          accessTokenExpiresAt: '2026-05-05T10:30:00.000Z',
        },
        binding: {
          issuer: 'https://auth.cauppo.test',
          subject: 'user-1',
          sid: 'sid',
          clientId: 'client-id',
          authTime: '2026-05-05T09:30:00.000Z',
          sessionExpiresAt: '2026-05-05T12:30:00.000Z',
          refreshExpiresAt: '2026-05-06T09:30:00.000Z',
        },
        user: {
          id: 'user-1',
          name: 'Mira Manager',
          email: authenticatedUserEmail,
          username: 'mira_manager',
        },
      }),
    )
  }

  return store
}

function LocationStateProbe() {
  const location = useLocation()

  return <pre>{JSON.stringify(location.state)}</pre>
}

function renderInvitationRoute(
  initialPath = '/invitation/token-123',
  authenticatedUserEmail: string | null = null,
) {
  return render(
    <Provider store={createStore(authenticatedUserEmail)}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path='/invitation/:token' element={<InvitationLandingPage />} />
          <Route path='/register' element={<LocationStateProbe />} />
          <Route path='/role-picker' element={<h1>Role picker</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

function installAuthSessionMock(isAuthenticated: boolean) {
  authSessionMocks.useAuthSession.mockReturnValue({
    accessToken: isAuthenticated ? 'access-token' : null,
    activeRole: null,
    authEntry: { status: 'idle' },
    binding: isAuthenticated ? { sid: 'sid', clientId: 'client-id' } : null,
    clearRecoveryNotice: vi.fn(),
    idToken: isAuthenticated ? 'id-token' : null,
    roles: isAuthenticated ? [customerRole] : [],
    recovery: null,
    tokenSet: isAuthenticated
      ? { accessToken: 'access-token', refreshToken: 'refresh-token' }
      : null,
    userName: isAuthenticated ? 'Mira Manager' : null,
    isAuthEntryPending: false,
    isInitialized: true,
    isAuthenticated,
    isRoleReady: false,
    postAuthResolution: {
      state: isAuthenticated ? 'role-picker' : 'signed-out',
      destination: isAuthenticated ? '/role-picker' : null,
      selectedRole: null,
      roles: isAuthenticated ? [customerRole, managerRole] : [],
    },
    primaryRoleLabel: isAuthenticated ? 'Mira Manager' : 'Guest Session',
    hasRole: vi.fn(() => false),
  })
}

beforeEach(() => {
  acceptInvitation = vi.fn(() => ({
    unwrap: () => Promise.resolve(acceptedInvitation),
  }))
  loadRoles = vi.fn(() => ({
    unwrap: () =>
      Promise.resolve({
        userId: acceptedInvitation.user.id,
        email: acceptedInvitation.user.email,
        currentRole: customerRole,
        roles: [
          { ...customerRole, isActive: true, createdAt: '2026-04-01T00:00:00.000Z' },
          { ...managerRole, isActive: true, createdAt: '2026-04-28T00:00:00.000Z' },
        ],
      }),
  }))
  invitationApiMocks.useAcceptInvitationMutation.mockImplementation(() => [
    acceptInvitation,
    { isLoading: false },
  ])
  authApiMocks.useLazyMyRolesQuery.mockImplementation(() => [loadRoles])
  invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
    data: validInvitation,
    error: undefined,
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }))
  installAuthSessionMock(false)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('manager invitation landing route', () => {
  it('shows a valid public manager invitation and preserves create-account continuation state', async () => {
    const user = userEvent.setup()

    renderInvitationRoute()

    expect(screen.getByRole('heading', { name: /manager invitation/i })).toBeInTheDocument()
    expect(screen.getByText(validInvitation.email)).toBeInTheDocument()
    expect(screen.getByText('Test Owner')).toBeInTheDocument()
    expect(screen.queryByText('owner-1')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /sign in to accept/i })).toHaveAttribute(
      'href',
      '/login',
    )

    await user.click(screen.getByRole('link', { name: /create account/i }))

    expect(await screen.findByText(/"returnToPath":"\/invitation\/token-123"/)).toBeInTheDocument()
  })

  it('renders recoverable cancelled invitation state from validation', () => {
    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: cancelledInvitation,
      error: undefined,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    }))

    renderInvitationRoute()

    expect(screen.getByText(/invitation cancelled/i)).toBeInTheDocument()
    expect(
      screen.getByText(/ask the restaurant owner to send a new invitation/i),
    ).toBeInTheDocument()
  })

  it('accepts the invitation and sends the user through authoritative role resolution', async () => {
    const user = userEvent.setup()

    installAuthSessionMock(true)
    renderInvitationRoute('/invitation/token-123', validInvitation.email)

    await user.click(screen.getByRole('button', { name: /accept manager invitation/i }))

    await waitFor(() => {
      expect(acceptInvitation).toHaveBeenCalledWith({ token: 'token-123' })
      expect(loadRoles).toHaveBeenCalledTimes(1)
    })
    expect(await screen.findByRole('heading', { name: 'Role picker' })).toBeInTheDocument()
  })

  it('shows mismatched-email guard copy without hiding the invitation context', async () => {
    installAuthSessionMock(true)
    renderInvitationRoute('/invitation/token-123', 'someone.else@cauppo.test')

    expect(
      await screen.findByText(/switching to the invited account/i),
    ).toBeInTheDocument()
    expect(screen.getByText(validInvitation.email)).toBeInTheDocument()
    expect(screen.getByText('Test Owner')).toBeInTheDocument()
  })
})
