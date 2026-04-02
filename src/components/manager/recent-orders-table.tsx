import {
  formatCompactOrderId,
  formatCurrency,
  formatRelativeTime,
  getOrderStatusBadgeClass,
} from '@/components/manager/manager-dashboard-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

import { TableSkeletonRow } from './table-skeleton-row'

type RecentOrdersTableProps = {
  orders?: ReadonlyArray<ManagerAnalyticsRecentOrder>
  isLoading: boolean
}

export function RecentOrdersTable({ orders, isLoading }: RecentOrdersTableProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          Recent Orders
        </CardTitle>
      </CardHeader>
      <CardContent className='p-0'>
        {isLoading ? (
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
              {Array.from({ length: 5 }, (_, index) => `recent-order-skeleton-${index + 1}`).map(
                (key) => (
                  <TableSkeletonRow cols={6} key={key} />
                ),
              )}
            </TableBody>
          </Table>
        ) : !orders || orders.length === 0 ? (
          <div className='p-4'>
            <Alert>
              <AlertDescription>No orders recorded yet.</AlertDescription>
            </Alert>
          </div>
        ) : (
          <ScrollArea className='max-h-[22rem]'>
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
                {orders.map((order) => (
                  <TableRow className='hover:bg-neutral-50' key={order.id}>
                    <TableCell className='max-w-20 truncate font-mono text-sm text-neutral-500'>
                      {formatCompactOrderId(order.id)}
                    </TableCell>
                    <TableCell className='text-sm text-neutral-dark'>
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
