import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ManagerFeedbackWorkspace } from '@/features/manager/feedback/manager-feedback-workspace'
import type {
  ManagerFeedbackBatchMutationResponse,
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

const createMutationState = () => ({ isLoading: false })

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
    items: [],
    servedAt: '2026-04-28T18:30:00Z',
    tableNumber: 'Table 12',
    totalPrice: 48.2,
  },
}

function createResolvedMutation(response: ManagerFeedbackBatchMutationResponse) {
  const mutation = vi.fn().mockReturnValue({
    unwrap: vi.fn().mockResolvedValue(response),
  })

  return [mutation, createMutationState()] as const
}

function configureFeedbackHooks(options?: {
  batchArchiveResponse?: ManagerFeedbackBatchMutationResponse
  batchReadResponse?: ManagerFeedbackBatchMutationResponse
  summary?: MockQueryResult<ManagerFeedbackSummaryResponse>
}) {
  feedbackApiMocks.useArchiveManagerFeedbackMutation.mockReturnValue([
    vi.fn(() => ({ unwrap: vi.fn().mockResolvedValue(undefined) })),
    createMutationState(),
  ])
  feedbackApiMocks.useBatchArchiveManagerFeedbackMutation.mockReturnValue(
    createResolvedMutation(
      options?.batchArchiveResponse ?? {
        feedbackIds: ['feedback-read'],
        processedAt: '2026-04-29T08:00:00Z',
        skippedCount: 0,
        skippedReason: null,
        updatedCount: 1,
      },
    ),
  )
  feedbackApiMocks.useBatchMarkManagerFeedbackReadMutation.mockReturnValue(
    createResolvedMutation(
      options?.batchReadResponse ?? {
        feedbackIds: ['feedback-submitted'],
        processedAt: '2026-04-29T07:30:00Z',
        skippedCount: 0,
        skippedReason: null,
        updatedCount: 1,
      },
    ),
  )
  feedbackApiMocks.useGetManagerFeedbackListQuery.mockReturnValue(
    createQueryResult({ data: feedbackListResponse }),
  )
  feedbackApiMocks.useGetManagerFeedbackSummaryQuery.mockReturnValue(
    options?.summary ?? createQueryResult<ManagerFeedbackSummaryResponse>(),
  )
  feedbackApiMocks.useGetManagerFeedbackDetailQuery.mockImplementation((feedbackId: unknown) =>
    typeof feedbackId === 'string'
      ? createQueryResult({ data: feedbackDetailResponse })
      : createQueryResult<ManagerFeedbackDetail>(),
  )
  feedbackApiMocks.useMarkManagerFeedbackReadMutation.mockReturnValue([
    vi.fn(() => ({ unwrap: vi.fn().mockResolvedValue(undefined) })),
    createMutationState(),
  ])
  feedbackApiMocks.useUnarchiveManagerFeedbackMutation.mockReturnValue([
    vi.fn(() => ({ unwrap: vi.fn().mockResolvedValue(undefined) })),
    createMutationState(),
  ])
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

describe('manager feedback batch actions', () => {
  it('shows batch moderation controls and reports a successful mark-read batch result', async () => {
    const user = userEvent.setup()

    render(<ManagerFeedbackWorkspace />)

    await user.click(
      screen.getByRole('checkbox', { name: /select feedback from amina ben salem/i }),
    )

    expect(screen.getByRole('heading', { name: 'Batch moderation' })).toBeInTheDocument()
    expect(screen.getByText('1 selected')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^mark read$/i }))

    const batchReadMutation =
      feedbackApiMocks.useBatchMarkManagerFeedbackReadMutation.mock.results[0]?.value?.[0]

    await waitFor(() => {
      expect(batchReadMutation).toHaveBeenCalledWith({ feedbackIds: ['feedback-submitted'] })
    })

    expect(await screen.findByText('Batch read complete')).toBeInTheDocument()
    expect(screen.getByText('1 selected item were marked as read.')).toBeInTheDocument()
  })

  it('keeps non-eligible selections explicit and reports a partial batch archive result on the all tab', async () => {
    const user = userEvent.setup()

    render(<ManagerFeedbackWorkspace />)

    await user.click(screen.getByRole('tab', { name: /all/i }))
    await user.click(screen.getByRole('checkbox', { name: /select all visible feedback/i }))
    await user.click(screen.getByRole('button', { name: /archive selected/i }))

    const batchArchiveMutation =
      feedbackApiMocks.useBatchArchiveManagerFeedbackMutation.mock.results[0]?.value?.[0]

    await waitFor(() => {
      expect(batchArchiveMutation).toHaveBeenCalledWith({ feedbackIds: ['feedback-read'] })
    })

    expect(await screen.findByText('Partial batch result')).toBeInTheDocument()
    expect(screen.getByText(/1 of 3 selected items were archived\./i)).toBeInTheDocument()
    expect(
      screen.getByText(/only feedback already in read can move to archived in batch\./i),
    ).toBeInTheDocument()
    expect(screen.getByText('2 selected')).toBeInTheDocument()
  })
})
