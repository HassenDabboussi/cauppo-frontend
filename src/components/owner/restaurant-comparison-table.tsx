import { Building2 } from 'lucide-react'

import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { TableSkeletonRow } from '@/components/manager/table-skeleton-row'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import type {
  OwnerAnalyticsOverviewRestaurantComparisonRow,
  OwnerAnalyticsStatsRestaurantComparisonRow,
} from '@/contracts/rest/owner-analytics.contract'
import { cn } from '@/lib/utils'

export type RestaurantComparisonRow =
  | OwnerAnalyticsOverviewRestaurantComparisonRow
  | OwnerAnalyticsStatsRestaurantComparisonRow

type RestaurantComparisonVariant = 'analytics' | 'overview'

type RestaurantComparisonTableProps = {
  caption: string
  emptyMessage: string
  isLoading: boolean
  rows?: ReadonlyArray<RestaurantComparisonRow>
  title: string
  onSelectRestaurant?: (restaurantId: string) => void
  variant?: RestaurantComparisonVariant
}

function getRevenue(row: RestaurantComparisonRow) {
  return 'todayRevenue' in row ? row.todayRevenue : row.totalRevenue
}

function getOrders(row: RestaurantComparisonRow) {
  return 'todayOrdersCount' in row ? row.todayOrdersCount : row.totalOrders
}

function getTrailingMetricLabel(variant: RestaurantComparisonVariant) {
  return variant === 'overview' ? 'Avg Rating' : 'Avg Order'
}

function getTrailingMetricValue(
  row: RestaurantComparisonRow,
  variant: RestaurantComparisonVariant,
) {
  if (variant === 'overview') {
    return 'averageRating' in row && typeof row.averageRating === 'number'
      ? `${row.averageRating.toFixed(1)} / 5.0`
      : '—'
  }

  return 'averageOrderValue' in row ? formatCurrency(row.averageOrderValue) : '—'
}

export function RestaurantComparisonTable({
  caption,
  emptyMessage,
  isLoading,
  rows,
  title,
  onSelectRestaurant,
  variant = 'analytics',
}: RestaurantComparisonTableProps) {
  const orderedRows = rows
    ? [...rows].sort((left, right) => getRevenue(right) - getRevenue(left))
    : []
  const isInteractive = typeof onSelectRestaurant === 'function'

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
                  Revenue
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Orders
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  {getTrailingMetricLabel(variant)}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from(
                { length: 4 },
                (_, index) => `restaurant-comparison-skeleton-${index + 1}`,
              ).map((key) => (
                <TableSkeletonRow cols={4} key={key} />
              ))}
            </TableBody>
          </Table>
        ) : orderedRows.length === 0 ? (
          <div className='p-4'>
            <Alert>
              <AlertDescription>{emptyMessage}</AlertDescription>
            </Alert>
          </div>
        ) : (
          <div className='overflow-x-auto'>
            <Table>
              <TableCaption className='sr-only'>{caption}</TableCaption>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Restaurant
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    Revenue
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    Orders
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    {getTrailingMetricLabel(variant)}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orderedRows.map((row, index) => (
                  <TableRow
                    className={cn(
                      isInteractive &&
                        'cursor-pointer hover:bg-background focus-within:bg-background',
                    )}
                    key={row.restaurantId}
                    onClick={isInteractive ? () => onSelectRestaurant(row.restaurantId) : undefined}
                    onKeyDown={
                      isInteractive
                        ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              onSelectRestaurant(row.restaurantId)
                            }
                          }
                        : undefined
                    }
                    role={isInteractive ? 'button' : undefined}
                    tabIndex={isInteractive ? 0 : undefined}
                  >
                    <TableCell>
                      <div className='flex items-center gap-3'>
                        <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary'>
                          {index + 1}
                        </div>
                        <div className='flex min-w-0 items-center gap-2'>
                          <div className='flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary'>
                            <Building2 className='h-4 w-4' />
                          </div>
                          <span className='max-w-30 truncate text-sm font-medium text-neutral-dark'>
                            {row.name}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className='text-right text-sm font-medium text-primary'>
                      {formatCurrency(getRevenue(row))}
                    </TableCell>
                    <TableCell className='text-right font-mono text-sm text-neutral-dark'>
                      {getOrders(row)}
                    </TableCell>
                    <TableCell className='text-right text-sm text-neutral-dark'>
                      {getTrailingMetricValue(row, variant)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
