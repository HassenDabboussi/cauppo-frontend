import { describe, expect, it } from 'vitest'

import {
  createPostLoginRefreshReevaluationOutcome,
  createPostLoginRefreshSignInRequiredOutcome,
  deriveEligibleRoles,
  resolveAuthoritativePostLoginHydrationOutcome,
  resolvePostAuthResolution,
} from '@/components/auth/auth-helpers'
import type { AuthMyRolesSuccessResponse, RolePayload } from '@/contracts/rest/auth.contract'

const customerRole: RolePayload = {
  roleId: 'role-customer-001',
  role: 'CUSTOMER',
  contextId: null,
  contextType: null,
  contextName: null,
}

const managerRole: RolePayload = {
  roleId: 'role-manager-002',
  role: 'MANAGER',
  contextId: 'restaurant-123',
  contextType: 'RESTAURANT',
  contextName: 'Downtown Kitchen',
}

function createRolesResponse(
  roles: AuthMyRolesSuccessResponse['roles'],
  currentRole: RolePayload,
): AuthMyRolesSuccessResponse {
  return {
    userId: 'user-1',
    email: 'customer@cauppo.test',
    currentRole,
    roles,
  }
}

describe('post-auth routing contract adapters', () => {
  it('fails closed when the current role is no longer active', () => {
    const response = createRolesResponse(
      [
        {
          ...customerRole,
          isActive: false,
          createdAt: '2026-04-25T12:00:00Z',
        },
      ],
      customerRole,
    )

    expect(deriveEligibleRoles(response)).toEqual([])
    expect(resolveAuthoritativePostLoginHydrationOutcome(response)).toEqual({
      authority: 'USER_SERVICE',
      outcome: 'ACCESS_LOST',
      destination: '/login',
      reason: 'ACTIVE_ROLES_REVOKED',
      activeRoles: [],
    })
  })

  it('freezes single-role CUSTOMER landing on /scanner', () => {
    const response = createRolesResponse(
      [
        {
          ...customerRole,
          isActive: true,
          createdAt: '2026-04-25T12:00:00Z',
        },
      ],
      customerRole,
    )

    expect(resolveAuthoritativePostLoginHydrationOutcome(response)).toMatchObject({
      authority: 'USER_SERVICE',
      outcome: 'DIRECT_LANDING',
      destination: '/scanner',
      selectedRole: {
        roleId: customerRole.roleId,
        role: 'CUSTOMER',
      },
    })
  })

  it('keeps /role-picker reserved for multi-role hydration outcomes', () => {
    const response = createRolesResponse(
      [
        {
          ...customerRole,
          isActive: true,
          createdAt: '2026-04-25T12:00:00Z',
        },
        {
          ...managerRole,
          isActive: true,
          createdAt: '2026-04-25T12:05:00Z',
        },
      ],
      managerRole,
    )

    expect(resolveAuthoritativePostLoginHydrationOutcome(response)).toMatchObject({
      authority: 'USER_SERVICE',
      outcome: 'ROLE_PICKER',
      destination: '/role-picker',
    })
  })

  it('shows role-set re-evaluation while a resolved session is being re-checked', () => {
    const response = createRolesResponse(
      [
        {
          ...customerRole,
          isActive: true,
          createdAt: '2026-04-25T12:00:00Z',
        },
      ],
      customerRole,
    )

    const hydrationOutcome = resolveAuthoritativePostLoginHydrationOutcome(response)

    expect(
      resolvePostAuthResolution({
        isAuthenticated: true,
        isRestoring: false,
        isHydratingRoles: true,
        activeRole: null,
        roles: [customerRole],
        recovery: null,
        accessLost: false,
        hydrationOutcome,
        refreshOutcome: createPostLoginRefreshReevaluationOutcome(),
      }),
    ).toMatchObject({
      state: 'role-set-change',
      destination: null,
    })
  })

  it('keeps expired-session recovery fail-closed at the routing boundary', () => {
    expect(
      resolvePostAuthResolution({
        isAuthenticated: true,
        isRestoring: false,
        isHydratingRoles: false,
        activeRole: null,
        roles: [],
        recovery: null,
        accessLost: false,
        hydrationOutcome: null,
        refreshOutcome: createPostLoginRefreshSignInRequiredOutcome('SESSION_EXPIRED'),
      }),
    ).toMatchObject({
      state: 'expired-session',
      destination: '/login',
    })
  })
})
