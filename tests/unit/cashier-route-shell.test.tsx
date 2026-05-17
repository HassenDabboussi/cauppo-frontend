import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { CashierRouteShell } from '@/routes/route-shell'

vi.mock('@/app/providers/auth-session-provider', () => ({
  useAuthSession: () => ({
    tokenSet: { accessToken: 'cashier-access-token', refreshToken: 'cashier-refresh-token' },
    binding: {
      issuer: 'https://auth.cauppo.localhost',
      subject: 'cashier-subject-001',
      sid: 'cashier-session-001',
      clientId: 'frontend-client',
      authTime: '2026-05-05T09:00:00.000Z',
      sessionExpiresAt: '2026-05-05T17:00:00.000Z',
      refreshExpiresAt: '2026-05-12T09:00:00.000Z',
    },
    roles: [
      {
        roleId: 'role-cashier-001',
        role: 'CASHIER',
        contextId: 'restaurant-001',
        contextType: 'RESTAURANT',
        contextName: 'North Star Bistro',
      },
    ],
    activeRole: {
      activeRoleSessionRef: 'active-role-session-ref-cashier-001',
      sessionVersion: 1,
      selectedRole: {
        roleId: 'role-cashier-001',
        role: 'CASHIER',
        contextId: 'restaurant-001',
        contextType: 'RESTAURANT',
        contextName: 'North Star Bistro',
      },
      createdAt: '2026-05-05T09:00:00.000Z',
      idleExpiresAt: '2026-05-05T17:00:00.000Z',
      absoluteExpiresAt: '2026-05-12T09:00:00.000Z',
    },
    authEntry: { status: 'idle' },
    recovery: null,
    accessToken: 'cashier-access-token',
    idToken: 'cashier-id-token',
    userName: 'Counter Cashier',
    isAuthEntryPending: false,
    isInitialized: true,
    isAuthenticated: true,
    isRoleReady: true,
    primaryRoleLabel: 'North Star Bistro',
    postAuthResolution: {
      state: 'direct-land',
      destination: '/cashier',
      selectedRole: {
        roleId: 'role-cashier-001',
        role: 'CASHIER',
        contextId: 'restaurant-001',
        contextType: 'RESTAURANT',
        contextName: 'North Star Bistro',
      },
      roles: [
        {
          roleId: 'role-cashier-001',
          role: 'CASHIER',
          contextId: 'restaurant-001',
          contextType: 'RESTAURANT',
          contextName: 'North Star Bistro',
        },
      ],
    },
    clearRecoveryNotice: vi.fn(),
    hasRole: (role: string) => role === 'CASHIER',
  }),
}))

vi.mock('@/pages/cashier/cashier-layout', () => ({
  CashierLayout: () => <div data-testid='cashier-layout'>Cashier layout rendered</div>,
}))

describe('cashier route shell', () => {
  it('renders cashier routes once direct-land has an active CASHIER role', () => {
    render(
      <MemoryRouter initialEntries={['/cashier']}>
        <Routes>
          <Route element={<CashierRouteShell />} path='/cashier' />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByTestId('cashier-layout')).toBeInTheDocument()
  })
})
