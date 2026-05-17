import { Activity, Clock3, DatabaseZap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import {
  formatFreshnessAsOf,
  formatFreshnessSource,
  getFreshnessBadgeClass,
  getFreshnessBadgeLabel,
} from '@/components/manager/manager-dashboard-helpers'
import { Badge } from '@/components/ui/badge'
import type {
  AnalyticsFreshness,
  AnalyticsFreshnessStatus,
} from '@/contracts/rest/manager-analytics.contract'
import { cn } from '@/lib/utils'

type OverviewFreshnessBadgeProps = {
  freshness?: AnalyticsFreshness
  className?: string
}

const iconByStatus: Record<AnalyticsFreshnessStatus, LucideIcon> = {
  fresh: Activity,
  stale: Clock3,
  unavailable: DatabaseZap,
}

const panelClassByStatus: Record<AnalyticsFreshnessStatus, string> = {
  fresh: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  stale: 'border-amber-200 bg-amber-50 text-amber-900',
  unavailable: 'border-neutral-200 bg-background text-neutral-600',
}

const detailByStatus: Record<AnalyticsFreshnessStatus, string> = {
  fresh: 'Fresh counters are available for this snapshot.',
  stale:
    'Live counters are delayed. Treat these figures as a fallback snapshot until the stream catches up.',
  unavailable: 'No analytics snapshot is available for this window yet.',
}

export function OverviewFreshnessBadge({ freshness, className }: OverviewFreshnessBadgeProps) {
  if (!freshness) {
    return null
  }

  const Icon = iconByStatus[freshness.status]

  return (
    <div
      className={cn(
        'flex min-w-[16rem] items-start gap-3 rounded-2xl border px-4 py-3 shadow-sm',
        panelClassByStatus[freshness.status],
        className,
      )}
    >
      <div className='mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/70'>
        <Icon className='h-4 w-4' aria-hidden='true' />
      </div>
      <div className='space-y-1'>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge className={getFreshnessBadgeClass(freshness.status)}>
            {getFreshnessBadgeLabel(freshness.status)}
          </Badge>
          <span className='text-xs font-medium uppercase tracking-[0.16em] text-current/80'>
            {formatFreshnessSource(freshness.source)}
          </span>
        </div>
        <p className='text-sm leading-relaxed text-current'>{detailByStatus[freshness.status]}</p>
        <p className='text-xs text-current/80'>As of {formatFreshnessAsOf(freshness.asOf)}</p>
      </div>
    </div>
  )
}
