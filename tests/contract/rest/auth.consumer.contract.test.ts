import type {
  AuthErrorResponse,
  AuthLoginAuthenticatedSuccessResponse,
  AuthLoginRoleSelectionSuccessResponse,
  AuthLoginSuccessResponse,
  AuthLogoutSuccessResponse,
  AuthMyRolesSuccessResponse,
  AuthRefreshSuccessResponse,
  AuthRegisterSuccessResponse,
  AuthSelectRoleSuccessResponse,
  AuthUserSummary,
  RolePayload,
} from '@/contracts/rest/auth.contract'
import { describe, expect, it } from 'vitest'

const userSummary = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Ahmed Khmissi',
  email: 'ahmed@example.com',
  username: 'ahmed_khmissi',
} satisfies AuthUserSummary

const customerRole = {
  roleId: 'role-001',
  role: 'CUSTOMER',
  contextId: null,
  contextName: null,
} satisfies RolePayload

const managerRole = {
  roleId: 'role-002',
  role: 'MANAGER',
  contextId: '770e8400-e29b-41d4-a716-446655440002',
  contextName: 'Spizzala',
} satisfies RolePayload

const registerSuccess = {
  id: userSummary.id,
  name: userSummary.name,
  email: userSummary.email,
  username: userSummary.username,
  role: 'CUSTOMER',
  sex: 'MALE',
  birthDate: '1990-05-15',
  province: 'Tunis',
  age: 35,
  createdAt: '2026-03-31T09:00:00Z',
} satisfies AuthRegisterSuccessResponse

const singleRoleLogin = {
  accessToken: 'access.jwt.token',
  refreshToken: 'refresh.jwt.token',
  expiresIn: 900,
  tokenType: 'Bearer',
  user: userSummary,
  roles: [customerRole],
  selectedRole: customerRole,
  requiresRoleSelection: false,
} satisfies AuthLoginAuthenticatedSuccessResponse

const multiRoleLogin = {
  tempToken: 'temp.jwt.token',
  expiresIn: 300,
  tokenType: 'Bearer',
  user: userSummary,
  roles: [customerRole, managerRole],
  requiresRoleSelection: true,
} satisfies AuthLoginRoleSelectionSuccessResponse

const selectRoleSuccess = {
  accessToken: 'manager.access.jwt',
  refreshToken: 'manager.refresh.jwt',
  expiresIn: 900,
  tokenType: 'Bearer',
  selectedRole: managerRole,
} satisfies AuthSelectRoleSuccessResponse

const myRolesSuccess = {
  userId: userSummary.id,
  email: userSummary.email,
  roles: [
    {
      ...customerRole,
      isActive: true,
      createdAt: '2025-01-10T08:00:00Z',
    },
    {
      ...managerRole,
      isActive: true,
      createdAt: '2025-06-15T10:00:00Z',
    },
  ],
  currentRole: managerRole,
} satisfies AuthMyRolesSuccessResponse

const refreshSuccess = {
  accessToken: 'refreshed.access.jwt',
  expiresIn: 900,
  tokenType: 'Bearer',
} satisfies AuthRefreshSuccessResponse

const logoutSuccess = {
  message: 'Logged out successfully',
} satisfies AuthLogoutSuccessResponse

const validationError = {
  error: {
    code: 'VALIDATION_ERROR',
    message: 'Validation failed',
    details: [
      {
        field: 'email',
        message: 'Email is required',
      },
    ],
  },
  traceId: 'trace-auth-register-001',
  timestamp: '2026-03-31T09:05:00Z',
  path: '/v1/auth/register',
} satisfies AuthErrorResponse

const forbiddenError = {
  error: {
    code: 'FORBIDDEN',
    message: 'Forbidden',
  },
  traceId: 'trace-auth-roles-001',
  timestamp: '2026-03-31T09:06:00Z',
  path: '/v1/auth/my-roles',
} satisfies AuthErrorResponse

