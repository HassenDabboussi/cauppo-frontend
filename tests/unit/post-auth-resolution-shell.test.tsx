import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { PostAuthResolutionShell } from '@/components/auth/post-auth-resolution-shell'
import type { RolePayload } from '@/contracts/rest/auth.contract'

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

const customerRole: RolePayload = {
  roleId: 'role-customer-001',
  role: 'CUSTOMER',
  contextId: null,
  contextType: null,
  contextName: null,
}

describe('PostAuthResolutionShell', () => {
  it('keeps the user inside the loading shell while auth resolution is pending', () => {
    const { container } = render(<PostAuthResolutionShell state='loading' />)

    expect(screen.getAllByText('Checking your access')).toHaveLength(2)
    expect(
      screen.getAllByText(
        'Cauppo is confirming the correct workspace before any protected content is shown.',
      ),
    ).toHaveLength(2)
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.queryByText('Choose your workspace')).not.toBeInTheDocument()
  })

  it('shows direct-land confirmation for a single-role CUSTOMER with a disabled continuation affordance', () => {
    render(<PostAuthResolutionShell selectedRole={customerRole} state='direct-land' />)

    expect(screen.getAllByText('Continuing to your workspace')).toHaveLength(2)
    expect(screen.getByText('Workspace confirmed')).toBeInTheDocument()
    expect(screen.getByText('CUSTOMER · Personal access')).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Continuing...',
      }),
    ).toBeDisabled()
  })

  it('renders explicit fail-closed recovery states for access loss and expired sessions', () => {
    const retryAccess = vi.fn()
    const logoutAccess = vi.fn()
    const retryExpired = vi.fn()
    const logoutExpired = vi.fn()

    const { rerender } = render(
      <PostAuthResolutionShell
        state='access-lost'
        primaryAction={{ label: 'Sign in again', onClick: retryAccess }}
        secondaryAction={{ label: 'Log out', onClick: logoutAccess }}
      />,
    )

    expect(screen.getAllByText('Your access has changed')).toHaveLength(2)
    expect(screen.getByText('Access no longer available')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in again' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()

    rerender(
      <PostAuthResolutionShell
        state='expired-session'
        primaryAction={{ label: 'Go to login', onClick: retryExpired }}
        secondaryAction={{ label: 'Log out', onClick: logoutExpired }}
      />,
    )

    expect(screen.getAllByText('Please sign in again')).toHaveLength(2)
    expect(screen.getAllByText('Session expired')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Go to login' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
  })

  it('represents role-set re-evaluation as a distinct auth-shell state', () => {
    render(<PostAuthResolutionShell state='role-set-change' />)

    expect(screen.getAllByText('Refreshing your workspace choice')).toHaveLength(2)
    expect(screen.getAllByText('Access updated')).toHaveLength(2)
    expect(
      screen.getByText(
        'Cauppo detected an updated role set and is re-checking the approved workspace destination before navigation continues.',
      ),
    ).toBeInTheDocument()
  })
})
