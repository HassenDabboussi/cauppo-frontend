import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ManagerAnalyticsPopularItem } from '@/contracts/rest/manager-analytics.contract'

import { OverviewEmptyState } from './overview-empty-state'
import { OverviewErrorState } from './overview-error-state'

type PopularItemsPanelState = 'empty' | 'forbidden' | 'loading' | 'partial-failure' | 'ready'

type PopularItemsPanelProps = {
  items?: ReadonlyArray<ManagerAnalyticsPopularItem>
  isLoading: boolean
  state: PopularItemsPanelState
  onRetry?: () => void
}

export function PopularItemsPanel({ items, isLoading, state, onRetry }: PopularItemsPanelProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-2 pb-3'>
        <div className='flex items-center justify-between gap-3'>
          <CardTitle className='text-base font-semibold text-neutral-dark'>Popular Items</CardTitle>
          <Badge className='border-accent/30 bg-accent/10 text-accent-foreground' variant='outline'>
            Today
          </Badge>
        </div>
        <CardDescription className='text-sm text-neutral-500'>
          The top sellers driving volume and revenue during the current service day.
        </CardDescription>
      </CardHeader>
      <CardContent className='p-0'>
        {isLoading || state === 'loading' ? (
          <div className='space-y-3 px-4 pb-4'>
            {Array.from({ length: 5 }, (_, index) => `popular-items-shell-${index + 1}`).map(
              (key) => (
                <div
                  className='flex items-center gap-3 rounded-xl border border-neutral-100 px-3 py-3'
                  key={key}
                >
                  <Skeleton className='h-5 w-5 rounded-full bg-neutral-200' />
                  <div className='flex-1 space-y-2'>
                    <Skeleton className='h-4 w-3/4 bg-neutral-200' />
                    <Skeleton className='h-3 w-1/2 bg-neutral-200' />
                  </div>
                  <Skeleton className='h-4 w-12 bg-neutral-200' />
                </div>
              ),
            )}
          </div>
        ) : state === 'forbidden' ? (
          <div className='p-4'>
            <OverviewErrorState
              compact
              description='The current session cannot read popular-item analytics for this restaurant context.'
              title='Popular items are restricted'
              tone='forbidden'
            />
          </div>
        ) : state === 'partial-failure' ? (
          <div className='p-4'>
            <OverviewErrorState
              action={onRetry ? { label: 'Retry', onClick: onRetry } : undefined}
              compact
              description='Top sellers are temporarily unavailable. The rest of the overview can keep rendering.'
              title='Popular items are delayed'
              tone='partial-failure'
            />
          </div>
        ) : state === 'empty' ? (
          <div className='p-4'>
            <OverviewEmptyState className='min-h-44' variant='items' />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='w-12 text-xs uppercase tracking-wide text-neutral-500'>
                  Rank
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Item
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Revenue
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Orders
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(items ?? []).map((item, index, collection) => (
                <TableRow className='hover:bg-neutral-50' key={item.menuItemId}>
                  <TableCell className='text-sm font-semibold text-neutral-500'>
                    {index + 1}
                  </TableCell>
                  <TableCell>
                    <div className='space-y-1'>
                      <p className='text-sm font-medium text-neutral-dark'>{item.name}</p>
                      <div className='h-1.5 w-full overflow-hidden rounded-full bg-neutral-100'>
                        <div
                          className='h-full rounded-full bg-linear-to-r from-primary to-accent'
                          style={{
                            width: `${Math.max(12, Math.min(100, ((collection.length - index) / collection.length) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className='text-sm text-neutral-500'>
                    {formatCurrency(item.revenue)}
                  </TableCell>
                  <TableCell className='text-right text-sm font-semibold text-primary'>
                    {item.orderedCount}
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
