import type {
  AuthAppOwnedEntryErrorResponse,
  AuthAppOwnedLoginRequest,
  AuthAppOwnedLoginSuccessResponse,
  AuthAppOwnedRegisterRequest,
  AuthAppOwnedRegisterSuccessResponse,
} from '../../../contracts/rest/auth.contract'
import { CONTRACT_NOTES } from '../../../contracts/rest/auth.contract'
import { describe, expect, it } from 'vitest'

const registerRequest = {
  body: {
    name: 'Amina Khmissi',
    email: 'amina@example.com',
    password: 'SecureP@ss123',
    sex: 'FEMALE',
    birthDate: '1994-04-15',
    province: 'Tunis',
  },
} satisfies AuthAppOwnedRegisterRequest

const loginRequest = {
  body: {
    email: 'amina@example.com',
    password: 'SecureP@ss123',
  },
} satisfies AuthAppOwnedLoginRequest

const registerSuccess = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Amina Khmissi',
  email: 'amina@example.com',
  username: 'amina_khmissi',
  role: 'CUSTOMER',
  sex: 'FEMALE',
  birthDate: '1994-04-15',
  province: 'Tunis',
  age: 31,
  createdAt: '2026-04-25T10:00:00Z',
} satisfies AuthAppOwnedRegisterSuccessResponse

const loginSuccess = {
  authenticationState: 'AUTHENTICATED',
  continuation: {
    nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
    authority: 'USER_SERVICE',
  },
  session: {
    tokenSet: {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      idToken: 'id-token',
      tokenType: 'Bearer',
      scope: 'openid profile email offline_access urn:zitadel:iam:org:project:id:aud',
      accessTokenExpiresAt: '2026-04-25T10:15:00Z',
    },
    binding: {
      issuer: 'http://auth.cauppo.localhost',
      subject: 'zitadel-user-id',
      sid: 'zitadel-session-id',
      clientId: 'cauppo-browser-client',
      authTime: '2026-04-25T10:00:00Z',
      sessionExpiresAt: '2026-05-02T10:00:00Z',
      refreshExpiresAt: '2026-05-02T10:00:00Z',
    },
    user: null,
  },
} satisfies AuthAppOwnedLoginSuccessResponse

const duplicateEmailError = {
  error: {
    code: 'EMAIL_EXISTS',
    message: 'An account already exists for this email address.',
  },
  traceId: 'trace-auth-entry-409-001',
  timestamp: '2026-04-25T10:02:00Z',
  path: '/v1/auth/register',
} satisfies AuthAppOwnedEntryErrorResponse

const providerUnavailableError = {
  error: {
    code: 'AUTH_PROVIDER_UNAVAILABLE',
    message: 'Authentication is temporarily unavailable. Please try again.',
  },
  traceId: 'trace-auth-entry-503-001',
  timestamp: '2026-04-25T10:03:00Z',
  path: '/v1/auth/login',
} satisfies AuthAppOwnedEntryErrorResponse

const validationError = {
  error: {
    code: 'VALIDATION_ERROR',
    message: 'Validation failed',
    details: [
      {
        field: 'email',
        message: 'Email must be a valid address',
      },
      {
        field: 'password',
        message: 'Password must contain at least one special character',
      },
    ],
  },
  traceId: 'trace-auth-entry-400-001',
  timestamp: '2026-04-25T10:04:00Z',
  path: '/v1/auth/register',
} satisfies AuthAppOwnedEntryErrorResponse

const registerRateLimitedError = {
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many registration attempts. Please wait before retrying.',
  },
  traceId: 'trace-auth-entry-429-register-001',
  timestamp: '2026-04-25T10:05:00Z',
  path: '/v1/auth/register',
} satisfies AuthAppOwnedEntryErrorResponse

const loginRateLimitedError = {
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many sign-in attempts. Please wait before retrying.',
  },
  traceId: 'trace-auth-entry-429-login-001',
  timestamp: '2026-04-25T10:06:00Z',
  path: '/v1/auth/login',
} satisfies AuthAppOwnedEntryErrorResponse

