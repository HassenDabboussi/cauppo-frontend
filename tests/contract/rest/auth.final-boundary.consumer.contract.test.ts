import type {
  AuthFinalActiveRoleCreateRequest,
  AuthFinalActiveRoleCreateSuccessResponse,
  AuthFinalActiveRoleDeleteRequest,
  AuthFinalActiveRoleDeleteSuccessResponse,
  AuthFinalActiveRoleReadRequest,
  AuthFinalActiveRoleReadSuccessResponse,
  AuthFinalActiveRoleRefreshRequest,
  AuthFinalActiveRoleRefreshSuccessResponse,
  AuthFinalBoundaryErrorResponse,
  AuthFinalForgotPasswordRequest,
  AuthFinalForgotPasswordSuccessResponse,
  AuthFinalLoginRequest,
  AuthFinalLoginSuccessResponse,
  AuthFinalRegisterRequest,
  AuthFinalRegisterSuccessResponse,
  AuthFinalResetPasswordRequest,
  AuthFinalResetPasswordSuccessResponse,
  AuthFinalResetPasswordValidateRequest,
  AuthFinalResetPasswordValidateSuccessResponse,
} from '../../../contracts/rest/auth.final-boundary.contract'
import {
  FINAL_AUTH_BOUNDARY_NOTES,
  FINAL_AUTH_BOUNDARY_RETIRED_SURFACES,
} from '../../../contracts/rest/auth.final-boundary.contract'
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
} satisfies AuthFinalRegisterRequest

const registerSuccess = {
  authority: 'USER_SERVICE',
  registrationState: 'REGISTERED',
  authenticationState: 'SIGNED_OUT',
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Amina Khmissi',
  email: 'amina@example.com',
  username: 'amina_khmissi',
  role: 'CUSTOMER',
  sex: 'FEMALE',
  birthDate: '1994-04-15',
  province: 'Tunis',
  age: 31,
  createdAt: '2026-04-26T09:00:00Z',
  continuation: {
    nextStep: 'SIGN_IN',
    destination: '/login',
  },
} satisfies AuthFinalRegisterSuccessResponse

const loginRequest = {
  body: {
    email: 'amina@example.com',
    password: 'SecureP@ss123',
  },
} satisfies AuthFinalLoginRequest

const loginSuccess = {
  authenticationState: 'AUTHENTICATED',
  continuation: {
    nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
    authority: 'USER_SERVICE',
  },
  session: {
    tokenSet: {
      accessToken: 'zitadel-access-token',
      refreshToken: 'zitadel-refresh-token',
      idToken: 'zitadel-id-token',
      tokenType: 'Bearer',
      scope: 'openid profile email offline_access urn:zitadel:iam:org:project:id:aud',
      accessTokenExpiresAt: '2026-04-26T09:15:00.000Z',
    },
    binding: {
      issuer: 'https://auth.cauppo.test',
      subject: 'zitadel-user-123',
      sid: 'sid-login-123',
      clientId: 'cauppo-web-pkce',
      authTime: '2026-04-26T09:00:00.000Z',
      sessionExpiresAt: '2026-05-03T09:00:00.000Z',
      refreshExpiresAt: '2026-05-03T09:00:00.000Z',
    },
    user: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Amina Khmissi',
      email: 'amina@example.com',
      username: 'amina_khmissi',
    },
  },
} satisfies AuthFinalLoginSuccessResponse

const forgotPasswordRequest = {
  body: {
    email: 'amina@example.com',
  },
} satisfies AuthFinalForgotPasswordRequest

const forgotPasswordAccepted = {
  message: 'If an account with this email exists, a password reset link has been sent.',
} satisfies AuthFinalForgotPasswordSuccessResponse

const resetPasswordValidateRequest = {
  query: {
    token: 'zitadel-reset-token-123',
  },
} satisfies AuthFinalResetPasswordValidateRequest

const resetPasswordValidateValid = {
  valid: true,
  provider: 'zitadel',
  emailHint: 'am***@example.com',
  expiresAt: '2026-04-26T10:30:00Z',
} satisfies AuthFinalResetPasswordValidateSuccessResponse

const resetPasswordValidateExpired = {
  valid: false,
  error: 'Token has expired. Please request a new password reset.',
} satisfies AuthFinalResetPasswordValidateSuccessResponse

const resetPasswordRequest = {
  body: {
    token: 'zitadel-reset-token-123',
    newPassword: 'NewSecureP@ss456',
  },
} satisfies AuthFinalResetPasswordRequest

const resetPasswordSuccess = {
  message: 'Password has been successfully reset. Please log in with your new password.',
} satisfies AuthFinalResetPasswordSuccessResponse

