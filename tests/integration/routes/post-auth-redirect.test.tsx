import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import { HomePage } from '@/pages/home-page'
import { LoginPage } from '@/pages/auth/login-page'
import { RolePickerPage } from '@/pages/auth/role-picker-page'
import { AppShell, AuthRouteShell } from '@/routes/route-shell'
import { baseApi } from '@/services/api/base-api'
import {
  clearCredentials,
  authReducer,
  setCredentials,
  setTempToken,
  type RolePayload,
} from '@/store/auth-slice'
import type { AuthRole, AuthUserSummary } from '@/contracts/rest/auth.contract'

const authApiMocks = vi.hoisted(() => ({
  useLoginMutation: vi.fn(),
  useMyRolesQuery: vi.fn(),
  useSelectRoleMutation: vi.fn(),
}))

vi.mock('@/services/api/auth-api', async () => {
  const actual = await vi.importActual('@/services/api/auth-api')

  return {
    ...actual,
    useLoginMutation: authApiMocks.useLoginMutation,
    useMyRolesQuery: authApiMocks.useMyRolesQuery,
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
    contextName,
  }
}

function renderRoute(initialEntry: string, seedState: (store: ReturnType<typeof configureTestStore>) => void) {
  const store = configureTestStore()
  seedState(store)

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

function configureTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  })
}

describe('post-auth redirect behaviors', () => {
  beforeEach(() => {
    authApiMocks.useLoginMutation.mockReturnValue([vi.fn(), { isLoading: false }])
    authApiMocks.useMyRolesQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isError: false,
    })
    authApiMocks.useSelectRoleMutation.mockReturnValue([vi.fn(), { isLoading: false }])
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('does not land a single-role authenticated customer on /role-picker when navigating to /', async () => {
    const customerRole = createRole('CUSTOMER')
    const { router } = renderRoute('/', (store) => {
      store.dispatch(clearCredentials())
      store.dispatch(
        setCredentials({
          token: 'customer-access-token',
          roles: [customerRole],
          user: createUser('CUSTOMER'),
        }),
      )
    })

    expect(
      await screen.findByRole('heading', { name: /scan a table qr to continue/i }),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/')
    })

    expect(screen.queryByRole('heading', { name: /choose your role/i })).not.toBeInTheDocument()
  })

  it('keeps a multi-role temp-token session on /role-picker', async () => {
    const roles = [
      createRole('CUSTOMER', 0),
      createRole('MANAGER', 1, 'Downtown Kitchen'),
    ]
    const { router } = renderRoute('/role-picker', (store) => {
      store.dispatch(clearCredentials())
      store.dispatch(
        setTempToken({
          tempToken: 'temp-role-token',
          roles,
          user: createUser('CUSTOMER'),
        }),
      )
    })

    expect(
      await screen.findByRole('heading', { name: /choose your role/i }),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/role-picker')
    })

    expect(screen.queryByRole('heading', { name: /welcome to cauppo/i })).not.toBeInTheDocument()
  })

  it('redirects direct /role-picker navigation without a temp token to /login', async () => {
    const { router } = renderRoute('/role-picker', (store) => {
      store.dispatch(clearCredentials())
    })

    expect(
      await screen.findByRole('heading', { name: /welcome to cauppo/i }),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    expect(screen.queryByRole('heading', { name: /choose your role/i })).not.toBeInTheDocument()
  })

  it('shows access-lost state when tempToken is present but no roles are available', async () => {
    const { router } = renderRoute('/role-picker', (store) => {
      store.dispatch(clearCredentials())
      store.dispatch(
        setTempToken({
          tempToken: 'temp-token',
          roles: [],
          user: createUser('CUSTOMER'),
        }),
      )
    })

    expect(
      await screen.findByRole('heading', { name: /choose your role/i }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(/no active roles assigned\. contact your administrator\./i),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/role-picker')
    })

    expect(
      screen.queryByRole('button', { name: /select customer role/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /welcome to cauppo/i })).not.toBeInTheDocument()
  })

  it('redirects to /login with a session-expired notice when tempToken expires during role selection', async () => {
    authApiMocks.useMyRolesQuery.mockReturnValue({
      data: undefined,
      error: {
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Your session expired, please sign in again.',
      },
      isError: true,
    })

    const roles = [
      createRole('CUSTOMER', 0),
      createRole('MANAGER', 1, 'Downtown Kitchen'),
    ]

    const { router } = renderRoute('/role-picker', (store) => {
      store.dispatch(clearCredentials())
      store.dispatch(
        setTempToken({
          tempToken: 'expired-temp-token',
          roles,
          user: createUser('CUSTOMER'),
        }),
      )
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    expect(
      screen.getByText(/your session expired, please sign in again\./i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /choose your role/i })).not.toBeInTheDocument()
  })

  it('allows an authenticated user to stay on /login instead of being redirected away', async () => {
    const customerRole = createRole('CUSTOMER')
    const { router } = renderRoute('/login', (store) => {
      store.dispatch(clearCredentials())
      store.dispatch(
        setCredentials({
          token: 'customer-access-token',
          roles: [customerRole],
          user: createUser('CUSTOMER'),
        }),
      )
    })

    expect(
      await screen.findByRole('heading', { name: /welcome to cauppo/i }),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })
  })
})