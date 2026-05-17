import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ManagerFeedbackWorkspace } from '@/features/manager/feedback/manager-feedback-workspace'
import type {
  ManagerFeedbackDetail,
  ManagerFeedbackListResponse,
  ManagerFeedbackSummaryResponse,
} from '@/services/api/feedback-api'

const feedbackApiMocks = vi.hoisted(() => ({
  useArchiveManagerFeedbackMutation: vi.fn(),
  useBatchArchiveManagerFeedbackMutation: vi.fn(),
  useBatchMarkManagerFeedbackReadMutation: vi.fn(),
  useGetManagerFeedbackDetailQuery: vi.fn(),
  useGetManagerFeedbackListQuery: vi.fn(),
  useGetManagerFeedbackSummaryQuery: vi.fn(),
  useMarkManagerFeedbackReadMutation: vi.fn(),
  useUnarchiveManagerFeedbackMutation: vi.fn(),
}))

vi.mock('@/services/api/feedback-api', async () => {
  const actual = await vi.importActual('@/services/api/feedback-api')

  return {
    ...actual,
    useArchiveManagerFeedbackMutation: feedbackApiMocks.useArchiveManagerFeedbackMutation,
    useBatchArchiveManagerFeedbackMutation: feedbackApiMocks.useBatchArchiveManagerFeedbackMutation,
    useBatchMarkManagerFeedbackReadMutation:
      feedbackApiMocks.useBatchMarkManagerFeedbackReadMutation,
    useGetManagerFeedbackDetailQuery: feedbackApiMocks.useGetManagerFeedbackDetailQuery,
    useGetManagerFeedbackListQuery: feedbackApiMocks.useGetManagerFeedbackListQuery,
    useGetManagerFeedbackSummaryQuery: feedbackApiMocks.useGetManagerFeedbackSummaryQuery,
    useMarkManagerFeedbackReadMutation: feedbackApiMocks.useMarkManagerFeedbackReadMutation,
    useUnarchiveManagerFeedbackMutation: feedbackApiMocks.useUnarchiveManagerFeedbackMutation,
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
  isFetching: boolean
  isLoading: boolean
  refetch: ReturnType<typeof vi.fn>
}

const createQueryResult = <T,>(
  overrides: Partial<MockQueryResult<T>> = {},
): MockQueryResult<T> => ({
  data: undefined,
  error: undefined,
  isFetching: false,
  isLoading: false,
  refetch: vi.fn().mockResolvedValue({ data: undefined }),
  ...overrides,
})

const createMutationHookResult = () =>
  [vi.fn(() => ({ unwrap: vi.fn().mockResolvedValue(undefined) })), { isLoading: false }] as const

const baseListResponse: ManagerFeedbackListResponse = {
  items: [
    {
      archivedAt: null,
      content: 'The grilled octopus was excellent and service stayed warm throughout dinner.',
      createdAt: '2026-04-28T18:40:00Z',
      customerEmail: 'amina@example.com',
      customerId: 'customer-550e8400-e29b-41d4-a716-446655440000',
      customerName: 'Amina Ben Salem',
      feedbackId: 'feedback-550e8400-e29b-41d4-a716-446655440010',
      orderId: 'order-550e8400-e29b-41d4-a716-446655440099',
      orderTotal: 48.2,
      readAt: null,
      rating: 5,
      status: 'SUBMITTED',
      tableNumber: 'Table 12',
      updatedAt: '2026-04-28T18:40:00Z',
    },
  ],
  pagination: {
    hasNext: false,
    hasPrevious: false,
    limit: 20,
    page: 1,
    total: 1,
    totalPages: 1,
  },
}

const baseDetailResponse: ManagerFeedbackDetail = {
  ...baseListResponse.items[0],
  order: {
    acceptedBy: {
      id: 'staff-550e8400-e29b-41d4-a716-446655440777',
      name: 'Sami Trabelsi',
    },
    createdAt: '2026-04-28T18:00:00Z',
    id: 'order-550e8400-e29b-41d4-a716-446655440099',
    itemCount: 3,
    items: [
      {
        extras: ['Extra lemon'],
        extrasPrice: 1.2,
        itemPrice: 23,
        name: 'Grilled octopus',
        quantity: 1,
        subtotal: 24.2,
      },
      {
        extras: [],
        extrasPrice: 0,
        itemPrice: 12,
        name: 'Mint tea',
        quantity: 2,
        subtotal: 24,
      },
    ],
    servedAt: '2026-04-28T18:30:00Z',
    status: 'SERVED',
    tableNumber: 'Table 12',
    totalPrice: 48.2,
  },
}

const degradedSummaryQuery = createQueryResult<ManagerFeedbackSummaryResponse>()

function configureFeedbackHooks(options?: {
  detail?: ManagerFeedbackDetail | null
  list?: ManagerFeedbackListResponse
  summary?: MockQueryResult<ManagerFeedbackSummaryResponse>
}) {
  const list = options?.list ?? baseListResponse
  const detail = options?.detail ?? baseDetailResponse
  const summary = options?.summary ?? degradedSummaryQuery

  feedbackApiMocks.useArchiveManagerFeedbackMutation.mockReturnValue(createMutationHookResult())
  feedbackApiMocks.useBatchArchiveManagerFeedbackMutation.mockReturnValue(
    createMutationHookResult(),
  )
  feedbackApiMocks.useBatchMarkManagerFeedbackReadMutation.mockReturnValue(
    createMutationHookResult(),
  )
  feedbackApiMocks.useGetManagerFeedbackListQuery.mockReturnValue(createQueryResult({ data: list }))
  feedbackApiMocks.useGetManagerFeedbackSummaryQuery.mockReturnValue(summary)
  feedbackApiMocks.useGetManagerFeedbackDetailQuery.mockImplementation((feedbackId: unknown) =>
    typeof feedbackId === 'string' && detail
      ? createQueryResult({ data: detail })
      : createQueryResult<ManagerFeedbackDetail>(),
  )
  feedbackApiMocks.useMarkManagerFeedbackReadMutation.mockReturnValue(createMutationHookResult())
  feedbackApiMocks.useUnarchiveManagerFeedbackMutation.mockReturnValue(createMutationHookResult())
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
})

describe('manager feedback data rendering', () => {
  it('renders friendly status and order-context text in the feedback workspace without leaking raw identifiers', async () => {
    configureFeedbackHooks()

    const user = userEvent.setup()
    render(<ManagerFeedbackWorkspace />)

    expect(screen.getByText('Needs triage')).toBeInTheDocument()
    expect(screen.getAllByText('Queue preview')).not.toHaveLength(0)
    expect(screen.getByText('Summary is temporarily degraded')).toBeInTheDocument()
    expect(screen.getAllByText('New')).not.toHaveLength(0)
    expect(screen.queryByText('SUBMITTED')).not.toBeInTheDocument()
    expect(screen.queryByText('order-550e8400-e29b-41d4-a716-446655440099')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /open feedback detail for amina ben salem/i }),
    )
    const detail = await screen.findByRole('dialog')

    expect(within(detail).getByRole('heading', { name: 'Amina Ben Salem' })).toBeInTheDocument()
    expect(within(detail).getAllByText(/Handled by Sami Trabelsi/)).not.toHaveLength(0)
    expect(within(detail).getByText('Served')).toBeInTheDocument()
    expect(within(detail).getByText('3 items on the order across 2 lines.')).toBeInTheDocument()
    expect(within(detail).getByText('1x Grilled octopus + Extra lemon')).toBeInTheDocument()
    expect(within(detail).getByText('Mark read')).toBeInTheDocument()
    expect(
      screen.queryByText('feedback-550e8400-e29b-41d4-a716-446655440010'),
    ).not.toBeInTheDocument()
  })

  it('renders graceful fallback messaging when feedback detail or summary context is incomplete', async () => {
    configureFeedbackHooks({
      detail: {
        archivedAt: null,
        content: null,
        createdAt: '2026-04-28T18:40:00Z',
        customerEmail: null,
        customerId: null,
        customerName: null,
        feedbackId: 'feedback-empty-context',
        order: null,
        orderId: '',
        orderTotal: null,
        readAt: null,
        rating: 3,
        status: 'READ',
        tableNumber: null,
        updatedAt: '2026-04-28T18:40:00Z',
      },
      list: {
        items: [
          {
            archivedAt: null,
            content: null,
            createdAt: '2026-04-28T18:40:00Z',
            customerEmail: null,
            customerId: null,
            customerName: null,
            feedbackId: 'feedback-empty-context',
            orderId: '',
            orderTotal: null,
            readAt: null,
            rating: 3,
            status: 'READ',
            tableNumber: null,
            updatedAt: '2026-04-28T18:40:00Z',
          },
        ],
        pagination: {
          hasNext: false,
          hasPrevious: false,
          limit: 20,
          page: 1,
          total: 1,
          totalPages: 1,
        },
      },
    })

    const user = userEvent.setup()
    render(<ManagerFeedbackWorkspace />)

    expect(screen.getAllByText('Queue preview')).not.toHaveLength(0)
    expect(screen.getByText('Reviewed')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /read 1/i }))

    await user.click(screen.getByRole('button', { name: /open feedback detail for guest/i }))
    const detail = await screen.findByRole('dialog')

    expect(await screen.findAllByText('Guest')).not.toHaveLength(0)
    expect(within(detail).getAllByText('Order context pending')).not.toHaveLength(0)
    expect(within(detail).getByText(/Table context unavailable/)).toBeInTheDocument()
    expect(
      within(detail).getByText('No written comment was included with this feedback rating.'),
    ).toBeInTheDocument()
    expect(
      within(detail).getByText('Order context details are limited for this feedback right now.'),
    ).toBeInTheDocument()
    expect(within(detail).getByText('Archive')).toBeInTheDocument()
  })

  it('renders honest fallback messaging when the order has item counts but missing assignee names or line details', async () => {
    configureFeedbackHooks({
      detail: {
        ...baseDetailResponse,
        feedbackId: 'feedback-partial-order-context',
        order: {
          ...baseDetailResponse.order,
          acceptedBy: {
            id: 'staff-550e8400-e29b-41d4-a716-446655440778',
            name: null,
          },
          itemCount: 3,
          items: [],
        },
      },
      list: {
        ...baseListResponse,
        items: [
          {
            ...baseListResponse.items[0],
            feedbackId: 'feedback-partial-order-context',
          },
        ],
      },
    })

    const user = userEvent.setup()
    render(<ManagerFeedbackWorkspace />)

    await user.click(
      screen.getByRole('button', { name: /open feedback detail for amina ben salem/i }),
    )
    const detail = await screen.findByRole('dialog')

    expect(
      within(detail).getByText('Handled by staff member (name unavailable)'),
    ).toBeInTheDocument()
    expect(
      within(detail).getByText('3 items on the order, but line details are unavailable.'),
    ).toBeInTheDocument()
    expect(within(detail).queryByText('1x Grilled octopus + Extra lemon')).not.toBeInTheDocument()
  })
})
