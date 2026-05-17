import { skipToken } from '@reduxjs/toolkit/query'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import type {
  FeedbackBatchAction,
  FeedbackBatchResult,
} from '@/components/manager/feedback/feedback-batch-actions'
import type {
  ManagerFeedbackRecord,
  ManagerFeedbackStatus,
} from '@/components/manager/feedback/feedback-table'
import type { ManagerFeedbackSummary } from '@/components/manager/feedback/feedback-summary-cards'
import type { FeedbackStatus } from '@/contracts/rest/feedback.contract'
import { resolveActiveRoleProtectedRestGateFailure } from '@/lib/active-role-protected-rest'
import {
  type ManagerFeedbackBatchMutationResponse,
  type ManagerFeedbackDetail,
  type ManagerFeedbackListItem,
  type ManagerFeedbackSummaryResponse,
  useArchiveManagerFeedbackMutation,
  useBatchArchiveManagerFeedbackMutation,
  useBatchMarkManagerFeedbackReadMutation,
  useGetManagerFeedbackDetailQuery,
  useGetManagerFeedbackListQuery,
  useGetManagerFeedbackSummaryQuery,
  useMarkManagerFeedbackReadMutation,
  useUnarchiveManagerFeedbackMutation,
} from '@/services/api/feedback-api'

export type FeedbackWorkspaceTab = 'submitted' | 'read' | 'archived' | 'all'
export type FeedbackSummaryState = 'healthy' | 'degraded'

export type FeedbackWorkspaceNotice = {
  tone: 'destructive' | 'warning'
  title: string
  description: string
} | null

export const feedbackWorkspaceTabs = [
  { label: 'New', value: 'submitted' },
  { label: 'Read', value: 'read' },
  { label: 'Archived', value: 'archived' },
  { label: 'All', value: 'all' },
] as const satisfies ReadonlyArray<{ label: string; value: FeedbackWorkspaceTab }>

const currencyFormatter = new Intl.NumberFormat('en-TN', {
  style: 'currency',
  currency: 'TND',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
})

const isFiniteDate = (value: Date) => !Number.isNaN(value.getTime())

const toDate = (value: string | null | undefined) => {
  if (!value) {
    return null
  }

  const date = new Date(value)
  return isFiniteDate(date) ? date : null
}

const clampRating = (value: number) => Math.min(5, Math.max(0, value))

const formatOrderLabel = (orderId: string) => {
  if (!orderId) {
    return 'Order context pending'
  }

  const compactId = orderId
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-6)
    .toUpperCase()
  return compactId.length > 0 ? `Order ${compactId}` : 'Order context pending'
}

const formatSubmittedAtLabel = (value: string) => {
  const date = toDate(value)

  if (!date) {
    return 'Submission time unavailable'
  }

  return dateTimeFormatter.format(date)
}

const formatOptionalDateTimeLabel = (value: string | null | undefined, fallback: string) => {
  const date = toDate(value)

  if (!date) {
    return fallback
  }

  return dateTimeFormatter.format(date)
}

const formatSubmittedRelativeLabel = (value: string) => {
  const date = toDate(value)

  if (!date) {
    return 'Recent timing unavailable'
  }

  const diffInMinutes = Math.round((date.getTime() - Date.now()) / 60000)
  const absoluteMinutes = Math.abs(diffInMinutes)

  if (absoluteMinutes < 60) {
    return `${absoluteMinutes} minute${absoluteMinutes === 1 ? '' : 's'} ago`
  }

  const absoluteHours = Math.round(absoluteMinutes / 60)
  if (absoluteHours < 24) {
    return `${absoluteHours} hour${absoluteHours === 1 ? '' : 's'} ago`
  }

  const absoluteDays = Math.round(absoluteHours / 24)
  return `${absoluteDays} day${absoluteDays === 1 ? '' : 's'} ago`
}

const formatSummaryPeriodLabel = (summary: ManagerFeedbackSummaryResponse) => {
  const startDate = toDate(summary.startDate)
  const endDate = toDate(summary.endDate)

  if (startDate && endDate) {
    return `${shortDateFormatter.format(startDate)} - ${shortDateFormatter.format(endDate)}`
  }

  switch (summary.period) {
    case 'today':
      return 'Today'
    case 'week':
      return 'Last 7 days'
    case 'month':
      return 'This month'
    case 'year':
      return 'This year'
    default:
      return 'All time'
  }
}

