import { Building2, Minus, TrendingDown, TrendingUp } from 'lucide-react'

import { TableSkeletonRow } from '@/components/manager/table-skeleton-row'
import {
  type OwnerAnalyticsFeedbackRestaurantRanking,
  type OwnerAnalyticsRestaurantTrend,
} from '@/contracts/rest/owner-analytics.contract'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type FeedbackRankingsTableProps = {
  caption: string
  emptyMessage: string
  isLoading: boolean
  rows?: ReadonlyArray<OwnerAnalyticsFeedbackRestaurantRanking>
  title: string
  unavailableMessage?: string
}

function getTrendBadgeClass(trend: OwnerAnalyticsRestaurantTrend) {
  switch (trend) {
    case 'UP':
      return 'bg-emerald-100 text-emerald-700'
    case 'DOWN':
      return 'bg-red-100 text-red-700'
    default:
      return 'bg-neutral-100 text-neutral-500'
  }
}

function getTrendLabel(trend: OwnerAnalyticsRestaurantTrend) {
  switch (trend) {
    case 'UP':
      return 'Improving'
    case 'DOWN':
      return 'Down'
    default:
      return 'Stable'
  }
}

function TrendIcon({ trend }: { trend: OwnerAnalyticsRestaurantTrend }) {
  switch (trend) {
    case 'UP':
      return <TrendingUp className='h-3.5 w-3.5' aria-hidden='true' />
    case 'DOWN':
      return <TrendingDown className='h-3.5 w-3.5' aria-hidden='true' />
    default:
      return <Minus className='h-3.5 w-3.5' aria-hidden='true' />
  }
}

export function FeedbackRankingsTable({
  caption,
  emptyMessage,
  isLoading,
  rows,
  title,
  unavailableMessage,
}: FeedbackRankingsTableProps) {
  const orderedRows = rows ? [...rows].sort((left, right) => right.rating - left.rating) : []

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          {title}
        </CardTitle>
      </CardHeader>

      <CardContent className='p-0'>
        {isLoading ? (
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Restaurant
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Avg Rating
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Trend
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from(
                { length: 4 },
                (_, index) => `feedback-ranking-skeleton-${index + 1}`,
              ).map((key) => (
                <TableSkeletonRow cols={3} key={key} />
              ))}
            </TableBody>
          </Table>
        ) : orderedRows.length === 0 ? (
          <div className='p-4'>
            <Alert
              className={
                unavailableMessage
                  ? 'border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'
                  : undefined
              }
            >
              <AlertDescription>{unavailableMessage ?? emptyMessage}</AlertDescription>
            </Alert>
          </div>
        ) : (
          <Table>
            <TableCaption className='sr-only'>{caption}</TableCaption>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Restaurant
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Avg Rating
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Trend
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orderedRows.map((row, index) => (
                <TableRow key={row.restaurantId}>
                  <TableCell>
                    <div className='flex items-center gap-3'>
                      <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary'>
                        {index + 1}
                      </div>
                      <div className='flex min-w-0 items-center gap-2'>
                        <div className='flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary'>
                          <Building2 className='h-4 w-4' aria-hidden='true' />
                        </div>
                        <span className='max-w-36 truncate text-sm font-medium text-neutral-dark'>
                          {row.name}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className='text-right text-sm font-semibold text-primary'>
                    {row.rating.toFixed(1)} / 5.0
                  </TableCell>
                  <TableCell className='text-right'>
                    <Badge className={getTrendBadgeClass(row.trend)}>
                      <TrendIcon trend={row.trend} />
                      {getTrendLabel(row.trend)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}