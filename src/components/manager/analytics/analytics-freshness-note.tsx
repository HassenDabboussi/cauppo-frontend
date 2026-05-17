import { Clock3 } from 'lucide-react'

import {
  getFreshnessBadgeClass,
  getFreshnessBadgeLabel,
  getFreshnessSummary,
} from '@/components/manager/manager-dashboard-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { AnalyticsFreshness } from '@/contracts/rest/manager-analytics.contract'

type AnalyticsFreshnessNoteProps = {
  compact?: boolean
  freshness?: AnalyticsFreshness
}

export function AnalyticsFreshnessNote({
  compact = false,
  freshness,
}: AnalyticsFreshnessNoteProps) {
  if (!freshness) {
    return null
  }

  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${getFreshnessBadgeClass(
          freshness.status,
        )}`}
      >
        <Clock3 className='h-3.5 w-3.5' />
        <span>
          {getFreshnessBadgeLabel(freshness.status)} · {getFreshnessSummary(freshness)}
        </span>
      </div>
    )
  }

  const title =
    freshness.status === 'fresh'
      ? 'Fresh analytics snapshot'
      : freshness.status === 'stale'
        ? 'Fallback analytics snapshot'
        : 'Analytics unavailable for this range'

  return (
    <Alert className='border-neutral-200 bg-surface text-neutral-dark [&>svg]:text-primary'>
      <Clock3 className='h-4 w-4' />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{getFreshnessSummary(freshness)}</AlertDescription>
    </Alert>
  )
}
