import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  OwnerOrganization,
  OwnerRestaurantDetail,
  OwnerRestaurantListResponse,
} from '@/contracts/rest/owner.contract'
import { OwnerProfilePage } from '@/pages/owner/owner-profile-page'
import { OwnerRestaurantsPage } from '@/pages/owner/owner-restaurants-page'
import { baseApi } from '@/services/api/base-api'

const ownerApiMocks = vi.hoisted(() => ({
  useCreateOwnerRestaurantMutation: vi.fn(),
  useDeleteOwnerRestaurantMutation: vi.fn(),
  useGetOwnerOrganizationQuery: vi.fn(),
  useGetOwnerRestaurantsQuery: vi.fn(),
  useLazyGetOwnerRestaurantQuery: vi.fn(),
  useUpdateOwnerOrganizationMutation: vi.fn(),
  useUpdateOwnerRestaurantMutation: vi.fn(),
}))

vi.mock('@/services/api/owner-api', async () => {
  const actual = await vi.importActual('@/services/api/owner-api')

  return {
    ...actual,
    useCreateOwnerRestaurantMutation: ownerApiMocks.useCreateOwnerRestaurantMutation,
    useDeleteOwnerRestaurantMutation: ownerApiMocks.useDeleteOwnerRestaurantMutation,
    useGetOwnerOrganizationQuery: ownerApiMocks.useGetOwnerOrganizationQuery,
    useGetOwnerRestaurantsQuery: ownerApiMocks.useGetOwnerRestaurantsQuery,
    useLazyGetOwnerRestaurantQuery: ownerApiMocks.useLazyGetOwnerRestaurantQuery,
    useUpdateOwnerOrganizationMutation: ownerApiMocks.useUpdateOwnerOrganizationMutation,
    useUpdateOwnerRestaurantMutation: ownerApiMocks.useUpdateOwnerRestaurantMutation,
  }
})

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

