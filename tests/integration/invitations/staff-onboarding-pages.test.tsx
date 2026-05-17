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
  DeclinedInvitationResponse,
  InvitationValidationResponse,
} from '@/contracts/rest/invitations.contract'
import { StaffInvitationLandingPage } from '@/pages/invitations/staff-invitation-landing-page'
import { StaffOnboardingExistingPage } from '@/pages/invitations/staff-onboarding-existing-page'
import { StaffOnboardingNewPage } from '@/pages/invitations/staff-onboarding-new-page'
import { StaffProfileCompletionPage } from '@/pages/invitations/staff-profile-completion-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'

const authSessionMocks = vi.hoisted(() => ({
  useAuthSession: vi.fn(),
}))

const authApiMocks = vi.hoisted(() => ({
  useLazyMyRolesQuery: vi.fn(),
}))

const invitationApiMocks = vi.hoisted(() => ({
  useAcceptInvitationMutation: vi.fn(),
  useDeclineInvitationMutation: vi.fn(),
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
    useDeclineInvitationMutation: invitationApiMocks.useDeclineInvitationMutation,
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

const waiterRole: RolePayload = {
  roleId: 'role-waiter-1',
  role: 'WAITER',
  contextId: 'rest-1',
  contextName: 'North Star Bistro',
  contextType: 'RESTAURANT',
}

const newUserInvitation: InvitationValidationResponse = {
  isValid: true,
  status: 'PENDING',
  email: 'casey.waiter@cauppo.test',
  name: 'Casey Waiter',
  role: 'WAITER',
  contextId: 'rest-1',
  contextName: 'North Star Bistro',
  invitedBy: 'manager-1',
  expiresAt: '2026-05-05T10:00:00.000Z',
  userExists: false,
}

const existingUserInvitation: InvitationValidationResponse = {
  ...newUserInvitation,
  userExists: true,
}

const unnamedContextInvitation: InvitationValidationResponse = {
  ...newUserInvitation,
  contextId: 'rest-secret-opaque-123',
  contextName: null,
}

const expiredInvitation: InvitationValidationResponse = {
  ...existingUserInvitation,
  isValid: false,
  status: 'EXPIRED',
  message: 'This invitation expired after the seven-day window. Ask the restaurant to resend it.',
  recoveryAction: 'REQUEST_NEW_INVITATION',
}

const acceptedInvitation: AcceptedInvitationResponse = {
  message: 'Invitation accepted successfully',
  user: {
    id: 'user-1',
    name: existingUserInvitation.name,
    email: existingUserInvitation.email,
    username: 'casey_waiter',
  },
  role: {
    roleId: waiterRole.roleId,
    role: waiterRole.role,
    contextId: waiterRole.contextId ?? 'rest-1',
    contextName: waiterRole.contextName ?? 'North Star Bistro',
  },
  isNewUser: false,
  continuation: {
    authority: 'USER_SERVICE',
    nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
  },
}

const declinedInvitation: DeclinedInvitationResponse = {
  message: 'Invitation declined successfully',
  status: 'DECLINED',
}

let acceptInvitation: ReturnType<typeof vi.fn>
let declineInvitation: ReturnType<typeof vi.fn>
let loadRoles: ReturnType<typeof vi.fn>

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

function LocationStateProbe() {
  const location = useLocation()

  return (
    <pre>
      {JSON.stringify({
        pathname: location.pathname,
        state: location.state,
      })}
    </pre>
  )
}

function renderInvitationRoutes(
  initialEntry:
    | string
    | {
        pathname: string
        state?: unknown
      } = '/invitation/token-123',
) {
  return render(
    <Provider store={createStore()}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path='/invitation/:token' element={<StaffInvitationLandingPage />} />
          <Route path='/invitation/:token/register' element={<StaffOnboardingNewPage />} />
          <Route path='/invitation/:token/accept' element={<StaffOnboardingExistingPage />} />
          <Route path='/onboarding/staff-profile' element={<StaffProfileCompletionPage />} />
          <Route path='/register' element={<LocationStateProbe />} />
          <Route path='/login' element={<LocationStateProbe />} />
          <Route path='/role-picker' element={<h1>Role picker</h1>} />
          <Route path='/waiter' element={<h1>Waiter workspace</h1>} />
          <Route path='/' element={<h1>Home</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

function installAuthSessionMock({
  isAuthenticated,
  postAuthResolution = {
    state: 'signed-out',
    destination: null,
    selectedRole: null,
    roles: [],
  },
  roles = [],
  userName = null,
}: {
  isAuthenticated: boolean
  postAuthResolution?: {
    destination: string | null
    roles: RolePayload[]
    selectedRole: string | null
    state: 'direct-land' | 'loading' | 'role-picker' | 'signed-out'
  }
  roles?: RolePayload[]
  userName?: string | null
}) {
  authSessionMocks.useAuthSession.mockReturnValue({
    accessToken: isAuthenticated ? 'access-token' : null,
    activeRole: null,
    authEntry: { status: 'idle' },
    binding: isAuthenticated ? { sid: 'sid', clientId: 'client-id' } : null,
    clearRecoveryNotice: vi.fn(),
    hasRole: vi.fn(() => false),
    idToken: isAuthenticated ? 'id-token' : null,
    isAuthenticated,
    isAuthEntryPending: false,
    isInitialized: true,
    isRoleReady: false,
    postAuthResolution,
    primaryRoleLabel: isAuthenticated ? (userName ?? 'Authenticated User') : 'Guest Session',
    recovery: null,
    roles,
    tokenSet: isAuthenticated
      ? { accessToken: 'access-token', refreshToken: 'refresh-token' }
      : null,
    userName,
  })
}

beforeEach(() => {
  acceptInvitation = vi.fn(() => ({
    unwrap: () => Promise.resolve(acceptedInvitation),
  }))
  declineInvitation = vi.fn(() => ({
    unwrap: () => Promise.resolve(declinedInvitation),
  }))
  loadRoles = vi.fn(() => ({
    unwrap: () =>
      Promise.resolve({
        userId: acceptedInvitation.user.id,
        email: acceptedInvitation.user.email,
        currentRole: customerRole,
        roles: [
          { ...customerRole, isActive: true, createdAt: '2026-04-01T00:00:00.000Z' },
          { ...waiterRole, isActive: true, createdAt: '2026-04-28T00:00:00.000Z' },
        ],
      }),
  }))

  invitationApiMocks.useAcceptInvitationMutation.mockImplementation(() => [
    acceptInvitation,
    { isLoading: false },
  ])
  invitationApiMocks.useDeclineInvitationMutation.mockImplementation(() => [
    declineInvitation,
    { isLoading: false },
  ])
  invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
    data: newUserInvitation,
    error: undefined,
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }))
  authApiMocks.useLazyMyRolesQuery.mockImplementation(() => [loadRoles])
  installAuthSessionMock({ isAuthenticated: false })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('staff onboarding pages', () => {
  it('shows the invitation validation shell while the landing page is still checking the token', () => {
    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: undefined,
      error: undefined,
      isError: false,
      isLoading: true,
      refetch: vi.fn(),
    }))

    renderInvitationRoutes('/invitation/token-123')

    expect(screen.getByRole('heading', { name: /checking invitation/i })).toBeInTheDocument()
    expect(
      screen.getByText(
        /cauppo is checking the invitation token before showing the correct onboarding path/i,
      ),
    ).toBeInTheDocument()
  })

  it('preserves the shared registration continuation state from the invitation landing page', async () => {
    const user = userEvent.setup()

    renderInvitationRoutes('/invitation/token-123')

    expect(screen.getByRole('heading', { name: /staff invitation/i })).toBeInTheDocument()
    expect(screen.getByText(newUserInvitation.email)).toBeInTheDocument()
    expect(screen.getByText(newUserInvitation.contextName)).toBeInTheDocument()
    expect(screen.queryByText(newUserInvitation.contextId)).not.toBeInTheDocument()
    expect(
      screen
        .getAllByRole('link')
        .map((link) => ({ href: link.getAttribute('href'), name: link.textContent?.trim() }))
        .filter((link) => link.href === '/register' || link.href === '/login'),
    ).toMatchInlineSnapshot(`
      [
        {
          "href": "/register",
          "name": "Continue to registration",
        },
        {
          "href": "/login",
          "name": "I already have an account",
        },
      ]
    `)

    await user.click(screen.getByRole('link', { name: /continue to registration/i }))

    expect(
      await screen.findByText(/"returnToPath":"\/invitation\/token-123\/accept"/),
    ).toBeInTheDocument()
  })

  it('shows a safe restaurant fallback when the invitation context name is absent', () => {
    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: unnamedContextInvitation,
      error: undefined,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    }))

    renderInvitationRoutes('/invitation/token-123')

    expect(screen.getByText(/assigned restaurant/i)).toBeInTheDocument()
    expect(screen.queryByText(unnamedContextInvitation.contextId)).not.toBeInTheDocument()
  })

  it('renders the expired invitation recovery state without reviving the token locally', () => {
    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: expiredInvitation,
      error: undefined,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    }))

    renderInvitationRoutes('/invitation/token-123')

    expect(screen.getByText(expiredInvitation.email)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 5, name: /invitation expired/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/ask the restaurant to resend it/i)).toBeInTheDocument()
  })

  it('keeps the new-account onboarding page invitation-aware while redirecting to the shared register flow', async () => {
    const user = userEvent.setup()

    renderInvitationRoutes('/invitation/token-123/register')

    expect(screen.getByDisplayValue(newUserInvitation.email)).toHaveAttribute('readonly')
    expect(screen.getByText(/step 1 of 3/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        /the settled auth model keeps identity setup on cauppo’s standard registration path/i,
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /continue to registration/i }))

    expect(
      await screen.findByText(/"returnToPath":"\/invitation\/token-123\/accept"/),
    ).toBeInTheDocument()
  })

  it('accepts an existing-user invitation and keeps the next step under authoritative route resolution', async () => {
    const user = userEvent.setup()

    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: existingUserInvitation,
      error: undefined,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    }))
    installAuthSessionMock({
      isAuthenticated: true,
      postAuthResolution: {
        state: 'role-picker',
        destination: '/role-picker',
        selectedRole: null,
        roles: [customerRole, waiterRole],
      },
      roles: [customerRole],
      userName: 'Casey Waiter',
    })

    renderInvitationRoutes('/invitation/token-123/accept')

    await user.click(screen.getByRole('button', { name: /accept invitation/i }))

    await waitFor(() => {
      expect(acceptInvitation).toHaveBeenCalledWith({ token: 'token-123' })
      expect(loadRoles).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText(/role grant ready/i)).toBeInTheDocument()
    expect(screen.getByText(/authoritative continuation/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /optional profile setup/i })).toBeInTheDocument()
  })

  it('unblocks continue when the accepted invitation refresh resolves to multi-role role-picker before the shared session mock catches up', async () => {
    const user = userEvent.setup()

    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: existingUserInvitation,
      error: undefined,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    }))
    installAuthSessionMock({
      isAuthenticated: true,
      postAuthResolution: {
        state: 'loading',
        destination: null,
        selectedRole: null,
        roles: [customerRole],
      },
      roles: [customerRole],
      userName: 'Casey Waiter',
    })

    renderInvitationRoutes('/invitation/token-123/accept')

    await user.click(screen.getByRole('button', { name: /accept invitation/i }))

    await waitFor(() => {
      expect(loadRoles).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: /continue/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /continue/i }))

    expect(await screen.findByRole('heading', { name: /role picker/i })).toBeInTheDocument()
  })

  it('shows invitation conflict errors without hiding the invited email context', async () => {
    const user = userEvent.setup()

    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: existingUserInvitation,
      error: undefined,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    }))
    installAuthSessionMock({
      isAuthenticated: true,
      postAuthResolution: {
        state: 'direct-land',
        destination: '/waiter',
        selectedRole: null,
        roles: [customerRole, waiterRole],
      },
      roles: [customerRole],
      userName: 'Casey Waiter',
    })
    acceptInvitation.mockImplementation(() => ({
      unwrap: () =>
        Promise.reject({
          status: 409,
          code: 'INVITATION_CONFLICT',
          message: 'This invitation has already been accepted or replaced by a fresher invitation.',
        }),
    }))

    renderInvitationRoutes('/invitation/token-123/accept')

    await user.click(screen.getByRole('button', { name: /accept invitation/i }))

    expect(
      await screen.findByText(/already been accepted or replaced by a fresher invitation/i),
    ).toBeInTheDocument()
    expect(screen.getByText(existingUserInvitation.email)).toBeInTheDocument()
  })

  it('shows the degraded unavailable state when invitation validation cannot be prepared', () => {
    invitationApiMocks.useValidateInvitationQuery.mockImplementation(() => ({
      data: undefined,
      error: {
        status: 503,
        code: 'INVITATION_VALIDATION_UNAVAILABLE',
        message: 'Invitation validation is temporarily unavailable.',
      },
      isError: true,
      isLoading: false,
      refetch: vi.fn(),
    }))
    installAuthSessionMock({
      isAuthenticated: true,
      roles: [customerRole],
      userName: 'Casey Waiter',
    })

    renderInvitationRoutes('/invitation/token-123/accept')

    expect(
      screen.getByRole('heading', { level: 1, name: /invitation unavailable/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/cauppo could not prepare this acceptance flow/i)).toBeInTheDocument()
  })

  it('keeps profile completion optional and non-blocking after the invitation grant', async () => {
    const user = userEvent.setup()

    installAuthSessionMock({
      isAuthenticated: true,
      postAuthResolution: {
        state: 'direct-land',
        destination: '/waiter',
        selectedRole: null,
        roles: [customerRole, waiterRole],
      },
      roles: [customerRole, waiterRole],
      userName: 'Casey Waiter',
    })

    renderInvitationRoutes({
      pathname: '/onboarding/staff-profile',
      state: {
        continuationPath: '/waiter',
        grantedRole: 'WAITER',
        restaurantName: 'North Star Bistro',
      },
    })

    expect(screen.getByText(/recent invitation/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /continue to workspace/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /save preview/i }))

    expect(await screen.findByText(/preview saved/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        /task 5.5 still needs to connect these fields to the authoritative profile workflow/i,
      ),
    ).toBeInTheDocument()
  })
})
