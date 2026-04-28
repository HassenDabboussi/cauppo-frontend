import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { OwnerRouteShell } from '@/routes/route-shell'

vi.mock('@/app/providers/auth-session-provider', () => ({
  useAuthSession: () => ({
    tokenSet: { accessToken: 'owner-access-token', refreshToken: 'owner-refresh-token' },
    binding: {
      issuer: 'https://auth.cauppo.localhost',
      subject: 'owner-subject-001',
      sid: 'owner-session-001',
      clientId: 'frontend-client',
      authTime: '2026-04-26T09:00:00.000Z',
      sessionExpiresAt: '2026-04-26T17:00:00.000Z',
      refreshExpiresAt: '2026-05-03T09:00:00.000Z',
    },
    roles: [
      {
        roleId: 'role-owner-001',
        role: 'OWNER',
        contextId: 'organization-001',
        contextType: 'ORGANIZATION',
        contextName: 'Cauppo Test Ownership Group',
      },
    ],
    activeRole: {
      activeRoleSessionRef: 'active-role-session-ref-001',
      sessionVersion: 1,
      selectedRole: {
        roleId: 'role-owner-001',
        role: 'OWNER',
        contextId: 'organization-001',
        contextType: 'ORGANIZATION',
        contextName: 'Cauppo Test Ownership Group',
      },
      createdAt: '2026-04-26T09:00:00.000Z',
      idleExpiresAt: '2026-04-26T17:00:00.000Z',
      absoluteExpiresAt: '2026-05-03T09:00:00.000Z',
    },
    authEntry: { status: 'idle' },
    recovery: null,
    accessToken: 'owner-access-token',
    idToken: 'owner-id-token',
    userName: 'Test Owner',
    isAuthEntryPending: false,
    isInitialized: true,
    isAuthenticated: true,
    isRoleReady: true,
    primaryRoleLabel: 'Cauppo Test Ownership Group',
    postAuthResolution: {
      state: 'direct-land',
      destination: '/owner',
      selectedRole: {
        roleId: 'role-owner-001',
        role: 'OWNER',
        contextId: 'organization-001',
        contextType: 'ORGANIZATION',
        contextName: 'Cauppo Test Ownership Group',
      },
      roles: [
        {
          roleId: 'role-owner-001',
          role: 'OWNER',
          contextId: 'organization-001',
          contextType: 'ORGANIZATION',
          contextName: 'Cauppo Test Ownership Group',
        },
      ],
    },
    clearRecoveryNotice: vi.fn(),
    hasRole: (role: string) => role === 'OWNER',
  }),
}))

vi.mock('@/pages/owner/owner-layout', () => ({
  OwnerLayout: () => <div data-testid='owner-layout'>Owner layout rendered</div>,
}))

describe('route shell role boundary', () => {
  it('renders owner routes once direct-land has an active OWNER role', () => {
    render(
      <MemoryRouter initialEntries={['/owner']}>
        <Routes>
          <Route element={<OwnerRouteShell />} path='/owner' />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByTestId('owner-layout')).toBeInTheDocument()
  })
})
