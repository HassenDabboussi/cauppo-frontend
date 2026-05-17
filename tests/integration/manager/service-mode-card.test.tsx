import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  ManagerRestaurantOpeningHours,
  ManagerRestaurantRecord,
  ManagerRestaurantServiceModeState,
  UpdateManagerRestaurantServiceModeBody,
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

const waiterModeFixture: ManagerRestaurantServiceModeState = {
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

const selfServiceFixture: ManagerRestaurantServiceModeState = {
  ...waiterModeFixture,
  serviceMode: 'SELF_SERVICE',
  previousMode: 'WAITER',
  rationale: 'Lunch service is moving to pickup-only flow.',
  summary: 'Self-service now governs new orders while in-flight work stays unchanged.',
  traceId: 'trace-settings-2',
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

  Object.defineProperty(Element.prototype, 'hasPointerCapture', {
    configurable: true,
    value: vi.fn(() => false),
  })
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(Element.prototype, 'releasePointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  })
}

function renderManagerSettingsPage() {
  return render(
    <MemoryRouter initialEntries={['/manager/settings']}>
      <ManagerSettingsPage />
    </MemoryRouter>,
  )
}

async function openServiceModeTab(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('tab', { name: /service mode/i }))
}

let refetchServiceMode: ReturnType<typeof vi.fn>
let updateServiceMode: ReturnType<typeof createMutationMock<ManagerRestaurantServiceModeState>>

beforeEach(() => {
  installMatchMediaStub()

  refetchServiceMode = vi.fn().mockResolvedValue({ data: waiterModeFixture })
  updateServiceMode = createMutationMock(selfServiceFixture)

  managerApiMocks.useManagerRestaurantQuery.mockReturnValue(
    createQueryResult({
      data: restaurantFixture,
      refetch: vi.fn().mockResolvedValue({ data: restaurantFixture }),
    }),
  )
  managerApiMocks.useManagerRestaurantServiceModeQuery.mockReturnValue(
    createQueryResult({
      data: waiterModeFixture,
      refetch: refetchServiceMode,
    }),
  )
  managerApiMocks.useUpdateManagerRestaurantMutation.mockReturnValue([
    createMutationMock(restaurantFixture),
    { isLoading: false },
  ])
  managerApiMocks.useUpdateManagerRestaurantServiceModeMutation.mockReturnValue([
    updateServiceMode,
    { isLoading: false },
  ])
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('service mode card', () => {
  it('saves a changed service mode and refreshes the audit-facing route messaging', async () => {
    const user = userEvent.setup()

    renderManagerSettingsPage()
    await openServiceModeTab(user)

    expect(screen.getByText(/waiter service governs new orders after save/i)).toBeInTheDocument()

    await user.click(screen.getByRole('combobox', { name: /service mode/i }))
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    await user.click(screen.getByRole('button', { name: /apply service mode/i }))

    await waitFor(() =>
      expect(updateServiceMode).toHaveBeenCalledWith({
        serviceMode: 'SELF_SERVICE',
      } satisfies UpdateManagerRestaurantServiceModeBody),
    )

    expect(await screen.findByText(/service mode saved/i)).toBeInTheDocument()
    expect(
      screen.getByText(/self-service now governs new orders while in-flight work stays unchanged/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/ava manager recorded the latest service-mode change/i),
    ).toBeInTheDocument()
  })

  it('blocks repeated mode requests before creating false audit history', async () => {
    const user = userEvent.setup()

    renderManagerSettingsPage()
    await openServiceModeTab(user)
    await user.click(screen.getByRole('button', { name: /apply service mode/i }))

    expect(updateServiceMode).not.toHaveBeenCalled()
    expect(screen.getByText(/repeated mode change blocked/i)).toBeInTheDocument()
    expect(screen.getByText(/repeated service-mode request/i)).toBeInTheDocument()
    expect(screen.getByText(/the restaurant is already using waiter service/i)).toBeInTheDocument()
  })

  it('shows a degraded service-mode subsection while the identity form remains available', async () => {
    const user = userEvent.setup()

    managerApiMocks.useManagerRestaurantServiceModeQuery.mockReturnValue(
      createQueryResult({
        data: undefined,
        error: {
          status: 503,
          code: 'SERVICE_MODE_UNAVAILABLE',
          message: 'Service-mode settings are unavailable.',
        },
        refetch: refetchServiceMode,
      }),
    )

    renderManagerSettingsPage()

    expect(screen.getByLabelText(/restaurant name/i)).toHaveValue('North Star Bistro')

    await openServiceModeTab(user)

    expect(
      screen.getByRole('heading', {
        level: 5,
        name: /service-mode settings are unavailable/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry mode read/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /retry mode read/i }))
    expect(refetchServiceMode).toHaveBeenCalledTimes(1)
  })
})
