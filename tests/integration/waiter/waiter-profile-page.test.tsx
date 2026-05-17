import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { WaiterProfilePage } from '@/pages/waiter/waiter-profile-page'

const profileApiMocks = vi.hoisted(() => ({
  useGetUserProfileQuery: vi.fn(),
  useUpdateUserProfileMutation: vi.fn(),
}))

vi.mock('@/services/api/profile-api', () => ({
  useGetUserProfileQuery: profileApiMocks.useGetUserProfileQuery,
  useUpdateUserProfileMutation: profileApiMocks.useUpdateUserProfileMutation,
}))

const profileFixture = {
  id: 'user-waiter-001',
  name: 'Casey Waiter',
  email: 'casey@cauppo.test',
  username: 'casey_w',
  avatarUrl: null,
  roles: [
    {
      roleId: 'role-waiter-001',
      role: 'WAITER',
      contextId: 'rest-001',
      contextType: 'RESTAURANT',
      contextName: 'Cauppo Bistro',
      isActive: true,
    },
  ],
}

function renderProfilePage() {
  return render(<WaiterProfilePage />)
}

describe('waiter profile page', () => {
  const updateProfileSpy = vi.fn()

  beforeEach(() => {
    updateProfileSpy.mockReset()
    updateProfileSpy.mockReturnValue({
      unwrap: () => Promise.resolve({ ...profileFixture, name: 'Updated Name' }),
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

  it('renders profile data including name, email, username, and roles', () => {
    renderProfilePage()

    expect(screen.getByText('Profile')).toBeInTheDocument()
    expect(screen.getByText('Casey Waiter')).toBeInTheDocument()
    expect(screen.getByText('casey@cauppo.test')).toBeInTheDocument()
    expect(screen.getByText('casey_w')).toBeInTheDocument()
    expect(screen.getByText('WAITER')).toBeInTheDocument()
    expect(screen.getByText('Cauppo Bistro')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('handles a successful profile name update and shows a success alert', async () => {
    renderProfilePage()

    const allButtons = screen.getAllByRole('button')
    fireEvent.click(allButtons[0])

    const nameInput = screen.getByRole('textbox')
    fireEvent.change(nameInput, { target: { value: 'Updated Name' } })

    const editButtons = screen.getAllByRole('button')
    fireEvent.click(editButtons[0])

    await waitFor(() => {
      expect(updateProfileSpy).toHaveBeenCalledWith({ name: 'Updated Name' })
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

  it('cancels editing and restores the original name display', () => {
    renderProfilePage()

    const allButtons = screen.getAllByRole('button')
    fireEvent.click(allButtons[0])

    expect(screen.getByRole('textbox')).toBeInTheDocument()

    const editButtons = screen.getAllByRole('button')
    fireEvent.click(editButtons[1])

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByText('Casey Waiter')).toBeInTheDocument()
  })
})