const expectCanonicalErrorEnvelope = (
  fixture: AuthErrorResponse,
  expectedCode: string,
  expectedPath: string,
) => {
  expect(fixture).toMatchObject({
    error: {
      code: expectedCode,
      message: expect.any(String),
    },
    traceId: expect.any(String),
    timestamp: expect.any(String),
    path: expectedPath,
  })

  fixture.error.details?.forEach((detail) => {
    expect(detail).toMatchObject({
      message: expect.any(String),
    })
  })
}

const getLoginBranch = (response: AuthLoginSuccessResponse) =>
  response.requiresRoleSelection ? 'role-selection' : 'authenticated'

describe('POST /v1/auth/login', () => {
  it('accepts the single-role authenticated success payload', () => {
    expect(singleRoleLogin).toMatchObject({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      tokenType: 'Bearer',
      requiresRoleSelection: false,
      user: {
        id: expect.any(String),
        name: expect.any(String),
        email: expect.any(String),
      },
      roles: [
        {
          roleId: expect.any(String),
          role: 'CUSTOMER',
        },
      ],
    })
  })

  it('accepts the multi-role selection success payload', () => {
    expect(multiRoleLogin).toMatchObject({
      tempToken: expect.any(String),
      tokenType: 'Bearer',
      requiresRoleSelection: true,
      roles: [
        {
          roleId: expect.any(String),
          role: 'CUSTOMER',
        },
        {
          roleId: expect.any(String),
          role: 'MANAGER',
          contextName: 'Spizzala',
        },
      ],
    })
  })

  it('keeps the login branches discriminated by requiresRoleSelection and token field', () => {
    expect(getLoginBranch(singleRoleLogin)).toBe('authenticated')
    expect(getLoginBranch(multiRoleLogin)).toBe('role-selection')

    expect(Object.hasOwn(singleRoleLogin, 'tempToken')).toBe(false)
    expect(Object.hasOwn(multiRoleLogin, 'accessToken')).toBe(false)
    expect(Object.hasOwn(multiRoleLogin, 'refreshToken')).toBe(false)
  })
})

describe('POST /v1/auth/register', () => {
  it('accepts the register success payload shape', () => {
    expect(registerSuccess).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      email: expect.any(String),
      username: expect.any(String),
      role: 'CUSTOMER',
      createdAt: expect.any(String),
    })
  })

  it('accepts validation failures in the canonical error envelope', () => {
    expectCanonicalErrorEnvelope(
      validationError,
      'VALIDATION_ERROR',
      '/v1/auth/register',
    )
    expect(validationError.error.details).toEqual([
      {
        field: 'email',
        message: 'Email is required',
      },
    ])
  })
})

describe('POST /v1/auth/select-role', () => {
  it('accepts the role selection success payload', () => {
    expect(selectRoleSuccess).toMatchObject({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      tokenType: 'Bearer',
      selectedRole: {
        roleId: expect.any(String),
        role: 'MANAGER',
        contextName: 'Spizzala',
      },
    })
  })
})

describe('GET /v1/auth/my-roles', () => {
  it('accepts the authenticated role enumeration payload', () => {
    expect(myRolesSuccess).toMatchObject({
      userId: expect.any(String),
      email: expect.any(String),
      currentRole: {
        roleId: expect.any(String),
        role: 'MANAGER',
      },
    })

    expect(myRolesSuccess.roles).toHaveLength(2)
    expect(myRolesSuccess.roles[1]).toMatchObject({
      roleId: expect.any(String),
      role: 'MANAGER',
      isActive: true,
      createdAt: expect.any(String),
    })
  })

  it('accepts auth failures in the canonical error envelope', () => {
    expectCanonicalErrorEnvelope(forbiddenError, 'FORBIDDEN', '/v1/auth/my-roles')
  })
})

describe('POST /v1/auth/refresh', () => {
  it('accepts the refresh success payload', () => {
    expect(refreshSuccess).toMatchObject({
      accessToken: expect.any(String),
      expiresIn: 900,
      tokenType: 'Bearer',
    })
  })
})

describe('POST /v1/auth/logout', () => {
  it('accepts the logout success payload', () => {
    expect(logoutSuccess).toMatchObject({
      message: expect.any(String),
    })
  })
})