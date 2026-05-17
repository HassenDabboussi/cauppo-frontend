import { configureStore } from '@reduxjs/toolkit'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LoginPage } from '@/pages/auth/login-page'
import { ForgotPasswordPage } from '@/pages/auth/forgot-password-page'
import { ResetPasswordPage } from '@/pages/auth/reset-password-page'
import {
  createAuthEntryApiErrorState,
  createAuthEntryValidationState,
  createScopedAuthEntryState,
} from '@/services/auth/auth-entry-state'
import {
  authReducer,
  createInitialAuthEntryState,
  createInitialAuthRoutingState,
} from '@/store/auth-slice'
import type { AuthEntryState } from '@/types/auth'

const authApiMocks = vi.hoisted(() => ({
  forgotPasswordTriggerMock: vi.fn(),
  forgotPasswordMutationState: { isLoading: false },
  loginMutationState: { isLoading: false },
  loginTriggerMock: vi.fn(),
  resetPasswordMutationState: { isLoading: false },
  resetPasswordTriggerMock: vi.fn(),
  resetPasswordValidateQueryMock: vi.fn(),
}))

authApiMocks.loginTriggerMock.mockImplementation(() => ({
  unwrap: vi.fn(),
}))

authApiMocks.forgotPasswordTriggerMock.mockImplementation(() => ({
  unwrap: vi.fn(),
}))

authApiMocks.resetPasswordTriggerMock.mockImplementation(() => ({
  unwrap: vi.fn(),
}))