const activeRoleCreateRequest = {
  headers: {
    authorization: 'Bearer zitadel-access-token',
  },
  body: {
    roleId: 'role-manager-002',
    sid: 'sid-123',
    clientId: 'frontend-client-id',
    authTime: '2026-04-26T09:05:00Z',
    sessionExpiresAt: '2026-04-26T10:05:00Z',
    refreshExpiresAt: '2026-04-27T09:05:00Z',
  },
} satisfies AuthFinalActiveRoleCreateRequest

const activeRoleCreateSuccess = {
  activeRoleSessionRef: 'ars_manager_123',
  sessionVersion: 1,
  selectedRole: {
    roleId: 'role-manager-002',
    role: 'MANAGER',
    contextId: 'restaurant-123',
    contextType: 'RESTAURANT',
    contextName: 'Spizzala',
  },
  createdAt: '2026-04-26T09:06:00Z',
  idleExpiresAt: '2026-04-26T17:06:00Z',
  absoluteExpiresAt: '2026-05-03T09:06:00Z',
} satisfies AuthFinalActiveRoleCreateSuccessResponse

const activeRoleReadRequest = {
  headers: {
    authorization: 'Bearer zitadel-access-token',
    'x-cauppo-active-role': 'ars_manager_123',
  },
} satisfies AuthFinalActiveRoleReadRequest

const activeRoleReadSuccess = {
  authority: 'USER_SERVICE',
  outcome: 'ROLE_PICKER',
  destination: '/role-picker',
  activeRoles: [
    {
      roleId: 'role-customer-001',
      role: 'CUSTOMER',
      contextId: null,
      contextType: null,
      contextName: null,
      isActive: true,
      createdAt: '2026-04-26T09:00:00Z',
    },
    {
      roleId: 'role-manager-002',
      role: 'MANAGER',
      contextId: 'restaurant-123',
      contextType: 'RESTAURANT',
      contextName: 'Spizzala',
      isActive: true,
      createdAt: '2026-04-26T09:01:00Z',
    },
  ],
} satisfies AuthFinalActiveRoleReadSuccessResponse

const activeRoleRefreshRequest = {
  headers: {
    authorization: 'Bearer zitadel-access-token',
  },
  body: {
    sid: 'sid-123',
    clientId: 'frontend-client-id',
    authTime: '2026-04-26T09:10:00Z',
    sessionExpiresAt: '2026-04-26T10:10:00Z',
    refreshExpiresAt: '2026-04-27T09:10:00Z',
  },
} satisfies AuthFinalActiveRoleRefreshRequest

const activeRoleRefreshSuccess = {
  authority: 'USER_SERVICE',
  outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE',
} satisfies AuthFinalActiveRoleRefreshSuccessResponse

const activeRoleDeleteRequest = {
  headers: {
    authorization: 'Bearer zitadel-access-token',
    'x-cauppo-active-role': 'ars_manager_123',
  },
} satisfies AuthFinalActiveRoleDeleteRequest

const activeRoleDeleteSuccess = {
  authority: 'USER_SERVICE',
  authenticationState: 'SIGNED_OUT',
  destination: '/login',
} satisfies AuthFinalActiveRoleDeleteSuccessResponse

const invalidTokenError = {
  error: {
    code: 'INVALID_TOKEN',
    message: 'Token is expired, used, or malformed.',
  },
  traceId: 'trace-auth-final-400-001',
  timestamp: '2026-04-26T09:12:00Z',
  path: '/v1/auth/reset-password',
} satisfies AuthFinalBoundaryErrorResponse