const getVisitLabel = (value: string) => {
  const date = toDate(value)

  if (!date) {
    return 'Guest visit'
  }

  const hour = date.getHours()

  if (hour < 11) {
    return 'Breakfast service'
  }
  if (hour < 15) {
    return 'Lunch service'
  }
  if (hour < 18) {
    return 'Afternoon service'
  }

  return 'Dinner service'
}

const getRecommendedAction = (status: FeedbackStatus) => {
  switch (status) {
    case 'SUBMITTED':
      return 'Review the feedback and mark it as read.'
    case 'READ':
      return 'Archive once follow-up is complete.'
    case 'ARCHIVED':
      return 'Unarchive only if follow-up must reopen.'
    default:
      return 'Review the feedback lifecycle.'
  }
}

const getOrderStatusLabel = (
  status: ManagerFeedbackDetail['order'] extends infer T
    ? T extends { status: infer TStatus }
      ? TStatus | null
      : null
    : null,
) => {
  switch (status) {
    case 'PENDING':
      return 'Pending'
    case 'ACCEPTED':
      return 'Accepted'
    case 'PREPARING':
      return 'Preparing'
    case 'READY':
      return 'Ready'
    case 'SERVED':
      return 'Served'
    case 'PAID':
      return 'Paid'
    case 'CANCELLED':
      return 'Cancelled'
    default:
      return 'Status unavailable'
  }
}

const buildFeedbackTags = (rating: number, status: FeedbackStatus) => {
  const tags: string[] = []

  if (rating >= 4) {
    tags.push('praise')
  }
  if (rating > 0 && rating <= 2) {
    tags.push('follow-up')
  }
  if (status === 'SUBMITTED') {
    tags.push('needs-review')
  }

  return tags
}

const buildManagerNote = (
  feedback: Pick<ManagerFeedbackListItem, 'orderTotal' | 'tableNumber'>,
  detail?: ManagerFeedbackDetail | null,
) => {
  const parts: string[] = []

  if (feedback.tableNumber) {
    parts.push(feedback.tableNumber)
  }

  const total = detail?.order?.totalPrice ?? feedback.orderTotal
  if (typeof total === 'number') {
    parts.push(`Total ${currencyFormatter.format(total)}`)
  }

  if (detail?.order?.status) {
    parts.push(getOrderStatusLabel(detail.order.status))
  }

  if (detail?.order?.acceptedBy?.name) {
    parts.push(`Handled by ${detail.order.acceptedBy.name}`)
  } else if (detail?.order?.acceptedBy?.id) {
    parts.push('Handled by staff member (name unavailable)')
  }

  if (detail?.order) {
    const detailedLineCount = detail.order.items.length
    const itemCount = detail.order.itemCount

    if (detailedLineCount > 0 && typeof itemCount === 'number' && itemCount !== detailedLineCount) {
      parts.push(
        `${itemCount} items across ${detailedLineCount} line${detailedLineCount === 1 ? '' : 's'}`,
      )
    } else if (detailedLineCount > 0) {
      parts.push(`${detailedLineCount} order line${detailedLineCount === 1 ? '' : 's'} available`)
    } else if (typeof itemCount === 'number' && itemCount > 0) {
      parts.push(`${itemCount} items recorded, line details unavailable`)
    }
  }

  return parts.length > 0
    ? parts.join(' · ')
    : 'Order context details are limited for this feedback right now.'
}

const buildAcceptedByLabel = (detail?: ManagerFeedbackDetail | null) => {
  const acceptedByName = detail?.order?.acceptedBy?.name?.trim()

  if (acceptedByName) {
    return `Handled by ${acceptedByName}`
  }

  if (detail?.order?.acceptedBy?.id) {
    return 'Handled by staff member (name unavailable)'
  }

  return 'Assigned staff context unavailable'
}

