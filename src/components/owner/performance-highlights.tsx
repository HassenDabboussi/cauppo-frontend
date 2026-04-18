import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { OwnerAnalyticsStatsPerformanceHighlights } from '@/contracts/rest/owner-analytics.contract'

type PerformanceHighlightsProps = {
  highlights: OwnerAnalyticsStatsPerformanceHighlights
}

export function PerformanceHighlights({ highlights }: PerformanceHighlightsProps) {
  const entries = [
    highlights.topPerformer
      ? {
          badge: 'Top performer',
          growth: highlights.topPerformer.growth,
          restaurantId: highlights.topPerformer.restaurantId,
          revenue: highlights.topPerformer.revenue,
          tone: 'bg-emerald-100 text-emerald-700',
          name: highlights.topPerformer.name,
        }
      : null,
    highlights.bottomPerformer
      ? {
          badge: 'Needs attention',
          growth: highlights.bottomPerformer.growth,
          restaurantId: highlights.bottomPerformer.restaurantId,
          revenue: highlights.bottomPerformer.revenue,
          tone: 'bg-red-100 text-red-700',
          name: highlights.bottomPerformer.name,
        }
      : null,
  ].filter((entry): entry is NonNullable<typeof entry> => entry !== null)

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          Performance Highlights
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-3'>
        {entries.map((highlight) => {
          const isPositiveGrowth = highlight.growth >= 0

          return (
            <div
              className='flex items-center gap-3 rounded-lg border border-neutral-200 bg-background px-3 py-3'
              key={highlight.restaurantId}
            >
              <Badge className='shrink-0 bg-primary/10 text-primary'>{highlight.badge}</Badge>
              <div className='min-w-0 flex-1'>
                <p className='max-w-30 truncate text-sm font-medium text-neutral-dark'>
                  {highlight.name}
                </p>
                <p className='text-xs text-neutral-500'>{formatCurrency(highlight.revenue)}</p>
              </div>
              <Badge className={highlight.tone}>
                {isPositiveGrowth ? '+' : ''}
                {highlight.growth.toFixed(1)}%
              </Badge>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