type MockQueryResult<T> = {
  data?: T
  error?: unknown
  isError: boolean
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

const organizationFixture: OwnerOrganization = {
  id: 'org-1',
  name: 'Cauppo Group',
  description: 'Owner organization for route verification.',
  isActive: true,
  restaurantCount: 2,
  totalManagerCount: 3,
  totalStaffCount: 16,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-04-03T10:00:00Z',
}

const inactiveOrganizationFixture: OwnerOrganization = {
  ...organizationFixture,
  isActive: false,
  name: 'Dormant Group',
  description: 'Restricted owner organization that remains readable.',
}

const restaurantDetailFixture: OwnerRestaurantDetail = {
  id: 'rest-1',
  organizationId: 'org-1',
  name: 'North Star Bistro',
  address: '1 Marina Way, Tunis',
  phone: '+216 71 123 456',
  description: 'A flagship coastal dining room.',
  openingHours: {
    monday: { open: '09:00', close: '18:00' },
  },
  logoImageUrl: 'https://cdn.cauppo.test/restaurants/north-star/logo.png',
  coverImageUrl: 'https://cdn.cauppo.test/restaurants/north-star/cover.png',
  timezone: 'Africa/Tunis',
  serviceMode: 'WAITER',
  isActive: true,
  managers: [],
  stats: {
    staffCount: 9,
    tableCount: 14,
    menuItemCount: 42,
    ordersThisMonth: 320,
    revenueThisMonth: 18200,
  },
  createdAt: '2026-02-01T00:00:00Z',
  updatedAt: '2026-04-03T09:30:00Z',
}

const inactiveRestaurantDetailFixture: OwnerRestaurantDetail = {
  ...restaurantDetailFixture,
  isActive: false,
  updatedAt: '2026-04-04T08:15:00Z',
}

const restaurantsFixture: OwnerRestaurantListResponse = {
  restaurants: [
    {
      id: 'rest-1',
      organizationId: 'org-1',
      name: 'North Star Bistro',
      address: '1 Marina Way, Tunis',
      phone: '+216 71 123 456',
      timezone: 'Africa/Tunis',
      serviceMode: 'WAITER',
      isActive: true,
      managerCount: 1,
      staffCount: 9,
      tableCount: 14,
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-04-03T09:30:00Z',
    },
    {
      id: 'rest-2',
      organizationId: 'org-1',
      name: 'Harbor Kitchen',
      address: '8 Harbor Road, Sousse',
      phone: '+216 73 765 432',
      timezone: 'Africa/Tunis',
      serviceMode: 'SELF_SERVICE',
      isActive: true,
      managerCount: 2,
      staffCount: 7,
      tableCount: 10,
      createdAt: '2026-02-10T00:00:00Z',
      updatedAt: '2026-04-03T09:45:00Z',
    },
  ],
  pagination: {
    total: 2,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
}

function createQueryResult<T>(overrides: Partial<MockQueryResult<T>> = {}): MockQueryResult<T> {
  return {
    data: undefined,
    error: undefined,
    isError: Boolean(overrides.error),
    isFetching: false,
    isLoading: false,
    refetch: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

function renderOwnerRoute(initialEntry: '/owner/profile' | '/owner/restaurants') {
  const store = configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })

  const router = createMemoryRouter(
    [
      {
        path: '/',
        children: [
          {
            path: 'owner/profile',
            element: <OwnerProfilePage />,
          },
          {
            path: 'owner/restaurants',
            element: <OwnerRestaurantsPage />,
          },
        ],
      },
    ],
    {
      initialEntries: [initialEntry],
    },
  )

  const view = render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  )

  return {
    router,
    ...view,
  }
}

function mockOwnerQueries({
  organization = createQueryResult<OwnerOrganization>({ data: organizationFixture }),
  restaurants = createQueryResult<OwnerRestaurantListResponse>({ data: restaurantsFixture }),
  updateOrganization = vi.fn(() => ({ unwrap: () => Promise.resolve(organizationFixture) })),
  createRestaurant = vi.fn(() => ({ unwrap: () => Promise.resolve(restaurantDetailFixture) })),
  deleteRestaurant = vi.fn(() => ({
    unwrap: () =>
      Promise.resolve({
        id: restaurantDetailFixture.id,
        name: restaurantDetailFixture.name,
        isActive: false,
        message: 'Restaurant has been deactivated',
      }),
  })),
  updateRestaurant = vi.fn(() => ({ unwrap: () => Promise.resolve(restaurantDetailFixture) })),
  fetchRestaurantDetail = vi.fn(() => ({ unwrap: () => Promise.resolve(restaurantDetailFixture) })),
}: {
  organization?: MockQueryResult<OwnerOrganization>
  restaurants?: MockQueryResult<OwnerRestaurantListResponse>
  updateOrganization?: ReturnType<typeof vi.fn>
  createRestaurant?: ReturnType<typeof vi.fn>
  deleteRestaurant?: ReturnType<typeof vi.fn>
  updateRestaurant?: ReturnType<typeof vi.fn>
  fetchRestaurantDetail?: ReturnType<typeof vi.fn>
} = {}) {
  ownerApiMocks.useGetOwnerOrganizationQuery.mockReturnValue(organization)
  ownerApiMocks.useGetOwnerRestaurantsQuery.mockReturnValue(restaurants)
  ownerApiMocks.useUpdateOwnerOrganizationMutation.mockReturnValue([
    updateOrganization,
    { isLoading: false, error: undefined },
  ])
  ownerApiMocks.useCreateOwnerRestaurantMutation.mockReturnValue([
    createRestaurant,
    { isLoading: false, error: undefined },
  ])
  ownerApiMocks.useDeleteOwnerRestaurantMutation.mockReturnValue([
    deleteRestaurant,
    { isLoading: false, error: undefined },
  ])
  ownerApiMocks.useUpdateOwnerRestaurantMutation.mockReturnValue([
    updateRestaurant,
    { isLoading: false, error: undefined },
  ])
  ownerApiMocks.useLazyGetOwnerRestaurantQuery.mockReturnValue([
    fetchRestaurantDetail,
    { data: undefined, isFetching: false, isLoading: false },
  ])

  return {
    createRestaurant,
    deleteRestaurant,
    fetchRestaurantDetail,
    updateOrganization,
    updateRestaurant,
  }
}

describe('owner profile and restaurants route verification', () => {
  beforeEach(() => {
    mockOwnerQueries()
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('persists organization saves on the next load and stays on /owner/profile', async () => {
    const updatedOrganization: OwnerOrganization = {
      ...organizationFixture,
      name: 'Cauppo Portfolio Group',
      description: 'Updated owner identity that should return on the next load.',
      updatedAt: '2026-04-04T09:45:00Z',
    }
    const updateOrganization = vi.fn((payload: { name: string; description: string }) => ({
      unwrap: () => Promise.resolve({ ...updatedOrganization, ...payload }),
    }))
    const user = userEvent.setup()

    mockOwnerQueries({
      organization: createQueryResult<OwnerOrganization>({ data: organizationFixture }),
      updateOrganization,
    })

    const firstRender = renderOwnerRoute('/owner/profile')

    await user.clear(screen.getByRole('textbox', { name: /organization name/i }))
    await user.type(
      screen.getByRole('textbox', { name: /organization name/i }),
      updatedOrganization.name,
    )
    await user.clear(screen.getByRole('textbox', { name: /description/i }))
    await user.type(
      screen.getByRole('textbox', { name: /description/i }),
      updatedOrganization.description,
    )
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(updateOrganization).toHaveBeenCalledWith({
        name: updatedOrganization.name,
        description: updatedOrganization.description,
      })
    })

    expect(
      await screen.findByText(/will stay in sync across the owner workspace on the next read/i),
    ).toBeInTheDocument()
    expect(firstRender.router.state.location.pathname).toBe('/owner/profile')

    firstRender.unmount()

    mockOwnerQueries({
      organization: createQueryResult<OwnerOrganization>({ data: updatedOrganization }),
    })

    const secondRender = renderOwnerRoute('/owner/profile')

    expect(screen.getByRole('textbox', { name: /organization name/i })).toHaveValue(
      updatedOrganization.name,
    )
    expect(screen.getByRole('textbox', { name: /description/i })).toHaveValue(
      updatedOrganization.description,
    )
    expect(secondRender.router.state.location.pathname).toBe('/owner/profile')
  })

  it('renders inactive organizations as restricted read-only on /owner/profile', () => {
    mockOwnerQueries({
      organization: createQueryResult<OwnerOrganization>({ data: inactiveOrganizationFixture }),
    })

    const { router } = renderOwnerRoute('/owner/profile')

    expect(screen.getByRole('heading', { name: /organization profile/i })).toBeInTheDocument()
    expect(screen.getByText(/restricted read only/i)).toBeInTheDocument()
    expect(screen.getByText(/restricted organization view/i)).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /organization name/i })).toBeDisabled()
    expect(screen.getByRole('textbox', { name: /description/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /save changes/i })).toBeDisabled()
    expect(router.state.location.pathname).toBe('/owner/profile')
  })

  it('keeps create and edit restaurant flows scoped to /owner/restaurants', async () => {
    const user = userEvent.setup()
    const fetchRestaurantDetail = vi.fn(() => ({
      unwrap: () => Promise.resolve(restaurantDetailFixture),
    }))

    mockOwnerQueries({
      fetchRestaurantDetail,
    })

    const { router } = renderOwnerRoute('/owner/restaurants')

    expect(screen.getByRole('heading', { name: /^restaurants$/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^grid$/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^table$/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^create restaurant$/i }))

    expect(
      await screen.findByText(/all owner-editable restaurant fields are available here now/i),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/owner/restaurants')

    await user.click(screen.getByRole('button', { name: /^cancel$/i }))

    await waitFor(() => {
      expect(
        screen.queryByText(/all owner-editable restaurant fields are available here now/i),
      ).not.toBeInTheDocument()
    })

    await user.click(screen.getAllByRole('button', { name: /edit details/i })[0])

    expect(fetchRestaurantDetail).toHaveBeenCalledWith('rest-1', true)
    expect(
      await screen.findByText(/update the same canonical restaurant fields used during creation/i),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/owner/restaurants')
  })

  it('renders inactive organization restaurant flows as readable but write-restricted on /owner/restaurants', () => {
    mockOwnerQueries({
      organization: createQueryResult<OwnerOrganization>({ data: inactiveOrganizationFixture }),
    })

    const { router } = renderOwnerRoute('/owner/restaurants')

    expect(screen.getByText(/inactive organization/i)).toBeInTheDocument()
    expect(screen.getByText(/restaurant writes are restricted/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^create restaurant$/i })).toBeDisabled()
    expect(
      screen
        .getAllByRole('button', { name: /edit details/i })
        .every((button) => button.hasAttribute('disabled')),
    ).toBe(true)
    expect(router.state.location.pathname).toBe('/owner/restaurants')
  })

  it('gates deactivation behind exact list-action name confirmation on /owner/restaurants', async () => {
    const user = userEvent.setup()

    mockOwnerQueries()

    const { router } = renderOwnerRoute('/owner/restaurants')

    await user.click(screen.getByRole('button', { name: /open actions for north star bistro/i }))
    await user.click(screen.getByRole('menuitem', { name: /deactivate restaurant/i }))

    expect(
      await screen.findByRole('dialog', { name: /deactivate restaurant/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/delete is launched only from these list actions, not from the edit sheet/i),
    ).toBeInTheDocument()

    const deactivateButton = screen.getByRole('button', { name: /^deactivate restaurant$/i })
    const confirmationInput = screen.getByRole('textbox', { name: /restaurant name/i })

    expect(deactivateButton).toBeDisabled()

    await user.type(confirmationInput, 'North Star')

    expect(
      screen.getByText(
        /the typed name does not match the current restaurant name, so deactivation stays blocked/i,
      ),
    ).toBeInTheDocument()
    expect(deactivateButton).toBeDisabled()

    await user.clear(confirmationInput)
    await user.type(confirmationInput, '  North Star Bistro  ')

    await waitFor(() => {
      expect(deactivateButton).toBeEnabled()
    })

    expect(router.state.location.pathname).toBe('/owner/restaurants')

    await user.click(screen.getByRole('button', { name: /^cancel$/i }))

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /deactivate restaurant/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('keeps a deactivated restaurant visible as inactive after refresh when the authoritative detail resolves inactive', async () => {
    const user = userEvent.setup()
    const deleteRestaurant = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          id: 'rest-1',
          name: 'North Star Bistro',
          isActive: false,
          message: 'Restaurant has been deactivated',
        }),
    }))
    const fetchRestaurantDetail = vi.fn(() => ({
      unwrap: () => Promise.resolve(inactiveRestaurantDetailFixture),
    }))
    const restaurants = createQueryResult<OwnerRestaurantListResponse>({ data: restaurantsFixture })

    mockOwnerQueries({
      deleteRestaurant,
      fetchRestaurantDetail,
      restaurants,
    })

    const { router } = renderOwnerRoute('/owner/restaurants')

    await user.click(screen.getByRole('button', { name: /open actions for north star bistro/i }))
    await user.click(screen.getByRole('menuitem', { name: /deactivate restaurant/i }))
    await user.type(screen.getByRole('textbox', { name: /restaurant name/i }), 'North Star Bistro')
    await user.click(screen.getByRole('button', { name: /^deactivate restaurant$/i }))

    await waitFor(() => {
      expect(deleteRestaurant).toHaveBeenCalledWith('rest-1')
      expect(fetchRestaurantDetail).toHaveBeenCalledWith('rest-1', false)
    })

    expect(
      await screen.findByText(
        /north star bistro is inactive and no longer counts as an active owner workspace or manager handoff target/i,
      ),
    ).toBeInTheDocument()
    expect(screen.getAllByText(/^inactive$/i).length).toBeGreaterThan(0)
    expect(screen.getByText('North Star Bistro')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/owner/restaurants')
  })

  it('removes a deactivated restaurant from active owner lists after refresh when it no longer returns', async () => {
    const user = userEvent.setup()
    const deleteRestaurant = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          id: 'rest-1',
          name: 'North Star Bistro',
          isActive: false,
          message: 'Restaurant has been deactivated',
        }),
    }))
    const fetchRestaurantDetail = vi.fn(() => ({
      unwrap: () => Promise.reject(new Error('detail no longer returned after deactivation')),
    }))
    const restaurants = createQueryResult<OwnerRestaurantListResponse>({ data: restaurantsFixture })
    restaurants.refetch = vi.fn().mockImplementation(async () => {
      restaurants.data = {
        restaurants: restaurantsFixture.restaurants.filter(
          (restaurant) => restaurant.id !== 'rest-1',
        ),
        pagination: {
          ...restaurantsFixture.pagination,
          total: 1,
        },
      }

      return { data: restaurants.data }
    })

    mockOwnerQueries({
      deleteRestaurant,
      fetchRestaurantDetail,
      restaurants,
    })

    const { router } = renderOwnerRoute('/owner/restaurants')

    await user.click(screen.getByRole('button', { name: /open actions for north star bistro/i }))
    await user.click(screen.getByRole('menuitem', { name: /deactivate restaurant/i }))
    await user.type(screen.getByRole('textbox', { name: /restaurant name/i }), 'North Star Bistro')
    await user.click(screen.getByRole('button', { name: /^deactivate restaurant$/i }))

    await waitFor(() => {
      expect(deleteRestaurant).toHaveBeenCalledWith('rest-1')
      expect(restaurants.refetch).toHaveBeenCalled()
    })

    expect(
      await screen.findByText(
        /north star bistro is inactive and no longer appears in active owner workspace lists or manager handoff targets/i,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('North Star Bistro')).not.toBeInTheDocument()
    expect(screen.getByText('Harbor Kitchen')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/owner/restaurants')
  })
})
