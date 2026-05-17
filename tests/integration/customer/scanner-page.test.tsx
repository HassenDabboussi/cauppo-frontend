import { configureStore } from '@reduxjs/toolkit'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import { CustomerScannerPage } from '@/pages/customer/scanner-page'
import { TablePage } from '@/pages/customer/table-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer, setActiveRole, setAuthenticatedSession } from '@/store/auth-slice'
import { writeCustomerActiveWorkspace } from '@/lib/customer-active-workspace'

const qrDecoderMocks = vi.hoisted(() => ({
  detectQrCodeFromVideoFrame: vi.fn(),
}))

vi.mock('@/lib/qr-decoder', () => ({
  detectQrCodeFromVideoFrame: qrDecoderMocks.detectQrCodeFromVideoFrame,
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

const routeObjects = [
  {
    path: '/',
    children: [
      {
        path: 'scanner',
        element: <CustomerScannerPage />,
      },
      {
        path: 'profile',
        element: <h1>Customer Hub</h1>,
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
]

const mediaStream = {
  getTracks: () => [
    {
      stop: vi.fn(),
    },
  ],
} as unknown as MediaStream

const originalPlay = HTMLMediaElement.prototype.play
const originalReadyStateDescriptor = Object.getOwnPropertyDescriptor(
  HTMLVideoElement.prototype,
  'readyState',
)
const originalVideoWidthDescriptor = Object.getOwnPropertyDescriptor(
  HTMLVideoElement.prototype,
  'videoWidth',
)
const originalVideoHeightDescriptor = Object.getOwnPropertyDescriptor(
  HTMLVideoElement.prototype,
  'videoHeight',
)

function configureAuthenticatedCustomerStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })

  store.dispatch(
    setAuthenticatedSession({
      tokenSet: {
        accessToken: 'customer-access-token',
        refreshToken: 'customer-refresh-token',
        idToken: 'customer-id-token',
        tokenType: 'Bearer',
        scope: 'openid profile email',
        accessTokenExpiresAt: '2099-01-01T00:00:00Z',
      },
      binding: {
        issuer: 'https://zitadel.cauppo.test',
        subject: 'customer-user-1',
        sid: 'sid-customer-1',
        clientId: 'customer-client-1',
        authTime: '2026-05-11T00:00:00.000Z',
        sessionExpiresAt: '2099-01-01T01:00:00.000Z',
        refreshExpiresAt: '2099-01-02T00:00:00.000Z',
      },
      roles: [
        {
          roleId: 'role-customer-1',
          role: 'CUSTOMER',
          contextId: null,
          contextType: null,
          contextName: null,
        },
      ],
      user: {
        id: 'customer-user-1',
        name: 'Customer Test',
        email: 'customer@cauppo.test',
        username: 'customer_test',
      },
    }),
  )

  store.dispatch(
    setActiveRole({
      activeRole: {
        activeRoleSessionRef: 'active-role-session-ref-customer',
        sessionVersion: 1,
        selectedRole: {
          roleId: 'role-customer-1',
          role: 'CUSTOMER',
          contextId: null,
          contextType: null,
          contextName: null,
        },
        createdAt: '2099-01-01T00:00:00Z',
        idleExpiresAt: '2099-01-01T01:00:00Z',
        absoluteExpiresAt: '2099-01-01T02:00:00Z',
      },
    }),
  )

  return store
}

function renderScannerPage() {
  const store = configureAuthenticatedCustomerStore()
  const router = createMemoryRouter(routeObjects, {
    initialEntries: ['/scanner'],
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

describe('customer scanner page', () => {
  beforeEach(() => {
    window.localStorage.clear()
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockReset()
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockResolvedValue(null)

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mediaStream),
      },
    })

    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLVideoElement.prototype, 'readyState', {
      configurable: true,
      get: () => HTMLMediaElement.HAVE_CURRENT_DATA,
    })
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', {
      configurable: true,
      get: () => 320,
    })
    Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', {
      configurable: true,
      get: () => 240,
    })
  })

  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    vi.clearAllMocks()
  })

  afterAll(() => {
    HTMLMediaElement.prototype.play = originalPlay
    if (originalReadyStateDescriptor) {
      Object.defineProperty(HTMLVideoElement.prototype, 'readyState', originalReadyStateDescriptor)
    }
    if (originalVideoWidthDescriptor) {
      Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', originalVideoWidthDescriptor)
    }
    if (originalVideoHeightDescriptor) {
      Object.defineProperty(
        HTMLVideoElement.prototype,
        'videoHeight',
        originalVideoHeightDescriptor,
      )
    }
    vi.unstubAllGlobals()
  })

  it('shows a permission-denied fallback when camera access is rejected', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
      },
    })

    renderScannerPage()

    expect(
      await screen.findByText(/camera access was denied\. paste the table link or table id/i),
    ).toBeInTheDocument()
  })

  it('keeps scanner focused while exposing a circular Customer Hub affordance', async () => {
    const { router } = renderScannerPage()

    const hubButton = await screen.findByRole('button', { name: /open customer hub/i })

    expect(hubButton).toHaveClass('rounded-full')
    expect(
      screen.queryByRole('navigation', { name: /customer navigation/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(hubButton)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/profile')
    })
  })

  it('shows a camera-unavailable fallback when no device camera can be opened', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(new DOMException('Missing', 'NotFoundError')),
      },
    })

    renderScannerPage()

    expect(
      await screen.findByText(
        /no camera is available on this device\. paste the table link or table id/i,
      ),
    ).toBeInTheDocument()
  })

  it('shows an explicit invalid-qr message when a decoded payload is not a supported Cauppo target', async () => {
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockResolvedValue('https://example.com/not-cauppo')

    renderScannerPage()

    expect(
      await screen.findByText(/that qr code is not a supported cauppo table target/i),
    ).toBeInTheDocument()
  })

  it('navigates to the resolved table route after a successful QR decode handoff', async () => {
    const tableId = '660e8400-e29b-41d4-a716-446655440001'

    qrDecoderMocks.detectQrCodeFromVideoFrame.mockResolvedValue(tableId)

    const { router } = renderScannerPage()

    await waitFor(() => {
      expect(qrDecoderMocks.detectQrCodeFromVideoFrame).toHaveBeenCalled()
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/table/${tableId}/menu`)
    })
  })

  it('replaces scanner history back to the active table workspace while a dining session exists', async () => {
    writeCustomerActiveWorkspace({
      participantRole: 'ORGANIZER',
      restaurantName: 'Spizzala',
      tableId: 'table-001',
      tableNumber: 'Table 5',
      tableSessionId: 'session-001',
    })

    const { router } = renderScannerPage()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/table/table-001/menu')
    })

    expect(screen.queryByRole('heading', { name: /scan your table qr/i })).not.toBeInTheDocument()
  })

  it('keeps the same manual entry validation on the scanner page', async () => {
    renderScannerPage()

    fireEvent.change(screen.getByPlaceholderText(/paste table link or table id/i), {
      target: { value: 'Table 9' },
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^continue$/i })).toBeDisabled()
    })
  })
})
