import { configureStore } from '@reduxjs/toolkit'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RegisterPage } from '@/pages/auth/register-page'
import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'

const authApiMocks = vi.hoisted(() => ({
  useRegisterMutation: vi.fn(),
  useLoginMutation: vi.fn(),
}))

vi.mock('@/services/api/auth-api', async () => {
  const actual = await vi.importActual('@/services/api/auth-api')

  return {
    ...actual,
    useLoginMutation: authApiMocks.useLoginMutation,
    useRegisterMutation: authApiMocks.useRegisterMutation,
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

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

function InvitationRouteProbe() {
  return <h1>Invitation route reached</h1>
}

describe('register form invitation continuation', () => {
  const registerUser = vi.fn()
  const loginUser = vi.fn()

  beforeEach(() => {
    registerUser.mockReset()
    loginUser.mockReset()

    registerUser.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          email: 'invited.manager@cauppo.test',
          registrationState: 'REGISTERED',
          role: 'CUSTOMER',
        }),
    })
    loginUser.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          session: {
            tokenSet: {
              accessToken: 'access-token',
              refreshToken: 'refresh-token',
              idToken: 'id-token',
              tokenType: 'Bearer',
              scope: 'openid profile email',
              accessTokenExpiresAt: '2026-04-29T12:00:00.000Z',
            },
            binding: {
              issuer: 'https://issuer.example.com',
              subject: 'user-1',
              sid: 'sid-1',
              clientId: 'client-1',
              authTime: '2026-04-29T11:00:00.000Z',
              sessionExpiresAt: '2026-04-29T19:00:00.000Z',
              refreshExpiresAt: '2026-05-06T11:00:00.000Z',
            },
            user: {
              id: 'user-1',
              email: 'invited.manager@cauppo.test',
              name: 'Invited Manager',
            },
          },
        }),
    })

    authApiMocks.useRegisterMutation.mockImplementation(() => [registerUser, { isLoading: false }])
    authApiMocks.useLoginMutation.mockImplementation(() => [loginUser])
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('signs in directly and returns to the invitation after invited account registration', async () => {
    const user = userEvent.setup()

    render(
      <Provider store={createStore()}>
        <MemoryRouter
          initialEntries={[
            {
              pathname: '/register',
              state: { returnToPath: '/invitation/token-123' },
            },
          ]}
        >
          <Routes>
            <Route path='/register' element={<RegisterPage />} />
            <Route path='/invitation/:token' element={<InvitationRouteProbe />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    await user.type(screen.getByLabelText(/first name/i), 'Invited')
    await user.type(screen.getByLabelText(/last name/i), 'Manager')
    await user.type(screen.getByLabelText(/email/i), 'invited.manager@cauppo.test')
    await user.type(screen.getByLabelText(/^password/i), 'Task15Invite123!')
    await user.type(screen.getByLabelText(/confirm password/i), 'Task15Invite123!')
    await user.click(screen.getByRole('checkbox', { name: /terms of service/i }))
    await user.click(screen.getByRole('button', { name: 'Next', exact: true }))
    await user.click(await screen.findByRole('button', { name: 'Create account', exact: true }))

    await waitFor(() => {
      expect(registerUser).toHaveBeenCalledTimes(1)
      expect(loginUser).toHaveBeenCalledWith({
        email: 'invited.manager@cauppo.test',
        password: 'Task15Invite123!',
      })
    })

    expect(
      await screen.findByRole('heading', { name: 'Invitation route reached' }),
    ).toBeInTheDocument()
  })
})