vi.mock('@/services/api/auth-api', () => ({
  useLoginMutation: () => [authApiMocks.loginTriggerMock, authApiMocks.loginMutationState],
  useForgotPasswordMutation: () => [
    authApiMocks.forgotPasswordTriggerMock,
    authApiMocks.forgotPasswordMutationState,
  ],
  useResetPasswordMutation: () => [
    authApiMocks.resetPasswordTriggerMock,
    authApiMocks.resetPasswordMutationState,
  ],
  useResetPasswordValidateQuery: authApiMocks.resetPasswordValidateQueryMock,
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

function createAuthState(entry: AuthEntryState = createInitialAuthEntryState()) {
  return {
    tokenSet: null,
    binding: null,
    roles: [],
    activeRole: null,
    user: null,
    entry,
    recovery: null,
    routing: createInitialAuthRoutingState(),
    isInitialized: true,
  }
}

function renderRecoveryRoutes(options?: {
  entry?: AuthEntryState
  initialEntry?: string | { pathname: string; search?: string; state?: unknown }
}) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
    },
    preloadedState: {
      auth: createAuthState(options?.entry),
    },
  })

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[options?.initialEntry ?? '/forgot-password']}>
        <Routes>
          <Route path='/forgot-password' element={<ForgotPasswordPage />} />
          <Route path='/reset-password' element={<ResetPasswordPage />} />
          <Route path='/login' element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('auth recovery shell verification', () => {
  beforeEach(() => {
    authApiMocks.forgotPasswordMutationState.isLoading = false
    authApiMocks.loginMutationState.isLoading = false
    authApiMocks.resetPasswordMutationState.isLoading = false
    authApiMocks.forgotPasswordTriggerMock.mockClear()
    authApiMocks.loginTriggerMock.mockClear()
    authApiMocks.resetPasswordTriggerMock.mockClear()
    authApiMocks.resetPasswordValidateQueryMock.mockReturnValue({
      data: undefined,
      error: undefined,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })
  })

  it('keeps forgot-password validation on the Cauppo-owned page', async () => {
    const user = userEvent.setup()
    renderRecoveryRoutes()

    await user.click(screen.getByRole('button', { name: /send reset link/i }))

    expect(screen.getByText('Email is required')).toBeInTheDocument()
    expect(screen.getByText('Recover your password')).toBeInTheDocument()
  })

  it('renders forgot-password rate-limit and submitted return-to-login states', () => {
    const { rerender } = render(
      <Provider
        store={configureStore({
          reducer: {
            auth: authReducer,
          },
          preloadedState: {
            auth: createAuthState(
              createAuthEntryApiErrorState('forgot-password', {
                status: 429,
                code: 'RATE_LIMITED',
                message: 'Too many reset requests. Please wait before retrying.',
              }),
            ),
          },
        })}
      >
        <MemoryRouter initialEntries={['/forgot-password']}>
          <Routes>
            <Route path='/forgot-password' element={<ForgotPasswordPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByText('Too many reset requests')).toBeInTheDocument()
    expect(screen.getByText(/wait a moment, then retry from this page/i)).toBeInTheDocument()

    rerender(
      <Provider
        store={configureStore({
          reducer: {
            auth: authReducer,
          },
          preloadedState: {
            auth: createAuthState(
              createScopedAuthEntryState('forgot-password', {
                message: {
                  tone: 'success',
                  title: 'Check Mailpit or your inbox',
                  description:
                    'If this account exists, the Zitadel-backed recovery link has been sent.',
                },
                status: 'continuing',
              }),
            ),
          },
        })}
      >
        <MemoryRouter initialEntries={['/forgot-password']}>
          <Routes>
            <Route path='/forgot-password' element={<ForgotPasswordPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByRole('button', { name: /send another link/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to login/i })).toBeInTheDocument()
  })

  it('renders the reset-password validating skeleton before the token resolves', () => {
    authApiMocks.resetPasswordValidateQueryMock.mockReturnValue({
      data: undefined,
      error: undefined,
      isFetching: false,
      isLoading: true,
      refetch: vi.fn(),
    })

    renderRecoveryRoutes({
      initialEntry: '/reset-password?token=valid-token',
    })

    expect(screen.getByText('Validating link')).toBeInTheDocument()
    expect(screen.queryByLabelText(/new password/i)).not.toBeInTheDocument()
  })

  it('routes expired reset links back to request-a-new-link recovery', () => {
    authApiMocks.resetPasswordValidateQueryMock.mockReturnValue({
      data: {
        valid: false,
        error: 'Token has expired. Please request a new password reset.',
      },
      error: undefined,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderRecoveryRoutes({
      initialEntry: '/reset-password?token=expired-token',
    })

    expect(screen.getByText('Reset link expired')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /request new link/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to login/i })).toBeInTheDocument()
  })

  it('renders reset-password provider-unavailable recovery with retry while the link remains valid', () => {
    authApiMocks.resetPasswordValidateQueryMock.mockReturnValue({
      data: {
        valid: true,
        provider: 'zitadel',
        emailHint: 'am***@example.com',
        expiresAt: '2026-04-26T10:30:00Z',
      },
      error: undefined,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderRecoveryRoutes({
      entry: createAuthEntryApiErrorState('reset-password', {
        status: 503,
        code: 'AUTH_PROVIDER_UNAVAILABLE',
        message: 'Authentication is temporarily unavailable.',
      }),
      initialEntry: '/reset-password?token=valid-token',
    })

    expect(screen.getByText('Password reset unavailable')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry link check/i })).toBeInTheDocument()
  })

  it('returns reset-password success to /login with the approved completion notice', async () => {
    const user = userEvent.setup()

    authApiMocks.resetPasswordValidateQueryMock.mockReturnValue({
      data: {
        valid: true,
        provider: 'zitadel',
        emailHint: 'am***@example.com',
        expiresAt: '2026-04-26T10:30:00Z',
      },
      error: undefined,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    })

    renderRecoveryRoutes({
      entry: createScopedAuthEntryState('reset-password', {
        message: {
          tone: 'success',
          title: 'Password reset complete',
          description:
            'Your password was updated through the approved recovery flow. Return to /login to continue sign-in with the new password.',
        },
        status: 'continuing',
      }),
      initialEntry: '/reset-password?token=valid-token',
    })

    await user.click(screen.getByRole('button', { name: /back to login/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    })

    expect(screen.getByText('Password reset complete')).toBeInTheDocument()
    expect(screen.getByText('Return to login')).toBeInTheDocument()
  })
})
