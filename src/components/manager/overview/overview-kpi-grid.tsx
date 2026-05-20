import { ArrowDownRight, ArrowUpRight, DollarSign, Layers, Minus, ShoppingBag, TrendingUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  AnalyticsDelta,
  ManagerAnalyticsOverviewSuccessResponse,
} from '@/contracts/rest/manager-analytics.contract'

type OverviewKpiGridState = 'empty' | 'forbidden' | 'live' | 'loading' | 'partial-failure' | 'stale'

type OverviewKpiGridProps = {
  overview?: ManagerAnalyticsOverviewSuccessResponse
  isLoading: boolean
  state: OverviewKpiGridState
}

const gridStateStyles: Record<OverviewKpiGridState, string> = {
  empty: 'border-neutral-200 bg-neutral-100 text-neutral-600',
  forbidden: 'border-red-200 bg-red-100 text-red-700',
  live: 'border-emerald-200 bg-emerald-100 text-emerald-700',
  loading: 'border-neutral-200 bg-neutral-100 text-neutral-600',
  'partial-failure': 'border-amber-200 bg-amber-100 text-amber-800',
  stale: 'border-amber-200 bg-amber-100 text-amber-800',
}

const gridStateLabels: Record<OverviewKpiGridState, string> = {
  empty: 'No data',
  forbidden: 'Restricted',
  live: 'Fresh',
  loading: 'Loading',
  'partial-failure': 'Fallback',
  stale: 'Stale',
}

function getDeltaToneClass(direction?: AnalyticsDelta['direction']) {
  switch (direction) {
    case 'down':
      return 'text-red-700'
    case 'flat':
      return 'text-neutral-500'
    default:
      return 'text-emerald-700'
  }
}

function getDeltaIcon(direction?: AnalyticsDelta['direction']): LucideIcon {
  switch (direction) {
    case 'down':
      return ArrowDownRight
    case 'flat':
      return Minus
    default:
      return ArrowUpRight
  }
}

function formatDeltaLabel(delta?: AnalyticsDelta) {
  if (!delta) {
    return null
  }

  if (delta.percentage === null) {
    return delta.comparisonLabel
  }

  const absolutePercentage = Math.abs(delta.percentage).toFixed(1)
  return `${absolutePercentage}% ${delta.comparisonLabel}`
}

export function OverviewKpiGrid({ overview, isLoading, state }: OverviewKpiGridProps) {
  const cards = [
    {
      description: 'Today revenue',
      delta: overview?.revenueDelta,
      icon: DollarSign,
      label: 'Revenue',
      value: overview ? formatCurrency(overview.todayRevenue) : '0.00 DT',
    },
    {
      description: 'Orders placed today',
      delta: overview?.ordersDelta,
      icon: ShoppingBag,
      label: 'Orders',
      value: overview ? String(overview.todayOrdersCount) : '0',
    },
    {
      description: 'Average ticket size',
      delta: overview?.averageOrderValueDelta,
      icon: TrendingUp,
      label: 'Avg Order',
      value: overview ? formatCurrency(overview.todayAverageOrderValue) : '0.00 DT',
    },
    {
      description: overview ? `Served ${overview.servedOrdersCount}` : 'Served 0',
      delta: undefined,
      icon: Layers,
      label: 'Active Orders',
      value: overview ? String(overview.activeOrdersCount) : '0',
    },
  ] as const

  return (
    <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
      {cards.map((card) => {
        const Icon = card.icon
        const DeltaIcon = getDeltaIcon(card.delta?.direction)
        const deltaLabel = formatDeltaLabel(card.delta)
        const stateValue =
          state === 'forbidden' ? 'Restricted' : state === 'empty' ? 'No data yet' : card.value
        const stateDescription =
          state === 'forbidden'
            ? 'Active role access is missing for this restaurant overview.'
            : state === 'empty'
              ? "Waiting for today's first service events."
              : state === 'stale'
                ? 'Delayed snapshot from fallback storage.'
                : state === 'partial-failure'
                  ? 'One or more overview sections are delayed.'
                  : card.description

        return (
          <Card
            className='border-neutral-200 bg-surface shadow-sm motion-safe:transition-colors motion-safe:duration-150'
            key={card.label}
          >
            <CardContent className='p-5'>
              <div className='flex items-start justify-between gap-4'>
                <div className='space-y-1.5'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <p className='text-sm font-medium text-neutral-500'>{card.label}</p>
                    <Badge className={gridStateStyles[state]} variant='outline'>
                      {gridStateLabels[state]}
                    </Badge>
                  </div>
                  {isLoading ? (
                    <Skeleton className='h-9 w-28 bg-neutral-200' />
                  ) : (
                    <p className='text-3xl font-bold tracking-tight text-neutral-dark'>
                      {stateValue}
                    </p>
                  )}
                  {!isLoading && state !== 'forbidden' && state !== 'empty' && deltaLabel ? (
                    <div
                      className={`flex items-center gap-1 text-xs font-medium ${getDeltaToneClass(card.delta?.direction)}`}
                    >
                      <DeltaIcon className='h-3.5 w-3.5' aria-hidden='true' />
                      <span>{deltaLabel}</span>
                    </div>
                  ) : null}
                  {isLoading ? (
                    <Skeleton className='h-4 w-24 bg-neutral-200' />
                  ) : (
                    <p className='text-sm text-neutral-500'>{stateDescription}</p>
                  )}
                </div>
                <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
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
