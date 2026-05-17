import {
  formatCompactOrderId,
  formatCurrency,
  formatRelativeTime,
  getOrderStatusBadgeClass,
} from '@/components/manager/manager-dashboard-helpers'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ManagerAnalyticsRecentOrder } from '@/contracts/rest/manager-analytics.contract'

import { OverviewEmptyState } from './overview-empty-state'
import { OverviewErrorState } from './overview-error-state'
import { TableSkeletonRow } from '../table-skeleton-row'

type RecentOrdersPanelState = 'forbidden' | 'loading' | 'no-orders' | 'partial-failure' | 'ready'

type RecentOrdersPanelProps = {
  orders?: ReadonlyArray<ManagerAnalyticsRecentOrder>
  isLoading: boolean
  state: RecentOrdersPanelState
  onRetry?: () => void
}

export function RecentOrdersPanel({ orders, isLoading, state, onRetry }: RecentOrdersPanelProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-2 pb-3'>
        <div className='flex items-center justify-between gap-3'>
          <CardTitle className='text-base font-semibold text-neutral-dark'>Recent Orders</CardTitle>
          <Badge className='border-primary/15 bg-primary/10 text-primary' variant='outline'>
            Service pulse
          </Badge>
        </div>
        <CardDescription className='text-sm text-neutral-500'>
          Track the latest order flow without leaving the manager landing view.
        </CardDescription>
      </CardHeader>
      <CardContent className='p-0'>
        {isLoading || state === 'loading' ? (
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Order ID
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Table
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Items
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Total
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Status
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Time
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }, (_, index) => `recent-order-shell-${index + 1}`).map(
                (key) => (
                  <TableSkeletonRow cols={6} key={key} />
                ),
              )}
            </TableBody>
          </Table>
        ) : state === 'forbidden' ? (
          <div className='p-4'>
            <OverviewErrorState
              compact
              description='The current session cannot read recent orders for this restaurant context.'
              title='Recent orders are restricted'
              tone='forbidden'
            />
          </div>
        ) : state === 'partial-failure' ? (
          <div className='p-4'>
            <OverviewErrorState
              action={onRetry ? { label: 'Retry', onClick: onRetry } : undefined}
              compact
              description='This section could not load cleanly. KPI tiles may still reflect the latest available snapshot.'
              title='Recent orders are delayed'
              tone='partial-failure'
            />
          </div>
        ) : state === 'no-orders' ? (
          <div className='p-4'>
            <OverviewEmptyState className='min-h-44' variant='orders' />
          </div>
        ) : (
          <ScrollArea className='max-h-96'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Order ID
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Table
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Items
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Total
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Status
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Time
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(orders ?? []).map((order) => (
                  <TableRow className='hover:bg-neutral-50' key={order.id}>
                    <TableCell className='max-w-20 truncate font-mono text-sm text-neutral-500'>
                      {formatCompactOrderId(order.id)}
                    </TableCell>
                    <TableCell className='text-sm font-medium text-neutral-dark'>
                      Table {order.tableNumber}
                    </TableCell>
                    <TableCell className='text-sm text-neutral-500'>
                      {order.itemCount} items
                    </TableCell>
                    <TableCell className='text-sm font-medium text-neutral-dark'>
                      {formatCurrency(order.totalPrice)}
                    </TableCell>
                    <TableCell>
                      <Badge className={getOrderStatusBadgeClass(order.status)}>
                        {order.status}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-xs text-neutral-500'>
                      {formatRelativeTime(order.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}
