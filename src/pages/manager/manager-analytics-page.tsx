import { skipToken } from '@reduxjs/toolkit/query'
import { Clock3, DollarSign, Loader2, RefreshCw, ShoppingBag, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import { AnalyticsChartGrid } from '@/components/manager/analytics/analytics-chart-grid'
import { AnalyticsErrorState } from '@/components/manager/analytics/analytics-error-state'
import { AnalyticsFreshnessNote } from '@/components/manager/analytics/analytics-freshness-note'
import { AnalyticsPeriodToolbar } from '@/components/manager/analytics/analytics-period-toolbar'
import { formatCurrency, getFreshnessSummary } from '@/components/manager/manager-dashboard-helpers'
import { ContentActivationStoppedState } from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  AnalyticsPeriod,
  AnalyticsFreshness,
} from '@/contracts/rest/manager-analytics.contract'
import {
  buildManagerAnalyticsStatsAdapter,
  getManagerAnalyticsSelection,
} from '@/features/manager/analytics/manager-analytics-stats-adapter'
import { resolveActiveRoleProtectedRestGateFailure } from '@/lib/active-role-protected-rest'
import { useGetManagerStatsQuery } from '@/services/api/analytics-api'

function AnalyticsSummaryCards({
  customRangeValidationMessage,
  freshness,
  isLoading,
  summary,
}: {
  customRangeValidationMessage?: string | null
  freshness?: AnalyticsFreshness
  isLoading: boolean
  summary?: {
    averageOrderValue: number
    peakDay: string
    peakHour: string
    totalOrders: number
    totalRevenue: number
  }
}) {
  const cards = [
    {
      description: customRangeValidationMessage
        ? customRangeValidationMessage
        : freshness
          ? getFreshnessSummary(freshness)
          : 'Historical revenue for the selected period.',
      icon: DollarSign,
      label: 'Revenue',
      value: customRangeValidationMessage
        ? 'Check range'
        : summary
          ? formatCurrency(summary.totalRevenue)
          : 'Unavailable',
    },
    {
      description: customRangeValidationMessage
        ? 'Fix the range before historical totals can be rendered.'
        : 'Finalized orders in the selected period.',
      icon: ShoppingBag,
      label: 'Orders',
      value: customRangeValidationMessage
        ? 'Fix dates'
        : summary
          ? String(summary.totalOrders)
          : 'Unavailable',
    },
    {
      description: customRangeValidationMessage
        ? 'Average order value stays hidden until the custom range is valid.'
        : 'Average order value across the selected period.',
      icon: TrendingUp,
      label: 'Avg order value',
      value: customRangeValidationMessage
        ? 'Invalid'
        : summary
          ? formatCurrency(summary.averageOrderValue)
          : 'Unavailable',
    },
    {
      description: customRangeValidationMessage
        ? 'Peak service stays blocked until the selected date range is valid.'
        : summary?.peakDay || 'Derived from the orders-by-hour breakdown.',
      icon: Clock3,
      label: 'Peak service',
      value: customRangeValidationMessage ? 'Invalid' : summary?.peakHour || 'Unavailable',
    },
  ] as const

  return (
    <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
      {cards.map((card) => {
        const Icon = card.icon

        return (
          <Card className='border-neutral-200 bg-surface shadow-sm' key={card.label}>
            <CardContent className='p-5'>
              <div className='flex items-start justify-between gap-4'>
                <div className='space-y-1'>
                  <p className='text-sm text-neutral-500'>{card.label}</p>
                  {isLoading ? (
                    <Skeleton className='h-8 w-24 bg-neutral-200' />
                  ) : (
                    <p className='text-2xl font-bold text-neutral-dark'>{card.value}</p>
                  )}
                  {isLoading ? (
                    <Skeleton className='h-4 w-40 bg-neutral-200' />
                  ) : (
                    <p className='max-w-[18rem] text-sm text-neutral-500'>{card.description}</p>
                  )}
                </div>
                <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                  <Icon className='h-5 w-5' />
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export function ManagerAnalyticsPage() {
  const navigate = useNavigate()
  const [period, setPeriod] = useState<AnalyticsPeriod>('week')
  const [isCustomRangeOpen, setIsCustomRangeOpen] = useState(false)
  const [customRangeDraft, setCustomRangeDraft] = useState({ endDate: '', startDate: '' })
  const [appliedCustomRange, setAppliedCustomRange] = useState<{
    endDate: string
    startDate: string
  } | null>(null)

  const selection = getManagerAnalyticsSelection({ appliedCustomRange, period })
  const statsQuery = useGetManagerStatsQuery(selection.queryArgs ?? skipToken)
  const statsAdapter = buildManagerAnalyticsStatsAdapter({ selection, stats: statsQuery.data })
  const stats = statsAdapter.stats
  const gateFailure = resolveActiveRoleProtectedRestGateFailure(statsQuery.error)
  const isLoading = statsQuery.isLoading && !stats
  const isRefreshing = statsQuery.isFetching
  const errorMessage = statsQuery.error
    ? getApiErrorMessage(statsQuery.error, 'Unable to load manager analytics right now.')
    : null
  const isForbidden = isApiError(statsQuery.error) && statsQuery.error.code === 'FORBIDDEN'
  const customRangeValidationMessage = statsAdapter.customRangeValidationMessage

  const handleRefresh = () => {
    void statsQuery.refetch()
  }

  if (gateFailure && !stats) {
    return (
      <ContentActivationStoppedState
        description='Historical analytics stays on the approved REST lane. This route stops explicitly until the active-role protected REST gate is re-enabled after a disablement or rollback.'
        redirectPath='/manager/overview'
        retryAction={{ label: 'Retry', onClick: handleRefresh }}
        title='Manager analytics paused'
      />
    )
  }

  return (
    <div className='space-y-8'>
      <Card className='overflow-hidden border-primary/15 bg-[linear-gradient(135deg,rgba(138,155,92,0.12),rgba(201,162,39,0.08),rgba(255,255,255,0.96))] shadow-sm'>
        <CardContent className='flex flex-col gap-6 p-6'>
          <div className='flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between'>
            <div className='space-y-3'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  Historical analytics route
                </Badge>
                <Badge
                  className='border-accent/20 bg-accent/10 text-accent-foreground'
                  variant='outline'
                >
                  {statsAdapter.periodLabel}
                </Badge>
                {statsAdapter.customRangeSummary ? (
                  <Badge
                    className='border-neutral-200 bg-surface text-neutral-dark'
                    variant='outline'
                  >
                    {statsAdapter.customRangeSummary}
                  </Badge>
                ) : null}
              </div>
              <div className='space-y-2'>
                <h1 className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                  Analytics
                </h1>
                <p className='max-w-3xl text-sm leading-relaxed text-neutral-600'>
                  Review historical revenue, order mix, category contribution, and peak service
                  windows without leaving the established manager dashboard shell.
                </p>
              </div>
            </div>

            <div className='flex items-center gap-3'>
              <Button
                className='gap-2 border-neutral-200 bg-surface text-neutral-dark'
                disabled={isRefreshing}
                onClick={handleRefresh}
                size='sm'
                type='button'
                variant='outline'
              >
                {isRefreshing ? (
                  <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                ) : (
                  <RefreshCw className='h-4 w-4' aria-hidden='true' />
                )}
                Refresh analytics
              </Button>
            </div>
          </div>

          <AnalyticsPeriodToolbar
            customRangeFieldErrors={statsAdapter.customRangeFieldErrors}
            customRangeSummary={statsAdapter.customRangeSummary}
            customRangeValidationMessage={customRangeValidationMessage}
            customRangeDraft={customRangeDraft}
            isCustomRangeApplied={selection.isCustomRangeApplied}
            isCustomRangeOpen={isCustomRangeOpen}
            onApplyCustomRange={() => {
              setAppliedCustomRange({ ...customRangeDraft })
            }}
            onCustomRangeChange={(field, value) => {
              setCustomRangeDraft((currentDraft) => ({ ...currentDraft, [field]: value }))
            }}
            onCustomRangeOpenChange={setIsCustomRangeOpen}
            onPeriodChange={(nextPeriod) => {
              setPeriod(nextPeriod)
              setAppliedCustomRange(null)
            }}
            onResetCustomRange={() => {
              setCustomRangeDraft({ endDate: '', startDate: '' })
              setAppliedCustomRange(null)
              setIsCustomRangeOpen(false)
            }}
            period={period}
          />
        </CardContent>
      </Card>

      {stats ? <AnalyticsFreshnessNote freshness={stats.freshness} /> : null}

      {customRangeValidationMessage ? (
        <AnalyticsErrorState
          description={customRangeValidationMessage}
          title='Custom date range is invalid'
          tone='invalid-range'
        />
      ) : null}

      {errorMessage && !stats ? (
        <Alert variant='destructive'>
          <AlertTitle>
            {isForbidden ? 'Analytics is outside the current role scope' : 'Analytics unavailable'}
          </AlertTitle>
          <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <span>{errorMessage}</span>
            <Button
              className='border-red-200 bg-white text-red-700 hover:bg-red-50'
              onClick={isForbidden ? () => navigate('/role-picker') : handleRefresh}
              type='button'
              variant='outline'
            >
              {isForbidden ? 'Switch role' : 'Retry'}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <AnalyticsSummaryCards
        customRangeValidationMessage={customRangeValidationMessage}
        freshness={statsAdapter.freshness}
        isLoading={isLoading}
        summary={statsAdapter.summary}
      />

      {errorMessage && stats ? (
        <Alert className='border-amber-200 bg-amber-50 text-amber-950 [&>svg]:text-amber-700'>
          <Clock3 className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Showing the latest successful analytics snapshot</AlertTitle>
          <AlertDescription>
            {errorMessage} Historical charts stay visible so the manager can keep scanning the last
            known dataset instead of dropping into a blank route.
          </AlertDescription>
        </Alert>
      ) : null}

      <AnalyticsChartGrid
        customRangeValidationMessage={customRangeValidationMessage}
        errorMessage={errorMessage}
        isLoading={isLoading}
        onRetry={handleRefresh}
        stats={stats}
      />
    </div>
  )
}
