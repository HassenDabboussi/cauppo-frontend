import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { OwnerAnalyticsPerformanceHighlight } from '@/contracts/rest/owner-analytics.contract'

type PerformanceHighlightsProps = {
  highlights: ReadonlyArray<OwnerAnalyticsPerformanceHighlight>
}

export function PerformanceHighlights({ highlights }: PerformanceHighlightsProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          Performance Highlights
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-3'>
        {highlights.map((highlight, index) => {
          const hasGrowth = typeof highlight.growthRate === 'number'
          const isPositiveGrowth = (highlight.growthRate ?? 0) >= 0

          return (
            <div
              className='flex items-center gap-3 rounded-lg border border-neutral-200 bg-background px-3 py-3'
              key={highlight.restaurantId}
            >
              <Badge className='shrink-0 bg-primary/10 text-primary'>#{index + 1}</Badge>
              <div className='min-w-0 flex-1'>
                <p className='max-w-30 truncate text-sm font-medium text-neutral-dark'>
                  {highlight.name}
                </p>
                <p className='text-xs text-neutral-500'>{formatCurrency(highlight.totalRevenue)}</p>
              </div>
              {hasGrowth ? (
                <Badge
                  className={
                    isPositiveGrowth ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }
                >
                  {isPositiveGrowth ? '+' : ''}
                  {highlight.growthRate?.toFixed(1)}%
                </Badge>
              ) : null}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
