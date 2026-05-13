import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import { LoginPage } from '@/pages/auth/login-page'
import { CustomerScannerPage } from '@/pages/customer/scanner-page'
import { CashierDashboardPage } from '@/pages/cashier/cashier-dashboard-page'
import { TablePage } from '@/pages/customer/table-page'
import { ManagerOverviewPage } from '@/pages/manager/manager-overview-page'
import { OwnerOverviewPage } from '@/pages/owner/owner-overview-page'
import {
  AppShell,
  CashierRouteShell,
  CustomerRouteShell,
  ManagerRouteShell,
  OwnerRouteShell,
} from '@/routes/route-shell'
import { baseApi } from '@/services/api/base-api'
import {
  authReducer,
  createInitialAuthEntryState,
  createInitialAuthRoutingState,
} from '@/store/auth-slice'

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

const protectedRoutes = [
  {
    path: '/scanner',
    protectedText: /scan your table qr/i,
  },
  {
    path: '/table/table-42/menu',
    protectedText: /browse menu only/i,
  },
  {
    path: '/cashier',
    protectedText: /cashier dashboard/i,
  },
  {
    path: '/manager/overview',
    protectedText: /^overview$/i,
  },
  {
    path: '/owner/overview',
    protectedText: /portfolio overview/i,
  },
] as const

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
        element: <CustomerRouteShell />,
        children: [
          {
            path: 'scanner',
            element: <CustomerScannerPage />,
          },
          {
            path: 'table/:tableId',
            element: <TablePage view='menu' />,
          },
          {
            path: 'table/:tableId/menu',
            element: <TablePage view='menu' />,
          },
          {
            path: 'table/:tableId/cart',
            element: <TablePage view='cart' />,
          },
        ],
      },
      {
        path: 'cashier',
        element: <CashierRouteShell />,
        children: [
          {
            index: true,
            element: <CashierDashboardPage />,
          },
        ],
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
]

function renderUnauthenticatedRoute(initialEntry: string) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: {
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
    router,
    ...view,
  }
}

describe('protected route redirects', () => {
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('redirects unauthenticated users to /login before protected customer, cashier, manager, or owner content renders', async () => {
    const failures: string[] = []

    for (const scenario of protectedRoutes) {
      cleanup()

      const { router, unmount } = renderUnauthenticatedRoute(scenario.path)

      expect(screen.queryByText(scenario.protectedText)).not.toBeInTheDocument()

      try {
        await waitFor(() => {
          expect(router.state.location.pathname).toBe('/login')
        })
      } catch {
        failures.push(`${scenario.path} stayed on ${router.state.location.pathname}`)
      }

      if (!screen.queryByRole('heading', { name: /welcome back/i })) {
        failures.push(`${scenario.path} did not render the login page`)
      }

      unmount()
    }

    expect(failures).toEqual([])
  })
})
