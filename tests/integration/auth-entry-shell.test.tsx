import { configureStore } from '@reduxjs/toolkit'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createAccessLostLoginNotice,
  createAccountCreatedLoginNotice,
} from '@/components/auth/auth-helpers'
import { LoginPage } from '@/pages/auth/login-page'
import { RegisterPage } from '@/pages/auth/register-page'
import { loginRecoveryState } from '@/lib/auth-recovery'
import {
  createAuthEntryApiErrorState,
  createAuthEntrySubmittingState,
} from '@/services/auth/auth-entry-state'
import { authReducer, createInitialAuthEntryState, createInitialAuthRoutingState } from '@/store/auth-slice'
import type { AuthEntryState, AuthRecoveryState } from '@/types/auth'

const authApiMocks = vi.hoisted(() => ({
  registerMutationState: { isLoading: false },
  registerTriggerMock: vi.fn(),
  registerUnwrapMock: vi.fn(),
  loginMutationState: { isLoading: false },
  loginTriggerMock: vi.fn(),
}))

authApiMocks.registerTriggerMock.mockImplementation(() => ({
  unwrap: authApiMocks.registerUnwrapMock,
}))

authApiMocks.loginTriggerMock.mockImplementation(() => ({
  unwrap: vi.fn(),
}))

vi.mock('@/services/api/auth-api', () => ({
  useLoginMutation: () => [authApiMocks.loginTriggerMock, authApiMocks.loginMutationState],
  useRegisterMutation: () => [authApiMocks.registerTriggerMock, authApiMocks.registerMutationState],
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

function createAuthState(options: {
  entry?: AuthEntryState
  recovery?: AuthRecoveryState | null
} = {}) {
  return {
    tokenSet: null,
    binding: null,
    roles: [],
    activeRole: null,
    user: null,
    entry: options.entry ?? createInitialAuthEntryState(),
    recovery: options.recovery ?? null,
    routing: createInitialAuthRoutingState(),
    isInitialized: true,
  }
}

function renderAuthRoutes(options?: {
  entry?: AuthEntryState
  recovery?: AuthRecoveryState | null
  initialEntry?: string | { pathname: string; search?: string; state?: unknown }
}) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
    },
    preloadedState: {
      auth: createAuthState({ entry: options?.entry, recovery: options?.recovery }),
    },
  })

  const rendered = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[options?.initialEntry ?? '/login']}>
        <Routes>
          <Route path='/login' element={<LoginPage />} />
          <Route path='/register' element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

  return { ...rendered, store }
}

describe('auth entry shell verification', () => {
  beforeEach(() => {
    authApiMocks.registerMutationState.isLoading = false
    authApiMocks.loginMutationState.isLoading = false
    authApiMocks.registerTriggerMock.mockClear()
    authApiMocks.loginTriggerMock.mockClear()
    authApiMocks.registerUnwrapMock.mockReset()
  })

  it('renders the /login access-lost state with the approved app-owned guidance', () => {
    renderAuthRoutes({
      initialEntry: {
        pathname: '/login',
        state: {
          authRouteNotice: createAccessLostLoginNotice('NO_ACTIVE_ROLES'),
        },
      },
    })

    expect(screen.getByText('Access unavailable')).toBeInTheDocument()
    expect(screen.getByText('Access lost')).toBeInTheDocument()
    expect(
      screen.getByText(
        /sign-in succeeded, but cauppo could not confirm an active role for this account/i,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /continue to secure sign in/i }),
    ).toBeInTheDocument()
  })

  it('renders login validation feedback from the shared auth-entry contract', () => {
    renderAuthRoutes({
      entry: createAuthEntryApiErrorState('login', {
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: [
          {
            field: 'email',
            message: 'Email must be a valid address',
          },
          {
            field: 'password',
            message: 'Password is required',
          },
        ],
      }),
    })

    expect(screen.getByText('Check your details')).toBeInTheDocument()
    expect(screen.getByText(/correct the highlighted fields and try again/i)).toBeInTheDocument()
    expect(screen.getByText('Email must be a valid address')).toBeInTheDocument()
    expect(screen.getByText('Password is required')).toBeInTheDocument()
  })

  it('renders login provider-unavailable and rate-limit recovery states without hosted fallback copy', () => {
    const { rerender } = render(
      <Provider
        store={configureStore({
          reducer: {
            auth: authReducer,
          },
          preloadedState: {
            auth: createAuthState({
              entry: createAuthEntryApiErrorState('login', {
                status: 503,
                code: 'AUTH_PROVIDER_UNAVAILABLE',
                message: 'Authentication is temporarily unavailable.',
              }),
            }),
          },
        })}
      >
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path='/login' element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByText('Provider continuation unavailable')).toBeInTheDocument()
    expect(screen.getByText(/stay on this cauppo page and retry/i)).toBeInTheDocument()
    expect(screen.queryByText(/google/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/apple/i)).not.toBeInTheDocument()

    rerender(
      <Provider
        store={configureStore({
          reducer: {
            auth: authReducer,
          },
          preloadedState: {
            auth: createAuthState({
              entry: createAuthEntryApiErrorState('login', {
                status: 429,
                code: 'RATE_LIMITED',
                message: 'Too many sign-in attempts. Please wait before retrying.',
              }),
            }),
          },
        })}
      >
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path='/login' element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByText('Too many attempts')).toBeInTheDocument()
    expect(screen.getByText(/wait a moment, then retry from this page/i)).toBeInTheDocument()
  })

  it('disables the /login form during secure-handoff loading', () => {
    renderAuthRoutes({
      entry: createAuthEntrySubmittingState('login'),
    })

    expect(screen.getByLabelText('Email')).toBeDisabled()
    expect(screen.getByLabelText('Password')).toBeDisabled()
    expect(screen.getByRole('button', { name: /continuing securely/i })).toBeDisabled()
  })

  it('returns successful self-registration to /login with the account-created notice', async () => {
    const user = userEvent.setup()
    authApiMocks.registerUnwrapMock.mockResolvedValue({
      continuation: {
        nextStep: 'SIGN_IN',
        destination: '/login',
      },
    })

    const { store } = renderAuthRoutes({
      recovery: loginRecoveryState(),
      initialEntry: '/register',
    })

    expect(screen.getByText(/customer access by default/i)).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: /first name/i }), 'Amina')
    await user.type(screen.getByRole('textbox', { name: /last name/i }), 'Khmissi')
    await user.type(screen.getByRole('textbox', { name: /^email/i }), 'amina@example.com')
    await user.type(screen.getByLabelText(/^password(?:\s*\*)?$/i), 'SecureP@ss123')
    await user.type(
      screen.getByLabelText(/^confirm password(?:\s*\*)?$/i),
      'SecureP@ss123',
    )
    await user.click(screen.getByRole('checkbox', { name: /terms of service and privacy notice/i }))
    await user.click(screen.getByRole('button', { name: /^next$/i }))

    await screen.findByText('About you')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    })

    expect(screen.getByText(createAccountCreatedLoginNotice().title)).toBeInTheDocument()
    expect(screen.getByText(/default customer access/i)).toBeInTheDocument()
    expect(store.getState().auth.recovery).toBeNull()
    expect(store.getState().auth.tokenSet).toBeNull()
    expect(authApiMocks.registerTriggerMock).toHaveBeenCalledWith({
      name: 'Amina Khmissi',
      email: 'amina@example.com',
      password: 'SecureP@ss123',
    })
  })
})