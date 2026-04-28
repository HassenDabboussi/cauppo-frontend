import { describe, expect, it } from 'vitest'

import {
  buildRoleHydrationSessionKey,
  resolveActiveRoleSummaryFromRead,
  shouldClearSessionFromMyRolesError,
  shouldHydrateMyRolesQuery,
  shouldResetRoleHydrationForFreshSession,
} from '@/app/providers/auth-session-provider'

describe('auth session provider role hydration guards', () => {
  it('skips my-roles hydration when the session already has roles', () => {
    expect(
      shouldHydrateMyRolesQuery({
        isRestoring: false,
        rolesLength: 1,
        token: 'owner-token',
      }),
    ).toBe(false)
  })

  it('hydrates my-roles when a restored session still needs role context', () => {
    expect(
      shouldHydrateMyRolesQuery({
        isRestoring: false,
        rolesLength: 0,
        token: 'owner-token',
      }),
    ).toBe(true)
  })

  it('restarts my-roles hydration for a new callback session after a previous session already resolved', () => {
    const previousSessionKey = buildRoleHydrationSessionKey({
      accessToken: 'old-owner-token',
      binding: {
        issuer: 'https://auth.cauppo.localhost',
        subject: 'owner-subject-001',
        sid: 'owner-session-001',
        clientId: 'frontend-client',
        authTime: '2026-04-26T08:00:00.000Z',
        sessionExpiresAt: '2026-04-26T16:00:00.000Z',
        refreshExpiresAt: '2026-05-03T08:00:00.000Z',
      },
    })

    const sessionKey = buildRoleHydrationSessionKey({
      accessToken: 'fresh-owner-token',
      binding: {
        issuer: 'https://auth.cauppo.localhost',
        subject: 'owner-subject-001',
        sid: 'owner-session-002',
        clientId: 'frontend-client',
        authTime: '2026-04-26T09:00:00.000Z',
        sessionExpiresAt: '2026-04-26T17:00:00.000Z',
        refreshExpiresAt: '2026-05-03T09:00:00.000Z',
      },
    })

    expect(
      shouldResetRoleHydrationForFreshSession({
        currentStatus: 'resolved',
        hasRecovery: false,
        hasSelectedRole: false,
        previousSessionKey,
        rolesLength: 0,
        sessionKey,
      }),
    ).toBe(true)
  })

  it('does not reset hydration when the current session already has hydrated roles', () => {
    const sessionKey = buildRoleHydrationSessionKey({
      accessToken: 'fresh-owner-token',
      binding: {
        issuer: 'https://auth.cauppo.localhost',
        subject: 'owner-subject-001',
        sid: 'owner-session-002',
        clientId: 'frontend-client',
        authTime: '2026-04-26T09:00:00.000Z',
        sessionExpiresAt: '2026-04-26T17:00:00.000Z',
        refreshExpiresAt: '2026-05-03T09:00:00.000Z',
      },
    })

    expect(
      shouldResetRoleHydrationForFreshSession({
        currentStatus: 'resolved',
        hasRecovery: false,
        hasSelectedRole: false,
        previousSessionKey: null,
        rolesLength: 2,
        sessionKey,
      }),
    ).toBe(false)
  })

  it('does not clear an established session from a my-roles unauthorized error', () => {
    expect(
      shouldClearSessionFromMyRolesError({
        error: { code: 'HTTP_401', message: 'Unauthorized', status: 401 },
        isError: true,
        shouldHydrateRoles: false,
        token: 'owner-token',
      }),
    ).toBe(false)
  })

  it('clears a restored session when role hydration is unauthorized', () => {
    expect(
      shouldClearSessionFromMyRolesError({
        error: { code: 'HTTP_401', message: 'Unauthorized', status: 401 },
        isError: true,
        shouldHydrateRoles: true,
        token: 'owner-token',
      }),
    ).toBe(true)
  })

  it('hydrates the stored active-role carrier from authoritative direct-landing read metadata', () => {
    expect(
      resolveActiveRoleSummaryFromRead({
        previous: null,
        response: {
          outcome: {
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
                createdAt: '2026-04-26T00:00:00.000Z',
              },
            ],
          },
          session: {
            activeRoleSessionRef: 'active-role-session-ref-001',
            sessionVersion: 2,
            createdAt: '2026-04-26T00:00:00.000Z',
            idleExpiresAt: '2026-04-26T08:00:00.000Z',
            absoluteExpiresAt: '2026-05-03T00:00:00.000Z',
          },
        },
      }),
    ).toEqual({
      activeRoleSessionRef: 'active-role-session-ref-001',
      sessionVersion: 2,
      selectedRole: {
        roleId: 'role-customer-001',
        role: 'CUSTOMER',
        contextId: null,
        contextType: null,
        contextName: null,
      },
      createdAt: '2026-04-26T00:00:00.000Z',
      idleExpiresAt: '2026-04-26T08:00:00.000Z',
      absoluteExpiresAt: '2026-05-03T00:00:00.000Z',
    })
  })

  it('preserves the stored active-role carrier when a role-picker read still includes the selected role', () => {
    expect(
      resolveActiveRoleSummaryFromRead({
        previous: {
          activeRoleSessionRef: 'active-role-session-ref-001',
          sessionVersion: 1,
          selectedRole: {
            roleId: 'role-customer-001',
            role: 'CUSTOMER',
            contextId: null,
            contextType: null,
            contextName: null,
          },
          createdAt: '2026-04-26T00:00:00.000Z',
          idleExpiresAt: '2026-04-26T08:00:00.000Z',
          absoluteExpiresAt: '2026-05-03T00:00:00.000Z',
        },
        response: {
          outcome: {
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
                createdAt: '2026-04-26T00:00:00.000Z',
              },
              {
                roleId: 'role-manager-001',
                role: 'MANAGER',
                contextId: 'restaurant-001',
                contextType: 'RESTAURANT',
                contextName: 'Spizzala',
                isActive: true,
                createdAt: '2026-04-26T00:05:00.000Z',
              },
            ],
          },
          session: {
            activeRoleSessionRef: 'active-role-session-ref-002',
            sessionVersion: 2,
            createdAt: '2026-04-26T00:00:00.000Z',
            idleExpiresAt: '2026-04-26T08:00:00.000Z',
            absoluteExpiresAt: '2026-05-03T00:00:00.000Z',
          },
        },
      }),
    ).toEqual({
      activeRoleSessionRef: 'active-role-session-ref-002',
      sessionVersion: 2,
      selectedRole: {
        roleId: 'role-customer-001',
        role: 'CUSTOMER',
        contextId: null,
        contextType: null,
        contextName: null,
      },
      createdAt: '2026-04-26T00:00:00.000Z',
      idleExpiresAt: '2026-04-26T08:00:00.000Z',
      absoluteExpiresAt: '2026-05-03T00:00:00.000Z',
    })
  })

  it('drops the stored active-role carrier when a role-picker read no longer includes the selected role', () => {
    expect(
      resolveActiveRoleSummaryFromRead({
        previous: {
          activeRoleSessionRef: 'active-role-session-ref-001',
          sessionVersion: 1,
          selectedRole: {
            roleId: 'role-owner-001',
            role: 'OWNER',
            contextId: 'organization-001',
            contextType: 'ORGANIZATION',
            contextName: 'Cauppo Test Ownership Group',
          },
          createdAt: '2026-04-26T00:00:00.000Z',
          idleExpiresAt: '2026-04-26T08:00:00.000Z',
          absoluteExpiresAt: '2026-05-03T00:00:00.000Z',
        },
        response: {
          outcome: {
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
                createdAt: '2026-04-26T00:00:00.000Z',
              },
              {
                roleId: 'role-manager-001',
                role: 'MANAGER',
                contextId: 'restaurant-001',
                contextType: 'RESTAURANT',
                contextName: 'Spizzala',
                isActive: true,
                createdAt: '2026-04-26T00:05:00.000Z',
              },
            ],
          },
          session: {
            activeRoleSessionRef: 'active-role-session-ref-002',
            sessionVersion: 2,
            createdAt: '2026-04-26T00:00:00.000Z',
            idleExpiresAt: '2026-04-26T08:00:00.000Z',
            absoluteExpiresAt: '2026-05-03T00:00:00.000Z',
          },
        },
      }),
    ).toBeNull()
  })
})
