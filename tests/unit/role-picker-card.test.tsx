import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { RolePickerCard } from '@/components/auth/role-picker-card'
import type { RolePayload } from '@/contracts/rest/auth.contract'

const roles: RolePayload[] = [
  {
    roleId: 'role-customer-001',
    role: 'CUSTOMER',
    contextId: null,
    contextType: null,
    contextName: null,
  },
  {
    roleId: 'role-manager-002',
    role: 'MANAGER',
    contextId: 'restaurant-123',
    contextType: 'RESTAURANT',
    contextName: 'Downtown Kitchen',
  },
  {
    roleId: 'role-owner-003',
    role: 'OWNER',
    contextId: 'organization-456',
    contextType: 'ORGANIZATION',
    contextName: 'Cauppo Group',
  },
]

function RolePickerHarness() {
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(roles[0].roleId)

  return (
    <RolePickerCard
      firstName='Amina'
      isLoading={false}
      isSubmitting={false}
      notice={{
        title: 'Session notice',
        description: 'Choose the role and scope you want to continue with.',
      }}
      onContinue={vi.fn()}
      onLogout={vi.fn()}
      onSelect={setSelectedRoleId}
      roles={roles}
      selectedRoleId={selectedRoleId}
    />
  )
}

describe('RolePickerCard', () => {
  it('groups active roles by scope and shows explicit context labels', () => {
    render(<RolePickerHarness />)

    expect(screen.getByText('Personal scope')).toBeInTheDocument()
    expect(screen.getByText('Restaurant scope')).toBeInTheDocument()
    expect(screen.getByText('Organization scope')).toBeInTheDocument()
    expect(screen.getByText('Personal account')).toBeInTheDocument()
    expect(screen.getByText('Downtown Kitchen')).toBeInTheDocument()
    expect(screen.getByText('Cauppo Group')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
  })

  it('requires an explicit role selection and updates the checked radio when the user changes scope', async () => {
    const user = userEvent.setup()

    render(<RolePickerHarness />)

    const customerRadio = screen.getByRole('radio', { name: /customer/i })
    const ownerRadio = screen.getByRole('radio', { name: /owner/i })

    expect(customerRadio).toBeChecked()
    expect(ownerRadio).not.toBeChecked()

    await user.click(ownerRadio)

    expect(ownerRadio).toBeChecked()
    expect(customerRadio).not.toBeChecked()
    expect(
      screen.getByText('Choose the role and scope you want to continue with.'),
    ).toBeInTheDocument()
  })
})
