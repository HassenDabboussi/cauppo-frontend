import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  ManagerRestaurantOpeningHours,
  ManagerRestaurantRecord,
  ManagerRestaurantServiceModeState,
  UpdateManagerRestaurantBody,
} from '@/contracts/rest/manager-settings.contract'
import { ManagerSettingsPage } from '../../../src/pages/manager/manager-settings-page'

const managerApiMocks = vi.hoisted(() => ({
  useManagerRestaurantQuery: vi.fn(),
  useManagerRestaurantServiceModeQuery: vi.fn(),
  useUpdateManagerRestaurantMutation: vi.fn(),
  useUpdateManagerRestaurantServiceModeMutation: vi.fn(),
}))

vi.mock('@/services/api/manager-api', async () => {
  const actual = await vi.importActual('@/services/api/manager-api')

  return {
    ...actual,
    useManagerRestaurantQuery: managerApiMocks.useManagerRestaurantQuery,
    useManagerRestaurantServiceModeQuery: managerApiMocks.useManagerRestaurantServiceModeQuery,
    useUpdateManagerRestaurantMutation: managerApiMocks.useUpdateManagerRestaurantMutation,
    useUpdateManagerRestaurantServiceModeMutation:
      managerApiMocks.useUpdateManagerRestaurantServiceModeMutation,
  }
})

const fullWeekHours: ManagerRestaurantOpeningHours = {
  monday: { open: '09:00', close: '22:00' },
  tuesday: { open: '09:00', close: '22:00' },
  wednesday: { open: '09:00', close: '22:00' },
  thursday: { open: '09:00', close: '22:00' },
  friday: { open: '09:00', close: '23:00' },
  saturday: { open: '10:00', close: '23:00' },
}

const restaurantFixture: ManagerRestaurantRecord = {
  id: 'restaurant-1',
  name: 'North Star Bistro',
  address: '12 Medina Avenue, Tunis',
  phone: '+216 71 000 000',
  description: 'Seasonal tasting menu with all-day cafe service.',
  logoImageUrl: null,
  openingHours: fullWeekHours,
  isActive: true,
}