describe('frontend app-owned auth entry consumer contract', () => {
  it('accepts app-owned register input without exposing a role choice', () => {
    expect(registerRequest).toEqual({
      body: {
        name: expect.any(String),
        email: expect.any(String),
        password: expect.any(String),
        sex: 'FEMALE',
        birthDate: expect.any(String),
        province: expect.any(String),
      },
    })

    expect(Object.hasOwn(registerRequest.body, 'role')).toBe(false)
  })

  it('freezes customer-by-default registration without starting an authenticated browser session', () => {
    expect(registerSuccess).toMatchObject({
      id: expect.any(String),
      email: expect.any(String),
      username: expect.any(String),
      role: 'CUSTOMER',
    })

    expect(Object.hasOwn(registerSuccess, 'tempToken')).toBe(false)
    expect(Object.hasOwn(registerSuccess, 'accessToken')).toBe(false)
    expect(Object.hasOwn(registerSuccess, 'provider')).toBe(false)
    expect(Object.hasOwn(registerSuccess, 'session')).toBe(false)
  })

  it('freezes app-owned login as an authenticated user-service route-resolution continuation', () => {
    expect(loginRequest).toEqual({
      body: {
        email: expect.any(String),
        password: expect.any(String),
      },
    })

    expect(loginSuccess).toEqual({
      authenticationState: 'AUTHENTICATED',
      continuation: {
        nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
        authority: 'USER_SERVICE',
      },
      session: {
        tokenSet: {
          accessToken: expect.any(String),
          refreshToken: expect.any(String),
          idToken: expect.any(String),
          tokenType: 'Bearer',
          scope: expect.any(String),
          accessTokenExpiresAt: expect.any(String),
        },
        binding: {
          issuer: expect.any(String),
          subject: expect.any(String),
          sid: expect.any(String),
          clientId: expect.any(String),
          authTime: expect.any(String),
          sessionExpiresAt: expect.any(String),
          refreshExpiresAt: expect.any(String),
        },
        user: null,
      },
    })

    expect(Object.hasOwn(loginSuccess, 'tempToken')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'authorizationUrl')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'hostedLoginUrl')).toBe(false)
  })

  it('preserves duplicate-email and provider-unavailable recovery inside the canonical error envelope', () => {
    expect(duplicateEmailError).toMatchObject({
      error: {
        code: 'EMAIL_EXISTS',
        message: expect.any(String),
      },
      path: '/v1/auth/register',
      traceId: expect.any(String),
    })

    expect(providerUnavailableError).toMatchObject({
      error: {
        code: 'AUTH_PROVIDER_UNAVAILABLE',
        message: expect.any(String),
      },
      path: '/v1/auth/login',
      traceId: expect.any(String),
    })
  })

  it('preserves validation details and a single rate-limit contract across login and register', () => {
    expect(validationError).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [
          {
            field: 'email',
            message: expect.any(String),
          },
          {
            field: 'password',
            message: expect.any(String),
          },
        ],
      },
      path: '/v1/auth/register',
    })

    expect(registerRateLimitedError).toMatchObject({
      error: {
        code: 'RATE_LIMITED',
      },
      path: '/v1/auth/register',
    })

    expect(loginRateLimitedError).toMatchObject({
      error: {
        code: 'RATE_LIMITED',
      },
      path: '/v1/auth/login',
    })
  })

  it('documents the implementation-agnostic contract fence in the shared auth notes', () => {
    expect(CONTRACT_NOTES).toContain('/login and /register as Cauppo-owned browser-entry surfaces')
    expect(CONTRACT_NOTES).toContain('AUTHORITATIVE_ROUTE_RESOLUTION')
    expect(CONTRACT_NOTES).toContain('AUTH_PROVIDER_UNAVAILABLE')
    expect(CONTRACT_NOTES).toContain('RATE_LIMITED')
  })
})
