import { describe, expect, it } from 'vitest'

import {
  shouldClearSessionFromMyRolesError,
  shouldHydrateMyRolesQuery,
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
})
