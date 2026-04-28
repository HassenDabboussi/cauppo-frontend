import type {
  AuthActiveRoleRefreshSuccessResponse,
  AuthActiveRoleSessionSuccessResponse,
  AuthErrorResponse,
  AuthMyRolesSuccessResponse,
  AuthRegisterSuccessResponse,
  AuthUserSummary,
  RolePayload,
} from '../../../contracts/rest/auth.contract'
import { CONTRACT_NOTES } from '../../../contracts/rest/auth.contract'
import { describe, expect, it } from 'vitest'

const userSummary = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Ahmed Khmissi',
  email: 'ahmed@example.com',
  username: 'ahmed_khmissi',
} satisfies AuthUserSummary

const managerRole = {
  roleId: 'role-002',
  role: 'MANAGER',
  contextId: '770e8400-e29b-41d4-a716-446655440002',
  contextType: 'RESTAURANT',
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

const myRolesSuccess = {
  userId: userSummary.id,
  email: userSummary.email,
  roles: [
    {
      ...managerRole,
      isActive: true,
      createdAt: '2025-06-15T10:00:00Z',
    },
  ],
  currentRole: managerRole,
} satisfies AuthMyRolesSuccessResponse

const activeRoleSession = {
  activeRoleSessionRef: 'ars_manager_123',
  sessionVersion: 2,
  selectedRole: managerRole,
  createdAt: '2026-04-24T09:00:00Z',
  idleExpiresAt: '2026-04-24T17:00:00Z',
  absoluteExpiresAt: '2026-05-01T09:00:00Z',
} satisfies AuthActiveRoleSessionSuccessResponse

const activeRoleRefresh = {
  authority: 'USER_SERVICE',
  outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE',
} satisfies AuthActiveRoleRefreshSuccessResponse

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

describe('frontend auth consumer contract', () => {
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

  it('accepts my-roles plus active-role payloads without legacy temp-token continuation fields', () => {
    expect(myRolesSuccess).toMatchObject({
      userId: expect.any(String),
      email: expect.any(String),
      currentRole: {
        roleId: expect.any(String),
        role: 'MANAGER',
        contextType: 'RESTAURANT',
      },
    })

    expect(activeRoleSession).toMatchObject({
      activeRoleSessionRef: expect.any(String),
      sessionVersion: expect.any(Number),
      selectedRole: {
        roleId: expect.any(String),
        role: 'MANAGER',
      },
    })

    expect(activeRoleRefresh).toEqual({
      authority: 'USER_SERVICE',
      outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE',
    })

    expect(Object.hasOwn(activeRoleSession, 'tempToken')).toBe(false)
    expect(Object.hasOwn(activeRoleSession, 'accessToken')).toBe(false)
  })

  it('documents the retired temp-token browser path and the active-role replacement in contract notes', () => {
    expect(CONTRACT_NOTES).toContain(
      'replaces delegated browser callback and temp-token select-role contracts',
    )
    expect(CONTRACT_NOTES).toContain('activeRoleSessionRef')
  })

  it('accepts canonical auth errors in the shared error envelope', () => {
    expect(validationError).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
      },
      traceId: expect.any(String),
      timestamp: expect.any(String),
      path: '/v1/auth/register',
    })
  })
})
