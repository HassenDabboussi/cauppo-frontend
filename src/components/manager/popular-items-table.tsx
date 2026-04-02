import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import type { ManagerAnalyticsPopularItem } from '@/contracts/rest/manager-analytics.contract'

type PopularItemsTableProps = {
  items?: ReadonlyArray<ManagerAnalyticsPopularItem>
  isLoading: boolean
}

export function PopularItemsTable({ items, isLoading }: PopularItemsTableProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
          Top Sellers
        </CardTitle>
      </CardHeader>
      <CardContent className='p-0'>
        {isLoading ? (
          <div className='divide-y divide-neutral-100'>
            {Array.from({ length: 5 }, (_, index) => `popular-item-skeleton-${index + 1}`).map(
              (key) => (
                <div className='flex items-center gap-3 px-4 py-3' key={key}>
                  <Skeleton className='h-4 w-6 bg-neutral-200' />
                  <Skeleton className='h-4 flex-1 bg-neutral-200' />
                  <Skeleton className='h-4 w-16 bg-neutral-200' />
                </div>
              ),
            )}
          </div>
        ) : !items || items.length === 0 ? (
          <div className='p-4'>
            <Alert>
              <AlertDescription>No popular items yet.</AlertDescription>
            </Alert>
          </div>
        ) : (
          <ScrollArea className='max-h-[22rem]'>
            <div className='divide-y divide-neutral-100'>
              {items.map((item, index) => (
                <div
                  className='flex items-center gap-3 px-4 py-3 transition-colors duration-100 hover:bg-neutral-50'
                  key={item.menuItemId}
                >
                  <span
                    aria-hidden='true'
                    className='w-5 shrink-0 text-center text-sm font-bold text-neutral-500/50'
                  >
                    {index + 1}
                  </span>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-sm font-medium text-neutral-dark'>{item.name}</p>
                    <p className='text-xs text-neutral-500'>{formatCurrency(item.revenue)}</p>
                  </div>
                  <span className='shrink-0 text-sm font-semibold text-primary'>
                    {item.orderedCount} orders
                  </span>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}
