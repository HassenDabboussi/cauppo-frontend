import type {
  AuthLogoutRoutingOutcome,
  AuthPostLoginHydrationOutcome,
  AuthPostLoginRefreshOutcome,
} from '../../../contracts/rest/auth.contract'
import { CONTRACT_NOTES } from '../../../contracts/rest/auth.contract'
import { describe, expect, it } from 'vitest'

const customerDirectLanding = {
  authority: 'USER_SERVICE',
  outcome: 'DIRECT_LANDING',
  destination: '/scanner',
  selectedRole: {
    roleId: 'role-customer-001',
    role: 'CUSTOMER',
    contextId: null,
    contextType: null,
    contextName: null,
  },
  activeRoles: [
    {
      roleId: 'role-customer-001',
      role: 'CUSTOMER',
      contextId: null,
      contextType: null,
      contextName: null,
      isActive: true,
      createdAt: '2026-04-25T12:00:00Z',
    },
  ],
} satisfies AuthPostLoginHydrationOutcome

const multiRoleRoutePicker = {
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
      createdAt: '2026-04-25T12:00:00Z',
    },
    {
      roleId: 'role-manager-002',
      role: 'MANAGER',
      contextId: 'restaurant-123',
      contextType: 'RESTAURANT',
      contextName: 'Spizzala',
      isActive: true,
      createdAt: '2026-04-25T12:05:00Z',
    },
  ],
} satisfies AuthPostLoginHydrationOutcome

const accessLost = {
  authority: 'USER_SERVICE',
  outcome: 'ACCESS_LOST',
  destination: '/login',
  reason: 'NO_ACTIVE_ROLES',
  activeRoles: [],
} satisfies AuthPostLoginHydrationOutcome

const refreshReevaluation = {
  authority: 'USER_SERVICE',
  outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE',
} satisfies AuthPostLoginRefreshOutcome

const refreshExpired = {
  authority: 'USER_SERVICE',
  outcome: 'SIGN_IN_REQUIRED',
  destination: '/login',
  reason: 'SESSION_EXPIRED',
} satisfies AuthPostLoginRefreshOutcome

const logoutOutcome = {
  authority: 'USER_SERVICE',
  authenticationState: 'SIGNED_OUT',
  destination: '/login',
} satisfies AuthLogoutRoutingOutcome

describe('frontend post-login routing consumer contract', () => {
  it('accepts authoritative direct landing for a single active CUSTOMER role and freezes /scanner as the customer destination', () => {
    expect(customerDirectLanding).toMatchObject({
      authority: 'USER_SERVICE',
      outcome: 'DIRECT_LANDING',
      destination: '/scanner',
      selectedRole: {
        role: 'CUSTOMER',
        contextId: null,
      },
    })

    expect(customerDirectLanding.activeRoles).toHaveLength(1)
    expect(Object.hasOwn(customerDirectLanding, 'requiresRoleSelection')).toBe(false)
  })

  it('accepts /role-picker only when the authoritative payload carries two or more active roles', () => {
    expect(multiRoleRoutePicker).toMatchObject({
      authority: 'USER_SERVICE',
      outcome: 'ROLE_PICKER',
      destination: '/role-picker',
    })

    expect(multiRoleRoutePicker.activeRoles).toHaveLength(2)
    expect(Object.hasOwn(multiRoleRoutePicker, 'selectedRole')).toBe(false)
  })

  it('fails closed into access-lost when no active role remains authoritative', () => {
    expect(accessLost).toEqual({
      authority: 'USER_SERVICE',
      outcome: 'ACCESS_LOST',
      destination: '/login',
      reason: 'NO_ACTIVE_ROLES',
      activeRoles: [],
    })
  })

  it('freezes refresh outcomes as either authoritative re-evaluation or sign-in recovery', () => {
    expect(refreshReevaluation).toEqual({
      authority: 'USER_SERVICE',
      outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE',
    })

    expect(refreshExpired).toEqual({
      authority: 'USER_SERVICE',
      outcome: 'SIGN_IN_REQUIRED',
      destination: '/login',
      reason: 'SESSION_EXPIRED',
    })
  })

  it('freezes logout as an explicit signed-out transition back to /login', () => {
    expect(logoutOutcome).toEqual({
      authority: 'USER_SERVICE',
      authenticationState: 'SIGNED_OUT',
      destination: '/login',
    })
  })

  it('documents the routing fence in contract notes', () => {
    expect(CONTRACT_NOTES).toContain(
      'post-auth hydration as a user-service-authored route decision',
    )
    expect(CONTRACT_NOTES).toContain('/role-picker')
    expect(CONTRACT_NOTES).toContain('/scanner')
    expect(CONTRACT_NOTES).toContain('Refresh is explicit at the consumer boundary')
    expect(CONTRACT_NOTES).toContain('Logout is explicit at the consumer boundary')
  })
})
