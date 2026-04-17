import { configureStore } from '@reduxjs/toolkit'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import type {
  AuthRefreshSuccessResponse,
  AuthRole,
  AuthUserSummary,
} from '@/contracts/rest/auth.contract'
import { clearAuthSession, saveAuthSession } from '@/lib/auth-storage'
import { LoginPage } from '@/pages/auth/login-page'
import { RolePickerPage } from '@/pages/auth/role-picker-page'
import { HomePage } from '@/pages/home-page'
import { AppShell, AuthRouteShell } from '@/routes/route-shell'
import { baseApi } from '@/services/api/base-api'
import {
  type AuthState,
  type RolePayload,
  authReducer,
  clearCredentials,
  setCredentials,
  setTempToken,
} from '@/store/auth-slice'

const authApiMocks = vi.hoisted(() => ({
  useLoginMutation: vi.fn(),
  useMyRolesQuery: vi.fn(),
  useRefreshMutation: vi.fn(),
  useSelectRoleMutation: vi.fn(),
}))

vi.mock('@/services/api/auth-api', async () => {
  const actual = await vi.importActual('@/services/api/auth-api')

  return {
    ...actual,
    useLoginMutation: authApiMocks.useLoginMutation,
    useMyRolesQuery: authApiMocks.useMyRolesQuery,
    useRefreshMutation: authApiMocks.useRefreshMutation,
    useSelectRoleMutation: authApiMocks.useSelectRoleMutation,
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

const routeObjects = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        element: <AuthRouteShell />,
        children: [
          {
            path: 'login',
            element: <LoginPage />,
          },
          {
            path: 'role-picker',
            element: <RolePickerPage />,
          },
        ],
      },
    ],
  },
]

function createUser(role: AuthRole): AuthUserSummary {
  return {
    id: `user-${role.toLowerCase()}`,
    name: `${role} User`,
    email: `${role.toLowerCase()}@cauppo.test`,
    username: `${role.toLowerCase()}_user`,
  }
}

function createRole(role: AuthRole, index = 0, contextName: string | null = null): RolePayload {
  return {
    roleId: `${role.toLowerCase()}-${index + 1}`,
    role,
    contextId: contextName ? `${role.toLowerCase()}-context-${index + 1}` : null,
    contextType: contextName ? 'RESTAURANT' : null,
    contextName,
  }
}

function createAuthState(role: AuthRole, contextName: string | null = null): AuthState {
  return {
    token: `access-token-for-${role.toLowerCase()}`,
    refreshToken: `refresh-token-for-${role.toLowerCase()}`,
    tempToken: null,
    roles: [createRole(role, 0, contextName)],
    user: createUser(role),
    isInitialized: true,
  }
}

function createAnonymousAuthState(): AuthState {
  return {
    token: null,
    refreshToken: null,
    tempToken: null,
    roles: [],
    user: null,
    isInitialized: true,
  }
}

function persistAuthSession(authState?: AuthState) {
  clearAuthSession()

  if (!authState?.token || !authState.refreshToken || !authState.user) {
    return
  }

  saveAuthSession({
    refreshToken: authState.refreshToken,
    roles: authState.roles,
    user: authState.user,
  })
}

function renderRoute(initialEntry: string, authState = createAnonymousAuthState()) {
  persistAuthSession(authState)

  const store = configureTestStore(authState)

  const router = createMemoryRouter(routeObjects, {
    initialEntries: [initialEntry],
  })

  const view = render(
    <Provider store={store}>
      <AuthSessionProvider>
        <RouterProvider router={router} />
      </AuthSessionProvider>
    </Provider>,
  )

  return {
    router,
    store,
    ...view,
  }
}

async function renderTempTokenRoute({
  roles,
  tempToken,
  user = createUser('CUSTOMER'),
}: {
  roles: RolePayload[]
  tempToken: string
  user?: AuthUserSummary
}) {
  const renderedRoute = renderRoute('/login')

  await act(async () => {
    renderedRoute.store.dispatch(
      setTempToken({
        tempToken,
        roles,
        user,
      }),
    )
    await renderedRoute.router.navigate('/role-picker')
  })

  return renderedRoute
}

