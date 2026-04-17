import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import type {
  AuthRefreshSuccessResponse,
  AuthRole,
  AuthUserSummary,
  RolePayload,
} from '@/contracts/rest/auth.contract'
import { clearAuthSession, saveAuthSession } from '@/lib/auth-storage'
import { LoginPage } from '@/pages/auth/login-page'
import { ManagerOverviewPage } from '@/pages/manager/manager-overview-page'
import { OwnerOverviewPage } from '@/pages/owner/owner-overview-page'
import { AppShell, ManagerRouteShell, OwnerRouteShell } from '@/routes/route-shell'
import { baseApi } from '@/services/api/base-api'
import { type AuthState, authReducer } from '@/store/auth-slice'

const authApiMocks = vi.hoisted(() => ({
  useMyRolesQuery: vi.fn(),
  useLogoutMutation: vi.fn(() => [vi.fn(), { isLoading: false }] as const),
  useRefreshMutation: vi.fn(),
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

type Scenario = {
  currentRole: AuthRole
  currentContextName: string | null
  expectedTargetRole: 'MANAGER' | 'OWNER'
  expectedPath: '/manager/overview' | '/owner/overview'
  analyticsLabels: ReadonlyArray<RegExp>
  requiresScopeAwareCopy?: boolean
}

const routeObjects = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        path: 'manager',
        element: <ManagerRouteShell />,
        children: [
          {
            path: 'overview',
            element: <ManagerOverviewPage />,
          },
        ],
      },
      {
        path: 'owner',
        element: <OwnerRouteShell />,
        children: [
          {
            path: 'overview',
            element: <OwnerOverviewPage />,
          },
        ],
      },
    ],
  },
] satisfies Array<{ path: string; element: ReactElement; children?: unknown[] }>

const scenarios: ReadonlyArray<Scenario> = [
  {
    currentRole: 'CUSTOMER',
    currentContextName: null,
    expectedTargetRole: 'MANAGER',
    expectedPath: '/manager/overview',
    analyticsLabels: [/^overview$/i, /^revenue$/i],
  },
  {
    currentRole: 'CUSTOMER',
    currentContextName: null,
    expectedTargetRole: 'OWNER',
    expectedPath: '/owner/overview',
    analyticsLabels: [/^total revenue$/i, /^total orders$/i],
  },
  {
    currentRole: 'MANAGER',
    currentContextName: 'Downtown Kitchen',
    expectedTargetRole: 'OWNER',
    expectedPath: '/owner/overview',
    analyticsLabels: [/^total revenue$/i, /^total orders$/i],
    requiresScopeAwareCopy: true,
  },
  {
    currentRole: 'OWNER',
    currentContextName: 'Cauppo Group',
    expectedTargetRole: 'MANAGER',
    expectedPath: '/manager/overview',
    analyticsLabels: [/^overview$/i, /^revenue$/i],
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
    role,
    contextId: contextName ? `${role.toLowerCase()}-context` : null,
    contextName,
  }
}

function createAuthState(role: AuthRole, contextName: string | null): AuthState {
  return {
    token: `access-token-for-${role.toLowerCase()}`,
    refreshToken: `refresh-token-for-${role.toLowerCase()}`,
    tempToken: null,
    roles: [createRole(role, contextName)],
    user: createUser(role),
    isInitialized: true,
  }
}

function persistAuthSession(authState: AuthState) {
  clearAuthSession()

  if (!authState.token || !authState.refreshToken || !authState.user) {
    return
  }

  saveAuthSession({
    refreshToken: authState.refreshToken,
    roles: authState.roles,
    user: authState.user,
  })
}

function renderProtectedRoute(initialEntry: Scenario['expectedPath'], authState: AuthState) {
  persistAuthSession(authState)

  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: authState,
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
    router,
    ...view,
  }
}

describe('wrong-role protected routes', () => {
  beforeEach(() => {
    const refreshResult: AuthRefreshSuccessResponse = {
      accessToken: 'restored-wrong-role-access-token',
      refreshToken: 'restored-wrong-role-refresh-token',
      expiresIn: 900,
      tokenType: 'Bearer',
    }

    authApiMocks.useMyRolesQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isError: false,
    })
    authApiMocks.useLogoutMutation.mockReturnValue([vi.fn(), { isLoading: false }])
    authApiMocks.useRefreshMutation.mockReturnValue([
      vi.fn(() => ({
        unwrap: () => Promise.resolve(refreshResult),
      })),
      { isLoading: false },
    ])
  })

  afterEach(() => {
    cleanup()
    clearAuthSession()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('renders a forbidden state for authenticated sessions with the wrong role without exposing protected analytics content', async () => {
    const failures: string[] = []

    for (const scenario of scenarios) {
      const authState = createAuthState(scenario.currentRole, scenario.currentContextName)
      const { router, unmount } = renderProtectedRoute(scenario.expectedPath, authState)

      try {
        await waitFor(() => {
          expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument()
        })
      } catch {
        failures.push(
          `${scenario.currentRole} -> ${scenario.expectedPath} did not render the forbidden shell`,
        )
      }

      try {
        await waitFor(() => {
          expect(router.state.location.pathname).toBe(scenario.expectedPath)
        })
      } catch {
        failures.push(
          `${scenario.currentRole} -> ${scenario.expectedPath} redirected to ${router.state.location.pathname}`,
        )
      }

      const forbiddenCopy = document.body.textContent ?? ''
      if (!new RegExp(scenario.currentRole, 'i').test(forbiddenCopy)) {
        failures.push(
          `${scenario.currentRole} -> ${scenario.expectedPath} missing current-role guidance in forbidden copy`,
        )
      }

      if (!new RegExp(scenario.expectedTargetRole, 'i').test(forbiddenCopy)) {
        failures.push(
          `${scenario.currentRole} -> ${scenario.expectedPath} missing target-role guidance in forbidden copy`,
        )
      }

      if (
        scenario.requiresScopeAwareCopy &&
        !/(scope|context|organization|restaurant)/i.test(forbiddenCopy)
      ) {
        failures.push(
          `${scenario.currentRole} -> ${scenario.expectedPath} missing scope-aware forbidden messaging`,
        )
      }

      for (const analyticsLabel of scenario.analyticsLabels) {
        if (screen.queryByText(analyticsLabel)) {
          failures.push(
            `${scenario.currentRole} -> ${scenario.expectedPath} exposed analytics content matching ${analyticsLabel}`,
          )
        }
      }

      if (router.state.location.pathname === '/login') {
        failures.push(
          `${scenario.currentRole} -> ${scenario.expectedPath} incorrectly redirected to /login`,
        )
      }

      unmount()
    }

    expect(failures).toEqual([])
  })
})
