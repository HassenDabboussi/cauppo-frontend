import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const authStorageMocks = vi.hoisted(() => ({
  clearAuthSession: vi.fn(),
  loadAuthSession: vi.fn(),
  saveAuthSession: vi.fn(),
}))

const zitadelAuthMocks = vi.hoisted(() => ({
  refreshPkceTokenSet: vi.fn(),
}))

vi.mock('@/lib/auth-storage', () => ({
  clearAuthSession: authStorageMocks.clearAuthSession,
  loadAuthSession: authStorageMocks.loadAuthSession,
  saveAuthSession: authStorageMocks.saveAuthSession,
}))

vi.mock('@/services/auth/zitadel-auth', () => ({
  refreshPkceTokenSet: zitadelAuthMocks.refreshPkceTokenSet,
}))

import { AuthSessionProvider } from '@/app/providers/auth-session-provider'
import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

describe('AuthSessionProvider restore flow', () => {
  beforeEach(() => {
    authStorageMocks.clearAuthSession.mockReset()
    authStorageMocks.loadAuthSession.mockReset()
    authStorageMocks.saveAuthSession.mockReset()
    zitadelAuthMocks.refreshPkceTokenSet.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('shows a visible restore loading shell while a stored session is being rehydrated', async () => {
    authStorageMocks.loadAuthSession.mockReturnValue({
      tokenSet: {
        accessToken: 'stored-access-token',
        refreshToken: 'stored-refresh-token',
        idToken: 'stored-id-token',
        tokenType: 'Bearer',
        scope: 'openid profile email offline_access',
        accessTokenExpiresAt: new Date(Date.now() - 60_000).toISOString(),
      },
      binding: {
        issuer: 'https://auth.cauppo.test',
        subject: 'customer-subject-1',
        sid: 'session-id-1',
        clientId: 'client-id-1',
        authTime: '2026-05-08T15:00:00.000Z',
        sessionExpiresAt: '2026-05-15T15:00:00.000Z',
        refreshExpiresAt: '2026-05-15T15:00:00.000Z',
      },
      roles: [],
      user: {
        id: 'customer-user-1',
        email: 'customer@cauppo.test',
        name: 'Customer Test',
        username: 'customer_test',
      },
      activeRole: null,
    })
    zitadelAuthMocks.refreshPkceTokenSet.mockImplementation(() => new Promise(() => {}))

    render(
      <Provider store={createStore()}>
        <AuthSessionProvider>
          <div>app-ready</div>
        </AuthSessionProvider>
      </Provider>,
    )

    expect(
      await screen.findByRole('heading', { name: /restoring your session/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/restoring your secure session and confirming the approved workspace/i),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.queryByText('app-ready')).not.toBeInTheDocument()
    })
  })
})
