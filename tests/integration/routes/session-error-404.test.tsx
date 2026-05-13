import { configureStore } from '@reduxjs/toolkit'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { Navigate, RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import { RecoverableErrorShell } from '@/components/state/error-shell'
import { NotFoundShell } from '@/components/state/not-found-shell'
import type {
  AuthMyRolesSuccessResponse,
  AuthRefreshSuccessResponse,
  AuthRole,
  AuthUserSummary,
  RolePayload,
} from '@/contracts/rest/auth.contract'
import { clearAuthSession, saveAuthSession } from '@/lib/auth-storage'
import { LoginPage } from '@/pages/auth/login-page'
import { TablePage } from '@/pages/customer/table-page'
import { AppShell, AuthRouteShell, CustomerRouteShell } from '@/routes/route-shell'
import { baseApi } from '@/services/api/base-api'
import {
  type AuthState,
  authReducer,
  clearCredentials,
  createInitialAuthEntryState,
  createInitialAuthRoutingState,
} from '@/store/auth-slice'

const authApiMocks = vi.hoisted(() => ({
  useLogoutMutation: vi.fn(() => [vi.fn(), { isLoading: false }] as const),
  useMyRolesQuery: vi.fn(),
  useRefreshMutation: vi.fn(),
}))

const routeMockState = vi.hoisted(() => ({
  tablePageMode: 'actual' as 'actual' | 'protected' | 'throw',
}))

vi.mock('@/services/api/auth-api', async () => {
  const actual = await vi.importActual('@/services/api/auth-api')

  return {
    ...actual,
    useLogoutMutation: authApiMocks.useLogoutMutation,
    useMyRolesQuery: authApiMocks.useMyRolesQuery,
    useRefreshMutation: authApiMocks.useRefreshMutation,
  }
})

vi.mock('@/pages/customer/table-page', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/pages/customer/table-page')>()
  const ActualTablePage = actual.TablePage

  return {
    ...actual,
    TablePage: ({ view }: { view: 'cart' | 'menu' }) => {
      if (routeMockState.tablePageMode === 'throw') {
        throw new Error('Simulated customer route outage')
      }

      if (routeMockState.tablePageMode === 'protected') {
        return (
          <section>
            <h1>Customer Table Experience</h1>
            <p>Stale protected table state</p>
          </section>
        )
      }

      return <ActualTablePage view={view} />
    },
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

const routeErrorElement = <RecoverableErrorShell />

const routeObjects = [
  {
    path: '/',
    element: <AppShell />,
    errorElement: routeErrorElement,
    children: [
      {
        element: <AuthRouteShell />,
        errorElement: routeErrorElement,
        children: [
          {
            path: 'login',
            element: <LoginPage />,
            errorElement: routeErrorElement,
          },
        ],
      },
      {
        element: <CustomerRouteShell />,
        errorElement: routeErrorElement,
        children: [
          {
            path: 'table/:tableId',
            element: <Navigate replace to='menu' />,
            errorElement: routeErrorElement,
          },
          {
            path: 'table/:tableId/menu',
            element: <TablePage view='menu' />,
            errorElement: routeErrorElement,
          },
          {
            path: 'table/:tableId/cart',
            element: <TablePage view='cart' />,
            errorElement: routeErrorElement,
          },
        ],
      },
      {
        path: '*',
        element: <NotFoundShell />,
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

function createRole(role: AuthRole, contextName: string | null): RolePayload {
  return {
    roleId: `${role.toLowerCase()}-role`,
    role: role,
    contextId: contextName ? `${role.toLowerCase()}-context` : null,
    contextType: contextName ? 'RESTAURANT' : null,
    contextName,
  }
}

function createAuthState(role: AuthRole, contextName: string | null): AuthState {
  const selectedRole = createRole(role, contextName)

  return {
    tokenSet: {
      accessToken: `access-token-for-${role.toLowerCase()}`,
      refreshToken: `refresh-token-for-${role.toLowerCase()}`,
      idToken: `id-token-for-${role.toLowerCase()}`,
      tokenType: 'Bearer',
      scope: 'openid profile email',
      accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    },
    binding: {
      clientId: 'test-client',
      issuer: 'https://zitadel.cauppo.test',
      sid: `sid-${role.toLowerCase()}`,
      subject: `user-${role.toLowerCase()}`,
      authTime: '2026-05-11T00:00:00.000Z',
      sessionExpiresAt: '2099-01-01T01:00:00.000Z',
      refreshExpiresAt: '2099-01-02T00:00:00.000Z',
    },
    roles: [selectedRole],
    activeRole: {
      activeRoleSessionRef: `active-role-session-ref-${role.toLowerCase()}`,
      sessionVersion: 1,
      selectedRole,
      createdAt: '2026-05-11T00:00:00.000Z',
      idleExpiresAt: '2099-01-01T01:00:00.000Z',
      absoluteExpiresAt: '2099-01-02T00:00:00.000Z',
    },
    user: createUser(role),
    entry: createInitialAuthEntryState(),
    recovery: null,
    routing: createInitialAuthRoutingState(),
    isInitialized: true,
  }
}

function createMyRolesResponse(
  role: AuthRole,
  contextName: string | null,
): AuthMyRolesSuccessResponse {
  const selectedRole = createRole(role, contextName)
  const user = createUser(role)

  return {
    userId: user.id,
    email: user.email,
    currentRole: selectedRole,
    roles: [
      {
        ...selectedRole,
        isActive: true,
        createdAt: '2026-04-02T00:00:00.000Z',
      },
    ],
  }
}

function persistAuthSession(authState?: AuthState) {
  clearAuthSession()

  if (!authState?.tokenSet || !authState.user) {
    return
  }

  saveAuthSession({
    tokenSet: authState.tokenSet,
    binding: authState.binding,
    roles: authState.roles,
    user: authState.user,
    activeRole: authState.activeRole,
  })
}

function renderRoute(initialEntry: string, authState?: AuthState) {
  persistAuthSession(authState)

  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: authState ?? {
        tokenSet: null,
        binding: null,
        roles: [],
        activeRole: null,
        user: null,
        entry: createInitialAuthEntryState(),
        recovery: null,
        routing: createInitialAuthRoutingState(),
        isInitialized: true,
      },
    },
  })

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
    store,
    router,
    ...view,
  }
}

describe('session expiry, recoverable error, and 404 route behaviors', () => {
  beforeEach(() => {
    const customerRolesResponse = createMyRolesResponse('CUSTOMER', null)
    const refreshResult: AuthRefreshSuccessResponse = {
      accessToken: 'restored-customer-access-token',
      refreshToken: 'restored-customer-refresh-token',
      expiresIn: 900,
      tokenType: 'Bearer',
    }

    routeMockState.tablePageMode = 'actual'
    authApiMocks.useLogoutMutation.mockReturnValue([vi.fn(), { isLoading: false }])
    authApiMocks.useRefreshMutation.mockReturnValue([
      vi.fn(() => ({
        unwrap: () => Promise.resolve(refreshResult),
      })),
      { isLoading: false },
    ])
    authApiMocks.useMyRolesQuery.mockImplementation((_arg, options) => {
      if (options?.skip) {
        return {
          data: undefined,
          error: undefined,
          isError: false,
        }
      }

      return {
        data: customerRolesResponse,
        error: undefined,
        isError: false,
      }
    })
  })

  afterEach(() => {
    cleanup()
    clearAuthSession()
    routeMockState.tablePageMode = 'actual'
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('clears stale protected route content and redirects to /login after a refresh failure clears credentials', async () => {
    routeMockState.tablePageMode = 'protected'

    const { router, store } = renderRoute('/table/table-42/menu', createAuthState('CUSTOMER', null))

    expect(
      await screen.findByRole('heading', { name: /customer table experience/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/stale protected table state/i)).toBeInTheDocument()

    await act(async () => {
      store.dispatch(clearCredentials())
      await router.navigate('/table/table-42/menu')
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(screen.queryByText(/stale protected table state/i)).not.toBeInTheDocument()
  })

  it('renders the shared 404 shell with a home recovery action for an unknown route', async () => {
    const { router } = renderRoute('/this-path-does-not-exist')

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/this-path-does-not-exist')
    })

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument()
    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /go home/i })).toBeInTheDocument()
  })

  it('shows a recoverable error shell for a failing customer route and redirects authenticated navigation away from /login', async () => {
    routeMockState.tablePageMode = 'throw'

    const { router } = renderRoute('/table/table-42/menu', createAuthState('CUSTOMER', null))

    expect(
      await screen.findByRole('heading', { name: /something went wrong/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/simulated customer route outage/i)).toBeInTheDocument()
    expect(screen.getByText(/recoverable route failure/i)).toBeInTheDocument()

    await act(async () => {
      await router.navigate('/login')
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/scanner')
    })

    expect(screen.queryByRole('heading', { name: /welcome back/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/simulated customer route outage/i)).not.toBeInTheDocument()
  })
})
