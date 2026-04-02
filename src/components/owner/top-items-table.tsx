import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { TableSkeletonRow } from '@/components/manager/table-skeleton-row'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ManagerAnalyticsTopItem } from '@/contracts/rest/manager-analytics.contract'

type TopItemsTableProps = {
  items?: ReadonlyArray<ManagerAnalyticsTopItem>
  isLoading: boolean
}

function PercentageBar({ percentage }: { percentage: number }) {
  const normalizedPercentage = Math.max(0, Math.min(percentage, 100))

  return (
    <div className='flex items-center justify-end gap-2'>
      <div className='h-2 w-20 overflow-hidden rounded-full bg-neutral-200'>
        <div
          className='h-full rounded-full bg-primary'
          style={{ width: `${normalizedPercentage}%` }}
        />
      </div>
      <span className='w-10 text-right text-xs text-neutral-500'>
        {normalizedPercentage.toFixed(1)}%
      </span>
    </div>
  )
}

export function TopItemsTable({ items, isLoading }: TopItemsTableProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          Top Items
        </CardTitle>
      </CardHeader>
      <CardContent className='p-0'>
        {isLoading ? (
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='w-10 text-xs uppercase tracking-wide text-neutral-500'>
                  #
                </TableHead>
                <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                  Name
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Orders
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  Revenue
                </TableHead>
                <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                  %
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }, (_, index) => `owner-top-items-skeleton-${index + 1}`).map(
                (key) => (
                  <TableSkeletonRow cols={5} key={key} />
                ),
              )}
            </TableBody>
          </Table>
        ) : !items || items.length === 0 ? (
          <div className='p-4'>
            <Alert>
              <AlertDescription>
                No item analytics are available for this restaurant and period yet.
              </AlertDescription>
            </Alert>
          </div>
        ) : (
          <div className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='w-10 text-xs uppercase tracking-wide text-neutral-500'>
                    #
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Name
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    Orders
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    Revenue
                  </TableHead>
                  <TableHead className='text-right text-xs uppercase tracking-wide text-neutral-500'>
                    %
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, index) => (
                  <TableRow className='hover:bg-background' key={item.menuItemId}>
                    <TableCell className='text-center text-sm font-semibold text-neutral-500'>
                      {index + 1}
                    </TableCell>
                    <TableCell className='max-w-30 truncate text-sm font-medium text-neutral-dark'>
                      {item.name}
                    </TableCell>
                    <TableCell className='text-right font-mono text-sm text-neutral-dark'>
                      {item.orderedCount}
                    </TableCell>
                    <TableCell className='text-right text-sm font-medium text-primary'>
                      {formatCurrency(item.revenue)}
                    </TableCell>
                    <TableCell className='text-right'>
                      <PercentageBar percentage={item.percentageOfOrders} />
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