function configureTestStore(preloadedAuthState: AuthState) {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: preloadedAuthState,
    },
  })
}

describe('post-auth redirect behaviors', () => {
  beforeEach(() => {
    const refreshResult: AuthRefreshSuccessResponse = {
      accessToken: 'restored-customer-access-token',
      refreshToken: 'restored-customer-refresh-token',
      expiresIn: 900,
      tokenType: 'Bearer',
    }

    authApiMocks.useLoginMutation.mockReturnValue([vi.fn(), { isLoading: false }])
    authApiMocks.useMyRolesQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isError: false,
    })
    authApiMocks.useRefreshMutation.mockReturnValue([
      vi.fn(() => ({
        unwrap: () => Promise.resolve(refreshResult),
      })),
      { isLoading: false },
    ])
    authApiMocks.useSelectRoleMutation.mockReturnValue([vi.fn(), { isLoading: false }])
  })

  afterEach(() => {
    cleanup()
    clearAuthSession()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('does not land a single-role authenticated customer on /role-picker when navigating to /', async () => {
    const { router } = renderRoute('/', createAuthState('CUSTOMER'))

    expect(
      await screen.findByRole('heading', { name: /scan a table qr to continue/i }),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/')
    })

    expect(screen.queryByRole('heading', { name: /choose your role/i })).not.toBeInTheDocument()
  })

  it('keeps a multi-role temp-token session on /role-picker', async () => {
    const roles = [createRole('CUSTOMER', 0), createRole('MANAGER', 1, 'Downtown Kitchen')]
    const { router } = await renderTempTokenRoute({
      roles,
      tempToken: 'temp-role-token',
    })

    expect(await screen.findByRole('heading', { name: /choose your role/i })).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/role-picker')
    })

    expect(screen.queryByRole('heading', { name: /welcome to cauppo/i })).not.toBeInTheDocument()
  })

  it('redirects direct /role-picker navigation without a temp token to /login', async () => {
    const { router } = renderRoute('/role-picker')

    expect(await screen.findByRole('heading', { name: /welcome to cauppo/i })).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    expect(screen.queryByRole('heading', { name: /choose your role/i })).not.toBeInTheDocument()
  })

  it('shows access-lost state when tempToken is present but no roles are available', async () => {
    const { router } = await renderTempTokenRoute({
      roles: [],
      tempToken: 'temp-token',
    })

    expect(await screen.findByRole('heading', { name: /choose your role/i })).toBeInTheDocument()

    expect(
      screen.getByText(/no active roles assigned\. contact your administrator\./i),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/role-picker')
    })

    expect(screen.queryByRole('button', { name: /select customer role/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /welcome to cauppo/i })).not.toBeInTheDocument()
  })

  it('redirects to /login with a session-expired notice when tempToken expires during role selection', async () => {
    authApiMocks.useSelectRoleMutation.mockReturnValue([
      vi.fn(() => ({
        unwrap: () =>
          Promise.reject({
            status: 401,
            code: 'UNAUTHORIZED',
            message: 'Your session expired, please sign in again.',
          }),
      })),
      { isLoading: false },
    ])

    const roles = [createRole('CUSTOMER', 0), createRole('MANAGER', 1, 'Downtown Kitchen')]

    const { router } = await renderTempTokenRoute({
      roles,
      tempToken: 'expired-temp-token',
    })

    fireEvent.click(screen.getByRole('button', { name: /continue/i }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    expect(screen.getByText(/your session expired, please sign in again\./i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /choose your role/i })).not.toBeInTheDocument()
  })

  it('redirects an authenticated user away from /login to their primary home route', async () => {
    const { router } = renderRoute('/login', createAuthState('CUSTOMER'))

    expect(
      await screen.findByRole('heading', { name: /scan a table qr to continue/i }),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/')
    })

    expect(screen.queryByRole('heading', { name: /welcome to cauppo/i })).not.toBeInTheDocument()
  })
})