const buildItemContext = (detail?: ManagerFeedbackDetail | null) => {
  const detailedLineCount = detail?.order?.items.length ?? 0
  const itemCount = detail?.order?.itemCount

  if (detailedLineCount > 0) {
    const itemLines =
      detail?.order?.items.map((item) => {
        const extras = item.extras.length > 0 ? ` + ${item.extras.join(', ')}` : ''
        return `${item.quantity}x ${item.name}${extras}`
      }) ?? []

    return {
      itemContextLabel:
        typeof itemCount === 'number' && itemCount !== detailedLineCount
          ? `${itemCount} items on the order across ${detailedLineCount} lines.`
          : `${detailedLineCount} detailed order line${detailedLineCount === 1 ? '' : 's'} available.`,
      itemLines,
    }
  }

  if (typeof itemCount === 'number' && itemCount > 0) {
    return {
      itemContextLabel: `${itemCount} items on the order, but line details are unavailable.`,
      itemLines: [],
    }
  }

  return {
    itemContextLabel: 'Item details unavailable from the current order projection.',
    itemLines: [],
  }
}

const buildFeedbackRecord = (
  feedback: ManagerFeedbackListItem,
  detail?: ManagerFeedbackDetail | null,
): ManagerFeedbackRecord => {
  const { itemContextLabel, itemLines } = buildItemContext(detail)

  return {
    id: feedback.feedbackId,
    customerName: detail?.customerName?.trim() || feedback.customerName?.trim() || 'Guest',
    orderLabel: formatOrderLabel(detail?.order?.id || feedback.orderId),
    orderStatusLabel: getOrderStatusLabel(detail?.order?.status ?? null),
    rating: clampRating(detail?.rating ?? feedback.rating),
    status: (detail?.status ?? feedback.status) as ManagerFeedbackStatus,
    orderPlacedAtLabel: formatOptionalDateTimeLabel(
      detail?.order?.createdAt,
      'Order time unavailable',
    ),
    orderServedAtLabel: formatOptionalDateTimeLabel(
      detail?.order?.servedAt,
      'Service completion unavailable',
    ),
    orderTotalLabel:
      typeof (detail?.order?.totalPrice ?? feedback.orderTotal) === 'number'
        ? currencyFormatter.format((detail?.order?.totalPrice ?? feedback.orderTotal) as number)
        : 'Total unavailable',
    acceptedByLabel: buildAcceptedByLabel(detail),
    itemContextLabel,
    itemLines,
    submittedAtLabel: formatSubmittedAtLabel(detail?.createdAt ?? feedback.createdAt),
    submittedRelativeLabel: formatSubmittedRelativeLabel(detail?.createdAt ?? feedback.createdAt),
    summary:
      detail?.content?.trim() ||
      feedback.content?.trim() ||
      'No written comment was included with this feedback rating.',
    tableLabel:
      detail?.order?.tableNumber?.trim() ||
      feedback.tableNumber?.trim() ||
      'Table context unavailable',
    visitLabel: getVisitLabel(detail?.order?.servedAt ?? detail?.createdAt ?? feedback.createdAt),
    tags: buildFeedbackTags(detail?.rating ?? feedback.rating, detail?.status ?? feedback.status),
    recommendedAction: getRecommendedAction(detail?.status ?? feedback.status),
    managerNote: buildManagerNote(feedback, detail),
  }
}

const buildFallbackSummary = (
  records: ReadonlyArray<ManagerFeedbackRecord>,
): ManagerFeedbackSummary => {
  const totalCount = records.length
  const totalRating = records.reduce((sum, record) => sum + record.rating, 0)
  const averageRating = totalCount === 0 ? 0 : totalRating / totalCount

  return {
    averageRating,
    totalCount,
    submittedCount: records.filter((record) => record.status === 'SUBMITTED').length,
    readCount: records.filter((record) => record.status === 'READ').length,
    archivedCount: records.filter((record) => record.status === 'ARCHIVED').length,
    periodLabel: 'Queue preview',
    distribution: [5, 4, 3, 2, 1].map((rating) => {
      const count = records.filter((record) => Math.round(record.rating) === rating).length
      const percentage = totalCount === 0 ? 0 : Math.round((count / totalCount) * 100)

      return { rating, count, percentage }
    }),
  }
}

const buildLiveSummary = (summary: ManagerFeedbackSummaryResponse): ManagerFeedbackSummary => {
  const totalCount = summary.summary.totalCount

  return {
    averageRating: summary.summary.averageRating,
    totalCount,
    submittedCount: summary.summary.newCount,
    readCount: summary.summary.readCount,
    archivedCount: summary.summary.archivedCount,
    periodLabel: formatSummaryPeriodLabel(summary),
    distribution: [5, 4, 3, 2, 1].map((rating) => {
      const count = summary.distribution[String(rating) as keyof typeof summary.distribution] ?? 0
      const percentage = totalCount === 0 ? 0 : Math.round((count / totalCount) * 100)
      return { rating, count, percentage }
    }),
  }
}

