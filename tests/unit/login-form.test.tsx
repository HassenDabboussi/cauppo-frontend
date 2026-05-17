import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LoginForm } from '@/components/auth/login-form'
import { authReducer } from '@/store/auth-slice'

const { loginTriggerMock, loginUnwrapMock } = vi.hoisted(() => ({
  loginTriggerMock: vi.fn(),
  loginUnwrapMock: vi.fn(),
}))

loginTriggerMock.mockImplementation(() => ({
  unwrap: loginUnwrapMock,
}))

vi.mock('@/services/api/auth-api', () => ({
  useLoginMutation: () => [loginTriggerMock, { isLoading: false }],
}))

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

const createStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
    },
  })

describe('LoginForm', () => {
  beforeEach(() => {
    loginUnwrapMock.mockReset()
    loginTriggerMock.mockClear()
  })

  it('hydrates the app session from app-owned login without starting PKCE handoff', async () => {
    const session = {
      tokenSet: {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        idToken: 'id-token',
        tokenType: 'Bearer' as const,
        scope: 'openid profile email offline_access',
        accessTokenExpiresAt: '2026-04-20T12:15:00.000Z',
      },
      binding: {
        issuer: 'https://auth.cauppo.test',
        subject: 'zitadel-user-1',
        sid: 'sid-login-unit',
        clientId: 'cauppo-web-pkce',
        authTime: '2026-04-20T12:00:00.000Z',
        sessionExpiresAt: '2026-04-27T12:00:00.000Z',
        refreshExpiresAt: '2026-04-27T12:00:00.000Z',
      },
      user: {
        id: 'user-1',
        name: 'Amina Khmissi',
        email: 'amina@example.com',
        username: 'amina_khmissi',
      },
    }

    loginUnwrapMock.mockResolvedValue({
      authenticationState: 'AUTHENTICATED',
      continuation: {
        nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
        authority: 'USER_SERVICE',
      },
      session,
    })

    const store = createStore()

    render(
      <Provider store={store}>
        <MemoryRouter>
          <LoginForm />
        </MemoryRouter>
      </Provider>,
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'amina@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'SecureP@ss123' },
    })
    fireEvent.submit(screen.getByRole('button', { name: 'Continue to secure sign in' }))

    await waitFor(() => {
      expect(loginTriggerMock).toHaveBeenCalledWith({
        email: 'amina@example.com',
        password: 'SecureP@ss123',
      })
    })
    await waitFor(() => {
      expect(store.getState().auth.tokenSet).toEqual(session.tokenSet)
      expect(store.getState().auth.binding).toEqual(session.binding)
      expect(store.getState().auth.user).toEqual(session.user)
      expect(store.getState().auth.activeRole).toBeNull()
    })
  })
})
