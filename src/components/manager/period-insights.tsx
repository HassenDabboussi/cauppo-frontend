import { Clock } from 'lucide-react'
import type { ReactNode } from 'react'

import {
  formatCurrency,
  getFreshnessBadgeClass,
  getFreshnessBadgeLabel,
  getFreshnessSummary,
} from '@/components/manager/manager-dashboard-helpers'
import { TableSkeletonRow } from '@/components/manager/table-skeleton-row'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type {
  AnalyticsFreshness,
  ManagerAnalyticsTopItem,
} from '@/contracts/rest/manager-analytics.contract'

type DashboardPeriod = 'today' | 'week' | 'month'

type PeriodInsightsProps = {
  period: DashboardPeriod
  onPeriodChange: (period: DashboardPeriod) => void
  freshness?: AnalyticsFreshness
  topItems?: ReadonlyArray<ManagerAnalyticsTopItem>
  isLoading: boolean
  isError: boolean
  errorMessage?: string | null
  onRetry: () => void
  children?: ReactNode
}

const periodLabels: Record<DashboardPeriod, string> = {
  month: 'This Month',
  today: 'Today',
  week: 'This Week',
}

function PercentageMiniBar({ percentage }: { percentage: number }) {
  const normalizedValue = Math.max(0, Math.min(percentage, 100))

  return (
    <div className='flex items-center justify-end gap-1.5'>
      <svg aria-hidden='true' className='shrink-0' height='6' viewBox='0 0 64 6' width='64'>
        <rect
          className='text-neutral-200'
          fill='currentColor'
          height='6'
          rx='3'
          width='64'
          x='0'
          y='0'
        />
        <rect fill='#6b7b3c' height='6' rx='3' width={normalizedValue * 0.64} x='0' y='0' />
      </svg>
      <span className='w-10 text-right text-xs text-neutral-500'>
        {normalizedValue.toFixed(1)}%
      </span>
    </div>
  )
}

export function PeriodInsights({
  period,
  onPeriodChange,
  freshness,
  topItems,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  children,
}: PeriodInsightsProps) {
  return (
    <section className='space-y-4' id='analytics'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <h2 className='text-xl font-semibold text-neutral-dark'>Analytics</h2>
          {freshness?.status === 'stale' ? (
            <p className='mt-1 flex items-center gap-1 text-xs text-accent'>
              <Clock className='h-3 w-3' />
              {getFreshnessSummary(freshness)}
            </p>
          ) : freshness?.status === 'unavailable' ? (
            <p className='mt-1 flex items-center gap-1 text-xs text-neutral-500'>
              <Clock className='h-3 w-3' />
              {getFreshnessSummary(freshness)}
            </p>
          ) : freshness ? (
            <p className='mt-1 text-xs text-neutral-500'>{getFreshnessSummary(freshness)}</p>
          ) : null}
        </div>

        <Tabs onValueChange={(value) => onPeriodChange(value as DashboardPeriod)} value={period}>
          <TabsList
            aria-label='Analytics period'
            className='grid h-10 grid-cols-3 rounded-full bg-neutral-100 p-1'
          >
            {(['today', 'week', 'month'] as const).map((item) => (
              <TabsTrigger
                aria-pressed={period === item}
                className={
                  period === item
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'text-neutral-500'
                }
                disabled={isError}
                key={item}
                value={item}
              >
                {periodLabels[item]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {isError ? (
        <Alert variant='destructive'>
          <AlertTitle>Analytics unavailable</AlertTitle>
          <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <span>{errorMessage ?? 'Unable to load analytics right now.'}</span>
            <Button
              className='border-red-200 bg-white text-red-700 hover:bg-red-50'
              onClick={onRetry}
              type='button'
              variant='outline'
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {children}

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='pb-3'>
          <div className='flex items-center justify-between gap-3'>
            <CardTitle className='text-sm font-semibold uppercase tracking-wide text-neutral-500'>
              Top Items - {periodLabels[period]}
            </CardTitle>
            {freshness ? (
              <Badge className={getFreshnessBadgeClass(freshness.status)}>
                {getFreshnessBadgeLabel(freshness.status)}
              </Badge>
            ) : null}
          </div>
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
                    Item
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
                {Array.from(
                  { length: 8 },
                  (_, index) => `period-insight-skeleton-${index + 1}`,
                ).map((key) => (
                  <TableSkeletonRow cols={5} key={key} />
                ))}
              </TableBody>
            </Table>
          ) : !topItems || topItems.length === 0 || freshness?.status === 'unavailable' ? (
            <div className='p-4'>
              <Alert>
                <AlertDescription>No item analytics for this period.</AlertDescription>
              </Alert>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='w-10 text-xs uppercase tracking-wide text-neutral-500'>
                    #
                  </TableHead>
                  <TableHead className='text-xs uppercase tracking-wide text-neutral-500'>
                    Item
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
                {topItems.map((item, index) => (
                  <TableRow className='hover:bg-neutral-50' key={item.menuItemId}>
                    <TableCell className='text-center text-sm font-bold text-neutral-500/50'>
                      {index + 1}
                    </TableCell>
                    <TableCell className='text-sm font-medium text-neutral-dark'>
                      {item.name}
                    </TableCell>
                    <TableCell className='text-right font-mono text-sm text-neutral-dark'>
                      {item.orderedCount}
                    </TableCell>
                    <TableCell className='text-right text-sm font-medium text-primary'>
                      {formatCurrency(item.revenue)}
                    </TableCell>
                    <TableCell className='text-right'>
                      <PercentageMiniBar percentage={item.percentageOfOrders} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