const serviceModeFixture: ManagerRestaurantServiceModeState = {
  restaurantId: 'restaurant-1',
  restaurantName: 'North Star Bistro',
  serviceMode: 'WAITER',
  previousMode: 'SELF_SERVICE',
  lastChangedAt: '2026-04-28T14:00:00.000Z',
  lastChangedBy: {
    id: 'manager-1',
    name: 'Ava Manager',
    roleLabel: 'Manager',
  },
  rationale: 'Dinner shift needs staffed handoff coverage.',
  summary: 'Waiter service governs new orders again.',
  traceId: 'trace-settings-1',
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
    refetch: vi.fn().mockResolvedValue({}),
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

function renderManagerSettingsPage() {
  return render(
    <MemoryRouter initialEntries={['/manager/settings']}>
      <ManagerSettingsPage />
    </MemoryRouter>,
  )
}

let refetchRestaurant: ReturnType<typeof vi.fn>
let refetchServiceMode: ReturnType<typeof vi.fn>
let updateRestaurant: ReturnType<typeof createMutationMock<ManagerRestaurantRecord>>

beforeEach(() => {
  installMatchMediaStub()

  refetchRestaurant = vi.fn().mockResolvedValue({ data: restaurantFixture })
  refetchServiceMode = vi.fn().mockResolvedValue({ data: serviceModeFixture })
  updateRestaurant = createMutationMock({
    ...restaurantFixture,
    name: 'North Star Dining Room',
    phone: '+216 71 555 111',
  })

  managerApiMocks.useManagerRestaurantQuery.mockReturnValue(
    createQueryResult({
      data: restaurantFixture,
      refetch: refetchRestaurant,
    }),
  )
  managerApiMocks.useManagerRestaurantServiceModeQuery.mockReturnValue(
    createQueryResult({
      data: serviceModeFixture,
      refetch: refetchServiceMode,
    }),
  )
  managerApiMocks.useUpdateManagerRestaurantMutation.mockReturnValue([
    updateRestaurant,
    { isLoading: false },
  ])
  managerApiMocks.useUpdateManagerRestaurantServiceModeMutation.mockReturnValue([
    createMutationMock(serviceModeFixture),
    { isLoading: false },
  ])
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('manager settings page', () => {
  it('saves restaurant identity details from the manager settings route', async () => {
    const user = userEvent.setup()

    renderManagerSettingsPage()

    expect(screen.getByRole('heading', { name: /^settings$/i })).toBeInTheDocument()
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent?.trim())).toMatchInlineSnapshot(`
      [
        "Restaurant details",
        "Service mode",
      ]
    `)

    await user.clear(screen.getByLabelText(/restaurant name/i))
    await user.type(screen.getByLabelText(/restaurant name/i), 'North Star Dining Room')
    await user.clear(screen.getByLabelText(/^phone$/i))
    await user.type(screen.getByLabelText(/^phone$/i), '+216 71 555 111')
    await user.click(screen.getByRole('button', { name: /save restaurant details/i }))

    await waitFor(() =>
      expect(updateRestaurant).toHaveBeenCalledWith({
        name: 'North Star Dining Room',
        phone: '+216 71 555 111',
        address: restaurantFixture.address,
        description: restaurantFixture.description,
        openingHours: {
          ...fullWeekHours,
        },
      } satisfies UpdateManagerRestaurantBody),
    )

    expect(await screen.findByText(/restaurant details saved/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        /restaurant identity details were saved to the live manager settings contract/i,
      ),
    ).toBeInTheDocument()
  })

  it('surfaces invalid input before any restaurant update is sent', async () => {
    const user = userEvent.setup()

    renderManagerSettingsPage()

    await user.clear(screen.getByLabelText(/^phone$/i))
    await user.clear(screen.getByLabelText(/operating hours/i))
    await user.type(screen.getByLabelText(/operating hours/i), 'Monday: 09:00-22:00')
    await user.click(screen.getByRole('button', { name: /save restaurant details/i }))

    expect(updateRestaurant).not.toHaveBeenCalled()
    expect(screen.getByText(/validation is required before saving/i)).toBeInTheDocument()
    expect(screen.getByText(/phone is required/i)).toBeInTheDocument()
    expect(
      screen.getByText(/include every day from monday through sunday\. missing:/i),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^phone$/i)).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the service-mode slice available when the restaurant identity subsection is degraded', async () => {
    const user = userEvent.setup()

    managerApiMocks.useManagerRestaurantQuery.mockReturnValue(
      createQueryResult({
        data: undefined,
        error: {
          status: 503,
          code: 'MANAGER_RESTAURANT_UNAVAILABLE',
          message: 'Restaurant identity settings are unavailable.',
        },
        refetch: refetchRestaurant,
      }),
    )

    renderManagerSettingsPage()

    expect(
      screen.getByRole('heading', {
        level: 5,
        name: /restaurant identity settings are unavailable/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry identity read/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /retry identity read/i }))
    expect(refetchRestaurant).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('tab', { name: /service mode/i }))

    expect(screen.getByText(/service mode governance/i)).toBeInTheDocument()
    expect(screen.getByText(/operational impact and audit context/i)).toBeInTheDocument()
  })

  it('shows the inactive-restaurant state and disables manager edits across both settings tabs', async () => {
    const user = userEvent.setup()

    managerApiMocks.useManagerRestaurantQuery.mockReturnValue(
      createQueryResult({
        data: {
          ...restaurantFixture,
          isActive: false,
        },
        refetch: refetchRestaurant,
      }),
    )

    renderManagerSettingsPage()

    expect(screen.getByText(/^restaurant is inactive$/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /save restaurant details/i })).toBeDisabled()
    expect(screen.getByLabelText(/restaurant name/i)).toBeDisabled()

    await user.click(screen.getByRole('tab', { name: /service mode/i }))

    expect(screen.getByRole('combobox', { name: /service mode/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /apply service mode/i })).toBeDisabled()
  })
})
