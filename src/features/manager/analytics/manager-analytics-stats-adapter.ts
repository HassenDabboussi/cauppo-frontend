import type {
  AnalyticsPeriod,
  ManagerAnalyticsStatsRequest,
  ManagerAnalyticsStatsSuccessResponse,
} from '@/contracts/rest/manager-analytics.contract'
import {
  formatDateRangeLabel,
  getDateRangeValidationMessage,
  hasDateRangeValidationErrors,
  type DateRangeValidationErrors,
  type IsoDateRange,
  validateDateRange,
} from '@/lib/date-range'

const periodLabels: Record<AnalyticsPeriod, string> = {
  month: 'This Month',
  today: 'Today',
  week: 'This Week',
  year: 'This Year',
}

export type ManagerAnalyticsSelection = {
  customRangeFieldErrors: DateRangeValidationErrors
  customRangeSummary: string | null
  customRangeValidationMessage: string | null
  isCustomRangeApplied: boolean
  periodLabel: string
  queryArgs: ManagerAnalyticsStatsRequest['query'] | null
}

export function getManagerAnalyticsSelection({
  appliedCustomRange,
  period,
}: {
  appliedCustomRange: IsoDateRange | null
  period: AnalyticsPeriod
}): ManagerAnalyticsSelection {
  if (!appliedCustomRange) {
    return {
      customRangeFieldErrors: {},
      customRangeSummary: null,
      customRangeValidationMessage: null,
      isCustomRangeApplied: false,
      periodLabel: periodLabels[period],
      queryArgs: { period },
    }
  }

  const customRangeFieldErrors = validateDateRange(appliedCustomRange)
  const customRangeValidationMessage = getDateRangeValidationMessage(customRangeFieldErrors)

  if (hasDateRangeValidationErrors(customRangeFieldErrors)) {
    return {
      customRangeFieldErrors,
      customRangeSummary: formatDateRangeLabel(appliedCustomRange),
      customRangeValidationMessage,
      isCustomRangeApplied: false,
      periodLabel: 'Custom Range',
      queryArgs: null,
    }
  }

  return {
    customRangeFieldErrors,
    customRangeSummary: formatDateRangeLabel(appliedCustomRange),
    customRangeValidationMessage: null,
    isCustomRangeApplied: true,
    periodLabel: 'Custom Range',
    queryArgs: {
      endDate: appliedCustomRange.endDate,
      startDate: appliedCustomRange.startDate,
    },
  }
}

export function buildManagerAnalyticsStatsAdapter({
  selection,
  stats,
}: {
  selection: ManagerAnalyticsSelection
  stats?: ManagerAnalyticsStatsSuccessResponse
}) {
  const currentStats = selection.customRangeValidationMessage ? undefined : stats

  return {
    customRangeFieldErrors: selection.customRangeFieldErrors,
    customRangeSummary:
      selection.customRangeSummary ??
      (currentStats
        ? formatDateRangeLabel({
            endDate: currentStats.endDate,
            startDate: currentStats.startDate,
          })
        : null),
    customRangeValidationMessage: selection.customRangeValidationMessage,
    freshness: currentStats?.freshness,
    periodLabel: selection.periodLabel,
    stats: currentStats,
    summary: currentStats?.summary,
  }
}