describe('frontend final auth boundary consumer contract', () => {
  it('freezes registration as a customer-default sign-in continuation to /login without direct landing or bridge carriers', () => {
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

    expect(registerSuccess).toMatchObject({
      authority: 'USER_SERVICE',
      registrationState: 'REGISTERED',
      authenticationState: 'SIGNED_OUT',
      role: 'CUSTOMER',
      continuation: {
        nextStep: 'SIGN_IN',
        destination: '/login',
      },
    })

    expect(Object.hasOwn(registerSuccess, 'tempToken')).toBe(false)
    expect(Object.hasOwn(registerSuccess, 'complementToken')).toBe(false)
    expect(Object.hasOwn(registerSuccess, 'selectedRole')).toBe(false)
    expect(Object.hasOwn(registerSuccess, 'accessToken')).toBe(false)
  })

  it('freezes login as authoritative route resolution with backend-created Zitadel session payload', () => {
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
        user: {
          id: expect.any(String),
          name: expect.any(String),
          email: expect.any(String),
          username: expect.any(String),
        },
      },
    })

    expect(Object.hasOwn(loginSuccess, 'tempToken')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'complementToken')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'selectedRole')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'requiresRoleSelection')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'destination')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'hostedLoginUrl')).toBe(false)
    expect(Object.hasOwn(loginSuccess, 'authorizationUrl')).toBe(false)
  })

  it('freezes forgot-password plus reset flows as Zitadel-backed token recovery without Cauppo reset-token custody', () => {
    expect(forgotPasswordRequest).toEqual({
      body: {
        email: expect.any(String),
      },
    })

    expect(forgotPasswordAccepted).toEqual({
      message: 'If an account with this email exists, a password reset link has been sent.',
    })

    expect(resetPasswordValidateRequest).toEqual({
      query: {
        token: expect.any(String),
      },
    })

    expect(resetPasswordValidateValid).toMatchObject({
      valid: true,
      provider: 'zitadel',
      emailHint: expect.any(String),
      expiresAt: expect.any(String),
    })

    expect(resetPasswordValidateExpired).toEqual({
      valid: false,
      error: 'Token has expired. Please request a new password reset.',
    })

    expect(resetPasswordRequest).toEqual({
      body: {
        token: expect.any(String),
        newPassword: expect.any(String),
      },
    })

    expect(resetPasswordSuccess).toEqual({
      message: 'Password has been successfully reset. Please log in with your new password.',
    })

    expect(Object.hasOwn(resetPasswordValidateRequest.query, 'userID')).toBe(false)
    expect(Object.hasOwn(resetPasswordValidateRequest.query, 'code')).toBe(false)
    expect(Object.hasOwn(resetPasswordRequest.body, 'userID')).toBe(false)
    expect(Object.hasOwn(resetPasswordRequest.body, 'code')).toBe(false)
  })

  it('freezes the retained public active-role lifecycle on the approved bearer-plus-active-role carrier only', () => {
    expect(activeRoleCreateRequest).toMatchObject({
      headers: {
        authorization: expect.stringContaining('Bearer '),
      },
      body: {
        roleId: expect.any(String),
        sid: expect.any(String),
        clientId: expect.any(String),
        authTime: expect.any(String),
        sessionExpiresAt: expect.any(String),
        refreshExpiresAt: expect.any(String),
      },
    })

    expect(activeRoleCreateSuccess).toMatchObject({
      activeRoleSessionRef: expect.any(String),
      sessionVersion: expect.any(Number),
      selectedRole: {
        roleId: expect.any(String),
        role: 'MANAGER',
      },
    })

    expect(activeRoleReadRequest).toMatchObject({
      headers: {
        authorization: expect.stringContaining('Bearer '),
        'x-cauppo-active-role': expect.any(String),
      },
    })

    expect(activeRoleReadSuccess).toMatchObject({
      authority: 'USER_SERVICE',
      outcome: 'ROLE_PICKER',
      destination: '/role-picker',
    })

    expect(activeRoleRefreshRequest).toMatchObject({
      headers: {
        authorization: expect.stringContaining('Bearer '),
      },
      body: {
        sid: expect.any(String),
        clientId: expect.any(String),
      },
    })

    expect(activeRoleRefreshSuccess).toEqual({
      authority: 'USER_SERVICE',
      outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE',
    })

    expect(activeRoleDeleteRequest).toMatchObject({
      headers: {
        authorization: expect.stringContaining('Bearer '),
        'x-cauppo-active-role': expect.any(String),
      },
    })

    expect(activeRoleDeleteSuccess).toEqual({
      authority: 'USER_SERVICE',
      authenticationState: 'SIGNED_OUT',
      destination: '/login',
    })

    expect(Object.hasOwn(activeRoleCreateSuccess, 'tempToken')).toBe(false)
    expect(Object.hasOwn(activeRoleCreateSuccess, 'complementToken')).toBe(false)
    expect(Object.hasOwn(activeRoleRefreshSuccess, 'selectedRole')).toBe(false)
  })

  it('documents the explicit retirement fence for temp-token, /select-role, complement-token, and hosted-IAM-first assumptions', () => {
    expect(FINAL_AUTH_BOUNDARY_RETIRED_SURFACES).toEqual([
      'temp-token',
      '/v1/auth/select-role',
      'complement-token',
      'hosted-IAM-first',
    ])

    expect(FINAL_AUTH_BOUNDARY_NOTES).toContain('/login')
    expect(FINAL_AUTH_BOUNDARY_NOTES).toContain('/v1/auth/select-role')
    expect(FINAL_AUTH_BOUNDARY_NOTES).toContain('complement-token')
    expect(FINAL_AUTH_BOUNDARY_NOTES).toContain('hosted-IAM-first')
    expect(FINAL_AUTH_BOUNDARY_NOTES).toContain('delegated provider or recovery continuations only')
  })

  it('keeps final-boundary errors inside the canonical error envelope', () => {
    expect(invalidTokenError).toMatchObject({
      error: {
        code: 'INVALID_TOKEN',
        message: expect.any(String),
      },
      traceId: expect.any(String),
      timestamp: expect.any(String),
      path: '/v1/auth/reset-password',
    })
  })
})
