import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ManagerFeedbackPage } from '@/pages/manager/manager-feedback-page'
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

function installViewportStubs() {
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

const feedbackListResponse: ManagerFeedbackListResponse = {
  items: [
    {
      archivedAt: null,
      content: 'Excellent service and the branzino arrived exactly on time.',
      createdAt: '2026-04-28T18:40:00Z',
      customerEmail: 'amina@example.com',
      customerId: 'customer-submitted',
      customerName: 'Amina Ben Salem',
      feedbackId: 'feedback-submitted',
      orderId: 'order-submitted',
      orderTotal: 48.2,
      readAt: null,
      rating: 5,
      status: 'SUBMITTED',
      tableNumber: 'Table 12',
      updatedAt: '2026-04-28T18:40:00Z',
    },
    {
      archivedAt: null,
      content: 'The mezze platter was great once it reached the table.',
      createdAt: '2026-04-27T19:10:00Z',
      customerEmail: 'bassem@example.com',
      customerId: 'customer-read',
      customerName: 'Bassem Triki',
      feedbackId: 'feedback-read',
      orderId: 'order-read',
      orderTotal: 36,
      readAt: '2026-04-27T20:00:00Z',
      rating: 4,
      status: 'READ',
      tableNumber: 'Table 3',
      updatedAt: '2026-04-27T20:00:00Z',
    },
    {
      archivedAt: '2026-04-26T20:15:00Z',
      content: 'Please keep the terrace music a bit lower during dinner.',
      createdAt: '2026-04-26T19:00:00Z',
      customerEmail: 'karima@example.com',
      customerId: 'customer-archived',
      customerName: 'Karima Jaziri',
      feedbackId: 'feedback-archived',
      orderId: 'order-archived',
      orderTotal: 52.5,
      readAt: '2026-04-26T19:20:00Z',
      rating: 3,
      status: 'ARCHIVED',
      tableNumber: 'Table 8',
      updatedAt: '2026-04-26T20:15:00Z',
    },
  ],
  pagination: {
    hasNext: false,
    hasPrevious: false,
    limit: 20,
    page: 1,
    total: 3,
    totalPages: 1,
  },
}

const feedbackDetailResponse: ManagerFeedbackDetail = {
  ...feedbackListResponse.items[0],
  order: {
    acceptedBy: {
      id: 'staff-1',
      name: 'Sami Trabelsi',
    },
    createdAt: '2026-04-28T18:00:00Z',
    id: 'order-submitted',
    items: [
      {
        extras: ['Extra lemon'],
        extrasPrice: 1.2,
        itemPrice: 23,
        name: 'Branzino',
        quantity: 1,
        subtotal: 24.2,
      },
    ],
    servedAt: '2026-04-28T18:30:00Z',
    tableNumber: 'Table 12',
    totalPrice: 48.2,
  },
}

function configureFeedbackHooks(summary?: MockQueryResult<ManagerFeedbackSummaryResponse>) {
  feedbackApiMocks.useArchiveManagerFeedbackMutation.mockReturnValue(createMutationHookResult())
  feedbackApiMocks.useBatchArchiveManagerFeedbackMutation.mockReturnValue(
    createMutationHookResult(),
  )
  feedbackApiMocks.useBatchMarkManagerFeedbackReadMutation.mockReturnValue(
    createMutationHookResult(),
  )
  feedbackApiMocks.useGetManagerFeedbackListQuery.mockReturnValue(
    createQueryResult({ data: feedbackListResponse }),
  )
  feedbackApiMocks.useGetManagerFeedbackSummaryQuery.mockReturnValue(
    summary ?? createQueryResult<ManagerFeedbackSummaryResponse>(),
  )
  feedbackApiMocks.useGetManagerFeedbackDetailQuery.mockImplementation((feedbackId: unknown) =>
    typeof feedbackId === 'string'
      ? createQueryResult({ data: feedbackDetailResponse })
      : createQueryResult<ManagerFeedbackDetail>(),
  )
  feedbackApiMocks.useMarkManagerFeedbackReadMutation.mockReturnValue(createMutationHookResult())
  feedbackApiMocks.useUnarchiveManagerFeedbackMutation.mockReturnValue(createMutationHookResult())
}

function renderManagerFeedbackPage() {
  return render(
    <MemoryRouter initialEntries={['/manager/feedback']}>
      <ManagerFeedbackPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  installViewportStubs()
  configureFeedbackHooks()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('manager feedback page', () => {
  it('renders the manager feedback canvas with degraded summary fallback and status-led queue tabs', async () => {
    const user = userEvent.setup()

    renderManagerFeedbackPage()

    expect(screen.getByRole('heading', { name: 'Feedback' })).toBeInTheDocument()
    expect(screen.getByText('Manager feedback workspace')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Rating distribution' })).toBeInTheDocument()
    expect(screen.getByText('Summary is temporarily degraded')).toBeInTheDocument()

    expect(screen.getByRole('tab', { name: /new/i })).toHaveTextContent('1')
    expect(screen.getByRole('tab', { name: /read/i })).toHaveTextContent('1')
    expect(screen.getByRole('tab', { name: /archived/i })).toHaveTextContent('1')

    expect(screen.getByText('Amina Ben Salem')).toBeInTheDocument()
    expect(screen.getAllByText('New')).not.toHaveLength(0)
    expect(
      screen.getByRole('button', { name: /mark amina ben salem feedback as read/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /read/i }))

    expect(screen.getByText('Bassem Triki')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /archive bassem triki feedback/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /mark amina ben salem feedback as read/i }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /archived/i }))

    expect(screen.getByText('Karima Jaziri')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /restore karima jaziri feedback to read/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /archive bassem triki feedback/i }),
    ).not.toBeInTheDocument()
  })
})
