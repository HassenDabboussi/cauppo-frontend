import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  ManagerMenuCategorySummary,
  ManagerMenuWorkspaceResponse,
  ReorderManagerCategoriesBody,
  UpdateManagerCategoryBody,
  UpdateManagerMenuItemAvailabilityBody,
  UpdateManagerMenuItemAvailabilityResponse,
} from '@/contracts/rest/manager-menu.contract'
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
    {
      id: 'category-desserts',
      name: 'Desserts',
      sortOrder: 2,
      itemCount: 0,
      availableCount: 0,
      createdAt: '2026-04-01T10:05:00.000Z',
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

type QueryResult<TData> = {
  data?: TData
  error?: unknown
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

function createQueryResult<TData>(overrides: Partial<QueryResult<TData>> = {}): QueryResult<TData> {
  return {
    data: undefined,
    error: undefined,
    isFetching: false,
    isLoading: false,
    refetch: vi.fn().mockResolvedValue({ data: workspaceFixture }),
    ...overrides,
  }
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

let refetchWorkspace: ReturnType<typeof vi.fn>
let updateCategory: ReturnType<typeof createMutationMock<ManagerMenuCategorySummary>>
let reorderCategories: ReturnType<
  typeof createMutationMock<{
    categories: ReadonlyArray<ManagerMenuCategorySummary>
    updatedAt: string
  }>
>
let updateItemAvailability: ReturnType<
  typeof createMutationMock<UpdateManagerMenuItemAvailabilityResponse>
>

beforeEach(() => {
  installMatchMediaStub()

  refetchWorkspace = vi.fn().mockResolvedValue({ data: workspaceFixture })
  updateCategory = createMutationMock({
    ...workspaceFixture.categories[1],
    sortOrder: 1,
  })
  reorderCategories = createMutationMock({
    categories: [workspaceFixture.categories[1], workspaceFixture.categories[0]],
    updatedAt: '2026-04-28T15:05:00.000Z',
  })
  updateItemAvailability = createMutationMock({
    id: 'item-lamb-kebab',
    name: 'Lamb kebab',
    isAvailable: false,
    updatedAt: '2026-04-28T15:10:00.000Z',
  })

  menuApiMocks.useManagerMenuWorkspaceQuery.mockReturnValue(
    createQueryResult({
      data: workspaceFixture,
      refetch: refetchWorkspace,
    }),
  )

  menuApiMocks.useCreateManagerCategoryMutation.mockReturnValue([
    createMutationMock(workspaceFixture.categories[0]),
    { isLoading: false },
  ])
  menuApiMocks.useUpdateManagerCategoryMutation.mockReturnValue([
    updateCategory,
    { isLoading: false },
  ])
  menuApiMocks.useDeleteManagerCategoryMutation.mockReturnValue([
    createMutationMock(undefined),
    { isLoading: false },
  ])
  menuApiMocks.useReorderManagerCategoriesMutation.mockReturnValue([
    reorderCategories,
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
    updateItemAvailability,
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

describe('manager menu page', () => {
  it('reorders a category through the edit dialog and marks the row as publish queued', async () => {
    const user = userEvent.setup()

    renderManagerMenuPage()

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent?.trim())).toMatchInlineSnapshot(`
      [
        "Menu items",
        "Extras",
      ]
    `)
    expect(
      screen.getByText(
        /category descriptions, category guest visibility, and extra guest visibility remain local/i,
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /edit desserts/i }))
    await user.clear(screen.getByLabelText(/display position/i))
    await user.type(screen.getByLabelText(/display position/i), '1')
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() =>
      expect(updateCategory).toHaveBeenCalledWith({
        categoryId: 'category-desserts',
        body: {
          name: 'Desserts',
          sortOrder: 1,
        } satisfies UpdateManagerCategoryBody,
      }),
    )
    await waitFor(() =>
      expect(reorderCategories).toHaveBeenCalledWith({
        categoryIds: ['category-desserts', 'category-mains'],
      } satisfies ReorderManagerCategoriesBody),
    )

    expect(
      await screen.findByText(/desserts was updated and marked as awaiting publish refresh/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/publish queued/i)).toBeInTheDocument()
  })

  it('toggles item availability and keeps degraded publish messaging explicit on the route', async () => {
    const user = userEvent.setup()

    const { container } = renderManagerMenuPage()

    const availabilityToggle = container.querySelector('input[type="checkbox"]')

    expect(availabilityToggle).not.toBeNull()

    await user.click(availabilityToggle as HTMLInputElement)

    await waitFor(() =>
      expect(updateItemAvailability).toHaveBeenCalledWith({
        itemId: 'item-lamb-kebab',
        body: {
          isAvailable: false,
        } satisfies UpdateManagerMenuItemAvailabilityBody,
      }),
    )

    expect(
      await screen.findByText(
        /lamb kebab is now held from ordering and marked as awaiting publish refresh/i,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText(/^queued$/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        /guests may still see the last published version until you complete an explicit refresh/i,
      ),
    ).toBeInTheDocument()
  })
})