const filterFeedbackRecords = (
  records: ReadonlyArray<ManagerFeedbackRecord>,
  activeTab: FeedbackWorkspaceTab,
) => {
  if (activeTab === 'all') {
    return records
  }

  const status =
    activeTab === 'submitted' ? 'SUBMITTED' : activeTab === 'read' ? 'READ' : 'ARCHIVED'
  return records.filter((record) => record.status === status)
}

const getSkippedReason = (action: FeedbackBatchAction, skippedArchived: boolean) => {
  if (action === 'mark-read') {
    return skippedArchived
      ? 'Archived items were skipped because ARCHIVED to READ is only allowed through explicit unarchive in the detail panel.'
      : 'Only newly submitted feedback can be marked as read in batch.'
  }

  return 'Only feedback already in READ can move to ARCHIVED in batch.'
}

const combineBatchSkipReason = (
  localReason: string,
  localSkippedCount: number,
  response: ManagerFeedbackBatchMutationResponse,
) => {
  if (response.skippedCount > 0 && response.skippedReason) {
    return localSkippedCount > 0
      ? `${localReason} ${response.skippedReason}`
      : response.skippedReason
  }

  if (response.skippedCount > 0) {
    return localSkippedCount > 0
      ? `${localReason} Some selected feedback remained unchanged after the backend operation.`
      : 'Some selected feedback remained unchanged after the backend operation.'
  }

  return localReason
}

