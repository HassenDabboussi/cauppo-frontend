import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ManagerMenuWorkspaceResponse } from '@/contracts/rest/manager-menu.contract'
import { ManagerMenuPage } from '@/pages/manager/manager-menu-page'

const menuApiMocks = vi.hoisted(() => ({
  useCreateManagerCategoryMutation: vi.fn(),
  useCreateManagerExtraMutation: vi.fn(),
  useCreateManagerMenuItemMutation: vi.fn(),
  useDeleteManagerCategoryMutation: vi.fn(),
  useDeleteManagerExtraMutation: vi.fn(),
  useDeleteManagerMenuItemImageMutation: vi.fn(),
  useDeleteManagerMenuItemMutation: vi.fn(),
  useManagerMenuWorkspaceQuery: vi.fn(),
  useReorderManagerCategoriesMutation: vi.fn(),
  useUpdateManagerCategoryMutation: vi.fn(),
  useUpdateManagerExtraMutation: vi.fn(),
  useUpdateManagerMenuItemAvailabilityMutation: vi.fn(),
  useUpdateManagerMenuItemMutation: vi.fn(),
  useUploadManagerMenuItemImageMutation: vi.fn(),
}))

vi.mock('@/services/api/menu-api', async () => {
  const actual = await vi.importActual('@/services/api/menu-api')

  return {
    ...actual,
    useCreateManagerCategoryMutation: menuApiMocks.useCreateManagerCategoryMutation,
    useCreateManagerExtraMutation: menuApiMocks.useCreateManagerExtraMutation,
    useCreateManagerMenuItemMutation: menuApiMocks.useCreateManagerMenuItemMutation,
    useDeleteManagerCategoryMutation: menuApiMocks.useDeleteManagerCategoryMutation,
    useDeleteManagerExtraMutation: menuApiMocks.useDeleteManagerExtraMutation,
    useDeleteManagerMenuItemImageMutation: menuApiMocks.useDeleteManagerMenuItemImageMutation,
    useDeleteManagerMenuItemMutation: menuApiMocks.useDeleteManagerMenuItemMutation,
    useManagerMenuWorkspaceQuery: menuApiMocks.useManagerMenuWorkspaceQuery,
    useReorderManagerCategoriesMutation: menuApiMocks.useReorderManagerCategoriesMutation,
    useUpdateManagerCategoryMutation: menuApiMocks.useUpdateManagerCategoryMutation,
    useUpdateManagerExtraMutation: menuApiMocks.useUpdateManagerExtraMutation,
    useUpdateManagerMenuItemAvailabilityMutation:
      menuApiMocks.useUpdateManagerMenuItemAvailabilityMutation,
    useUpdateManagerMenuItemMutation: menuApiMocks.useUpdateManagerMenuItemMutation,
    useUploadManagerMenuItemImageMutation: menuApiMocks.useUploadManagerMenuItemImageMutation,
  }
})

const workspaceFixture: ManagerMenuWorkspaceResponse = {
  id: 'menu-1',
  name: 'North Star Menu',
  restaurantId: 'restaurant-1',
  updatedAt: '2026-04-28T15:00:00.000Z',
  summary: {
    totalItems: 1,
    availableItems: 1,
    unavailableItems: 0,
    totalExtras: 2,
  },
  categories: [
    {
      id: 'category-mains',
      name: 'Mains',
      sortOrder: 1,
      itemCount: 1,
      availableCount: 1,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-28T15:00:00.000Z',
    },
  ],
  items: [
    {
      id: 'item-lamb-kebab',
      categoryId: 'category-mains',
      categoryName: 'Mains',
      name: 'Lamb kebab',
      description: 'Charcoal grilled skewers.',
      price: 18.5,
      imageUrl: 'https://cdn.cauppo.test/menu/lamb-kebab.webp',
      isAvailable: true,
      extras: [{ id: 'extra-tahini', name: 'Tahini drizzle', price: 1.5 }],
      createdAt: '2026-04-01T10:10:00.000Z',
      updatedAt: '2026-04-28T15:00:00.000Z',
    },
  ],
  extras: [
    {
      id: 'extra-tahini',
      name: 'Tahini drizzle',
      price: 1.5,
      linkedItemsCount: 1,
      createdAt: '2026-04-01T10:20:00.000Z',
      updatedAt: '2026-04-28T15:00:00.000Z',
    },
    {
      id: 'extra-mint-yogurt',
      name: 'Mint yogurt',
      price: 2,
      linkedItemsCount: 0,
      createdAt: '2026-04-01T10:25:00.000Z',
      updatedAt: '2026-04-28T15:00:00.000Z',
    },
  ],
}

function createMutationMock<TResult>(result: TResult) {
  return vi.fn(() => ({
    unwrap: () => Promise.resolve(result),
  }))
}

function installMatchMediaStub() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      media: '',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  )
}

