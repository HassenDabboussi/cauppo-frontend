import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ManagerSidebar } from '@/components/manager/manager-sidebar'
import { ManagerProfilePage } from '@/pages/manager/manager-profile-page'

const profileApiMocks = vi.hoisted(() => ({
  useGetUserProfileQuery: vi.fn(),
  useUpdateUserProfileMutation: vi.fn(),
}))

vi.mock('@/services/api/profile-api', () => ({
  useGetUserProfileQuery: profileApiMocks.useGetUserProfileQuery,
  useUpdateUserProfileMutation: profileApiMocks.useUpdateUserProfileMutation,
}))

const profileFixture = {
  id: 'user-manager-001',
  name: 'Ava Manager',
  email: 'ava.manager@cauppo.test',
  username: 'ava_manager',
  avatarUrl: null,
  roles: [
    {
      roleId: 'role-manager-001',
      role: 'MANAGER',
      contextId: 'rest-001',
      contextType: 'RESTAURANT',
      contextName: 'North Star Bistro',
      isActive: true,
    },
  ],
}

function renderProfilePage() {
  return render(
    <MemoryRouter initialEntries={['/manager/profile']}>
      <ManagerProfilePage />
    </MemoryRouter>,
  )
}

describe('manager profile page', () => {
  const updateProfileSpy = vi.fn()

  beforeEach(() => {
    updateProfileSpy.mockReset()
    updateProfileSpy.mockReturnValue({
      unwrap: () => Promise.resolve({ ...profileFixture, name: 'Updated Manager' }),
    })

    profileApiMocks.useGetUserProfileQuery.mockReturnValue({
      data: profileFixture,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })

    profileApiMocks.useUpdateUserProfileMutation.mockReturnValue([
      updateProfileSpy,
      { isLoading: false },
    ])
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders profile data including name, email, username, and active role context', () => {
    renderProfilePage()

    expect(screen.getByText('Profile')).toBeInTheDocument()
    expect(screen.getByText('Ava Manager')).toBeInTheDocument()
    expect(screen.getByText('ava.manager@cauppo.test')).toBeInTheDocument()
    expect(screen.getByText('ava_manager')).toBeInTheDocument()
    expect(screen.getByText('MANAGER')).toBeInTheDocument()
    expect(screen.getByText('North Star Bistro')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('handles a successful profile name update and shows a success alert', async () => {
    renderProfilePage()

    const allButtons = screen.getAllByRole('button')
    fireEvent.click(allButtons[0])

    const nameInput = screen.getByRole('textbox')
    fireEvent.change(nameInput, { target: { value: 'Updated Manager' } })

    const editButtons = screen.getAllByRole('button')
    fireEvent.click(editButtons[0])

    await waitFor(() => {
      expect(updateProfileSpy).toHaveBeenCalledWith({ name: 'Updated Manager' })
    })

    expect(await screen.findByText('Profile updated successfully.')).toBeInTheDocument()
  })

  it('shows a validation error when saving an empty name', async () => {
    renderProfilePage()

    const allButtons = screen.getAllByRole('button')
    fireEvent.click(allButtons[0])

    const nameInput = screen.getByRole('textbox')
    fireEvent.change(nameInput, { target: { value: '   ' } })

    const editButtons = screen.getAllByRole('button')
    fireEvent.click(editButtons[0])

    await waitFor(() => {
      expect(screen.getByText('Name is required')).toBeInTheDocument()
    })

    expect(updateProfileSpy).not.toHaveBeenCalled()
  })

  it('shows an error alert when the profile update API call fails', async () => {
    updateProfileSpy.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          data: { error: { message: 'Display name is already in use.' } },
        }),
    })

    renderProfilePage()

    const allButtons = screen.getAllByRole('button')
    fireEvent.click(allButtons[0])

    const nameInput = screen.getByRole('textbox')
    fireEvent.change(nameInput, { target: { value: 'Duplicate Name' } })

    const editButtons = screen.getAllByRole('button')
    fireEvent.click(editButtons[0])

    expect(await screen.findByText('Display name is already in use.')).toBeInTheDocument()
  })

  it('keeps profile navigation distinct from restaurant settings in the manager shell', () => {
    render(
      <MemoryRouter initialEntries={['/manager/profile']}>
        <ManagerSidebar
          managerName='Ava Manager'
          onLogout={vi.fn()}
          restaurantName='North Star Bistro'
        />
      </MemoryRouter>,
    )

    const profileLink = screen.getByRole('link', { name: 'Profile' })
    const settingsLink = screen.getByRole('link', { name: 'Settings' })

    expect(profileLink).toHaveAttribute('href', '/manager/profile')
    expect(settingsLink).toHaveAttribute('href', '/manager/settings')
    expect(profileLink.className).toContain('bg-primary/10')
    expect(settingsLink.className).not.toContain('bg-primary/10')
  })
})