export function useManagerFeedbackWorkspace() {
  const [activeTab, setActiveTab] = useState<FeedbackWorkspaceTab>('submitted')
  const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedFeedbackIds, setSelectedFeedbackIds] = useState<ReadonlySet<string>>(new Set())
  const [batchResult, setBatchResult] = useState<FeedbackBatchResult | null>(null)
  const [notice, setNotice] = useState<FeedbackWorkspaceNotice>(null)

  const listQuery = useGetManagerFeedbackListQuery(undefined)
  const summaryQuery = useGetManagerFeedbackSummaryQuery(undefined)
  const detailQuery = useGetManagerFeedbackDetailQuery(
    isDetailOpen && selectedFeedbackId ? selectedFeedbackId : skipToken,
  )
  const [markRead, markReadState] = useMarkManagerFeedbackReadMutation()
  const [archive, archiveState] = useArchiveManagerFeedbackMutation()
  const [unarchive, unarchiveState] = useUnarchiveManagerFeedbackMutation()
  const [batchRead, batchReadState] = useBatchMarkManagerFeedbackReadMutation()
  const [batchArchive, batchArchiveState] = useBatchArchiveManagerFeedbackMutation()

  const feedbackRecords = useMemo<ReadonlyArray<ManagerFeedbackRecord>>(
    () => (listQuery.data?.items ?? []).map((item) => buildFeedbackRecord(item)),
    [listQuery.data?.items],
  )

  const summaryState: FeedbackSummaryState = summaryQuery.data ? 'healthy' : 'degraded'
  const summary = useMemo<ManagerFeedbackSummary>(
    () =>
      summaryQuery.data
        ? buildLiveSummary(summaryQuery.data)
        : buildFallbackSummary(feedbackRecords),
    [feedbackRecords, summaryQuery.data],
  )

  const visibleRecords = useMemo(
    () => filterFeedbackRecords(feedbackRecords, activeTab),
    [activeTab, feedbackRecords],
  )

  const selectedFeedbackRecord = useMemo(
    () => feedbackRecords.find((record) => record.id === selectedFeedbackId) ?? null,
    [feedbackRecords, selectedFeedbackId],
  )

  const selectedFeedback = useMemo(() => {
    if (!selectedFeedbackRecord) {
      return null
    }

    return detailQuery.data
      ? buildFeedbackRecord(detailQuery.data, detailQuery.data)
      : selectedFeedbackRecord
  }, [detailQuery.data, selectedFeedbackRecord])

  const selectedVisibleIds = useMemo(
    () =>
      visibleRecords
        .filter((record) => selectedFeedbackIds.has(record.id))
        .map((record) => record.id),
    [selectedFeedbackIds, visibleRecords],
  )

  const selectedRecords = useMemo(
    () => feedbackRecords.filter((record) => selectedFeedbackIds.has(record.id)),
    [feedbackRecords, selectedFeedbackIds],
  )

  const selectionSummary = useMemo(
    () =>
      selectedRecords.reduce(
        (counts, record) => ({
          archived: counts.archived + (record.status === 'ARCHIVED' ? 1 : 0),
          read: counts.read + (record.status === 'READ' ? 1 : 0),
          submitted: counts.submitted + (record.status === 'SUBMITTED' ? 1 : 0),
        }),
        { archived: 0, read: 0, submitted: 0 },
      ),
    [selectedRecords],
  )

  useEffect(() => {
    const validIds = new Set(feedbackRecords.map((record) => record.id))

    setSelectedFeedbackIds((currentValue) => {
      const nextValue = new Set<string>()

      for (const feedbackId of currentValue) {
        if (validIds.has(feedbackId)) {
          nextValue.add(feedbackId)
        }
      }

      return nextValue.size === currentValue.size ? currentValue : nextValue
    })

    if (selectedFeedbackId && !validIds.has(selectedFeedbackId)) {
      setSelectedFeedbackId(null)
      setIsDetailOpen(false)
    }
  }, [feedbackRecords, selectedFeedbackId])

  const isInitialLoading = listQuery.isLoading && !listQuery.data
  const isRefreshing =
    listQuery.isFetching ||
    summaryQuery.isFetching ||
    detailQuery.isFetching ||
    markReadState.isLoading ||
    archiveState.isLoading ||
    unarchiveState.isLoading ||
    batchReadState.isLoading ||
    batchArchiveState.isLoading

  const listLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(listQuery.error)
  const summaryLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(summaryQuery.error)
  const isForbidden =
    !listLiveGateFailure &&
    isApiError(listQuery.error) &&
    listQuery.error.status === 403 &&
    !listQuery.data
  const isLiveActivationStopped =
    !listQuery.data && Boolean(listLiveGateFailure || summaryLiveGateFailure)
  const listErrorMessage = listQuery.error
    ? getApiErrorMessage(listQuery.error, 'Unable to load the manager feedback queue right now.')
    : null
  const summaryErrorMessage = summaryQuery.error
    ? getApiErrorMessage(summaryQuery.error, 'Unable to load live feedback summary right now.')
    : null

  const refreshWorkspace = useCallback(async () => {
    setNotice(null)
    const [listResult, summaryResult] = await Promise.all([
      listQuery.refetch(),
      summaryQuery.refetch(),
    ])

    if (
      ('error' in listResult && listResult.error) ||
      ('error' in summaryResult && summaryResult.error)
    ) {
      setNotice({
        tone: 'warning',
        title: 'Feedback refresh partially failed',
        description: getApiErrorMessage(
          ('error' in listResult && listResult.error) ||
            ('error' in summaryResult && summaryResult.error)
            ? 'error' in listResult && listResult.error
              ? listResult.error
              : summaryResult.error
            : null,
          'One or more feedback reads could not be refreshed.',
        ),
      })
    }
  }, [listQuery, summaryQuery])

  const resetSelectionState = useCallback(() => {
    setSelectedFeedbackIds(new Set<string>())
    setBatchResult(null)
  }, [])

  const handleTabChange = useCallback(
    (value: FeedbackWorkspaceTab) => {
      setActiveTab(value)
      resetSelectionState()
    },
    [resetSelectionState],
  )

  const openDetails = useCallback((record: ManagerFeedbackRecord) => {
    setSelectedFeedbackId(record.id)
    setIsDetailOpen(true)
    setNotice(null)
  }, [])

  const toggleFeedbackSelection = useCallback((feedbackId: string, checked: boolean) => {
    setBatchResult(null)
    setSelectedFeedbackIds((currentValue) => {
      const nextValue = new Set(currentValue)

      if (checked) {
        nextValue.add(feedbackId)
      } else {
        nextValue.delete(feedbackId)
      }

      return nextValue
    })
  }, [])

  const toggleAllVisibleFeedback = useCallback(
    (checked: boolean) => {
      setBatchResult(null)
      setSelectedFeedbackIds((currentValue) => {
        const nextValue = new Set(currentValue)

        for (const feedbackId of visibleRecords.map((record) => record.id)) {
          if (checked) {
            nextValue.add(feedbackId)
          } else {
            nextValue.delete(feedbackId)
          }
        }

        return nextValue
      })
    },
    [visibleRecords],
  )

  const runSingleMutation = useCallback(
    async (feedbackId: string, action: 'mark-read' | 'archive' | 'unarchive') => {
      setNotice(null)
      setBatchResult(null)

      try {
        if (action === 'mark-read') {
          await markRead(feedbackId).unwrap()
        } else if (action === 'archive') {
          await archive(feedbackId).unwrap()
        } else {
          await unarchive(feedbackId).unwrap()
        }

        setSelectedFeedbackIds((currentValue) => {
          if (!currentValue.has(feedbackId)) {
            return currentValue
          }

          const nextValue = new Set(currentValue)
          nextValue.delete(feedbackId)
          return nextValue
        })
      } catch (error) {
        setNotice({
          tone: 'destructive',
          title: 'Feedback update failed',
          description: getApiErrorMessage(error, 'The feedback status could not be updated.'),
        })
      }
    },
    [archive, markRead, unarchive],
  )

  const applyBatchAction = useCallback(
    async (action: FeedbackBatchAction) => {
      const eligibleStatus: FeedbackStatus = action === 'mark-read' ? 'SUBMITTED' : 'READ'
      const selectedSnapshot = feedbackRecords.filter((record) =>
        selectedFeedbackIds.has(record.id),
      )
      const eligibleIds = selectedSnapshot
        .filter((record) => record.status === eligibleStatus)
        .map((record) => record.id)
      const localSkippedIds = selectedSnapshot
        .filter((record) => record.status !== eligibleStatus)
        .map((record) => record.id)
      const localSkippedReason = getSkippedReason(
        action,
        selectedSnapshot.some((record) => record.status === 'ARCHIVED'),
      )

      setNotice(null)

      if (eligibleIds.length === 0) {
        setBatchResult({
          action,
          requestedCount: selectedSnapshot.length,
          skippedCount: localSkippedIds.length,
          skippedReason: localSkippedReason,
          updatedCount: 0,
        })
        setSelectedFeedbackIds(new Set(localSkippedIds))
        return
      }

      try {
        const response =
          action === 'mark-read'
            ? await batchRead({ feedbackIds: eligibleIds }).unwrap()
            : await batchArchive({ feedbackIds: eligibleIds }).unwrap()
        const processedIds =
          response.feedbackIds.length > 0
            ? new Set(response.feedbackIds)
            : response.updatedCount === eligibleIds.length
              ? new Set(eligibleIds)
              : new Set<string>()
        const responseSkippedIds = eligibleIds.filter((feedbackId) => !processedIds.has(feedbackId))
        const totalSkippedCount =
          localSkippedIds.length + response.skippedCount + responseSkippedIds.length

        setSelectedFeedbackIds(new Set([...localSkippedIds, ...responseSkippedIds]))
        setBatchResult({
          action,
          requestedCount: selectedSnapshot.length,
          skippedCount: totalSkippedCount,
          skippedReason: combineBatchSkipReason(
            localSkippedReason,
            localSkippedIds.length,
            response,
          ),
          updatedCount: response.updatedCount,
        })
      } catch (error) {
        setNotice({
          tone: 'destructive',
          title: 'Batch update failed',
          description: getApiErrorMessage(error, 'The selected feedback could not be updated.'),
        })
      }
    },
    [batchArchive, batchRead, feedbackRecords, selectedFeedbackIds],
  )

  return {
    activeTab,
    applyBatchAction,
    archiveFeedback: (feedbackId: string) => runSingleMutation(feedbackId, 'archive'),
    batchResult,
    clearSelection: resetSelectionState,
    feedbackRecords,
    handleTabChange,
    isDetailOpen,
    isForbidden,
    isInitialLoading,
    isLiveActivationStopped,
    isRefreshing,
    listErrorMessage,
    markFeedbackRead: (feedbackId: string) => runSingleMutation(feedbackId, 'mark-read'),
    notice,
    openDetails,
    refreshWorkspace,
    selectedFeedback,
    selectedRecords,
    selectedVisibleIds,
    selectionSummary,
    setIsDetailOpen,
    setNotice,
    summary,
    summaryErrorMessage,
    summaryState,
    toggleAllVisibleFeedback,
    toggleFeedbackSelection,
    unarchiveFeedback: (feedbackId: string) => runSingleMutation(feedbackId, 'unarchive'),
    visibleRecords,
  }
}