function renderManagerMenuPage() {
  return render(
    <MemoryRouter initialEntries={['/manager/menu']}>
      <ManagerMenuPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  installMatchMediaStub()

  menuApiMocks.useManagerMenuWorkspaceQuery.mockReturnValue({
    data: workspaceFixture,
    error: undefined,
    isFetching: false,
    isLoading: false,
    refetch: vi.fn().mockResolvedValue({ data: workspaceFixture }),
  })

  menuApiMocks.useCreateManagerCategoryMutation.mockReturnValue([
    createMutationMock(workspaceFixture.categories[0]),
    { isLoading: false },
  ])
  menuApiMocks.useUpdateManagerCategoryMutation.mockReturnValue([
    createMutationMock(workspaceFixture.categories[0]),
    { isLoading: false },
  ])
  menuApiMocks.useDeleteManagerCategoryMutation.mockReturnValue([
    createMutationMock(undefined),
    { isLoading: false },
  ])
  menuApiMocks.useReorderManagerCategoriesMutation.mockReturnValue([
    createMutationMock({
      categories: workspaceFixture.categories,
      updatedAt: workspaceFixture.updatedAt,
    }),
    { isLoading: false },
  ])
  menuApiMocks.useCreateManagerMenuItemMutation.mockReturnValue([
    createMutationMock(workspaceFixture.items[0]),
    { isLoading: false },
  ])
  menuApiMocks.useUpdateManagerMenuItemMutation.mockReturnValue([
    createMutationMock(workspaceFixture.items[0]),
    { isLoading: false },
  ])
  menuApiMocks.useDeleteManagerMenuItemMutation.mockReturnValue([
    createMutationMock({
      id: 'item-lamb-kebab',
      name: 'Lamb kebab',
      deletedAt: '2026-04-28T15:15:00.000Z',
    }),
    { isLoading: false },
  ])
  menuApiMocks.useUpdateManagerMenuItemAvailabilityMutation.mockReturnValue([
    createMutationMock({
      id: 'item-lamb-kebab',
      name: 'Lamb kebab',
      isAvailable: false,
      updatedAt: '2026-04-28T15:10:00.000Z',
    }),
    { isLoading: false },
  ])
  menuApiMocks.useUploadManagerMenuItemImageMutation.mockReturnValue([
    createMutationMock({
      id: 'item-lamb-kebab',
      name: 'Lamb kebab',
      imageUrl: 'https://cdn.cauppo.test/menu/lamb-kebab.webp',
      updatedAt: '2026-04-28T15:20:00.000Z',
    }),
    { isLoading: false },
  ])
  menuApiMocks.useDeleteManagerMenuItemImageMutation.mockReturnValue([
    createMutationMock({
      id: 'item-lamb-kebab',
      name: 'Lamb kebab',
      imageUrl: null,
      updatedAt: '2026-04-28T15:20:00.000Z',
    }),
    { isLoading: false },
  ])
  menuApiMocks.useCreateManagerExtraMutation.mockReturnValue([
    createMutationMock(workspaceFixture.extras[1]),
    { isLoading: false },
  ])
  menuApiMocks.useUpdateManagerExtraMutation.mockReturnValue([
    createMutationMock(workspaceFixture.extras[1]),
    { isLoading: false },
  ])
  menuApiMocks.useDeleteManagerExtraMutation.mockReturnValue([
    createMutationMock({
      id: 'extra-mint-yogurt',
      name: 'Mint yogurt',
      deletedAt: '2026-04-28T15:25:00.000Z',
    }),
    { isLoading: false },
  ])
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('manager menu dialogs', () => {
  it('shows an inline image validation error and keeps save disabled for unsupported files', async () => {
    const user = userEvent.setup()
    const { container } = renderManagerMenuPage()

    await user.click(screen.getByRole('button', { name: /^add item$/i }))
    await user.type(screen.getByLabelText(/item name/i), 'Citrus salad')

    const fileInput = document.querySelector('input[type="file"]')

    expect(fileInput).not.toBeNull()

    fireEvent.change(fileInput as HTMLInputElement, {
      target: {
        files: [new File(['gif-data'], 'citrus-salad.gif', { type: 'image/gif' })],
      },
    })

    expect(
      await screen.findByText(/menu item images must be jpeg, png, or webp/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /save changes/i })).toBeDisabled()
  })

  it('keeps extra dependency blocking explicit in the dialogs instead of allowing a destructive delete', async () => {
    const user = userEvent.setup()

    renderManagerMenuPage()

    await user.click(screen.getByRole('tab', { name: /^extras$/i }))
    await user.click(screen.getByRole('button', { name: /delete tahini drizzle/i }))

    const dialog = await screen.findByRole('alertdialog')

    expect(within(dialog).getByText(/extra still has linked items/i)).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        /the manager shell keeps this dependency explicit\. remove the links from affected menu items first/i,
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /^close$/i })).toBeInTheDocument()
    expect(
      within(dialog).queryByRole('button', { name: /^delete extra$/i }),
    ).not.toBeInTheDocument()
  })
})
