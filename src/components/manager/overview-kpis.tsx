import { DollarSign, Layers, ShoppingBag, TrendingUp } from 'lucide-react'

import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { ManagerAnalyticsOverviewSuccessResponse } from '@/contracts/rest/manager-analytics.contract'

type OverviewKpisProps = {
  overview?: ManagerAnalyticsOverviewSuccessResponse
  isLoading: boolean
}

export function OverviewKpis({ overview, isLoading }: OverviewKpisProps) {
  const cards = [
    {
      description: undefined,
      icon: DollarSign,
      label: 'Today Revenue',
      value: overview ? formatCurrency(overview.todayRevenue) : '0.00 DT',
    },
    {
      description: undefined,
      icon: ShoppingBag,
      label: 'Today Orders',
      value: overview ? String(overview.todayOrdersCount) : '0',
    },
    {
      description: undefined,
      icon: TrendingUp,
      label: 'Average Order Value',
      value: overview ? formatCurrency(overview.todayAverageOrderValue) : '0.00 DT',
    },
    {
      description: overview ? `Served ${overview.servedOrdersCount}` : 'Served 0',
      icon: Layers,
      label: 'Active Orders',
      value: overview ? String(overview.activeOrdersCount) : '0',
    },
  ] as const

  return (
    <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
      {cards.map((card) => {
        const Icon = card.icon

        return (
          <Card
            className='border-neutral-200 bg-surface shadow-sm motion-safe:transition-opacity motion-safe:duration-200'
            key={card.label}
          >
            <CardContent className='p-5'>
              <div className='flex items-start justify-between gap-4'>
                <div className='space-y-1'>
                  <p className='text-sm text-neutral-500'>{card.label}</p>
                  {isLoading ? (
                    <Skeleton className='mt-1 h-9 w-28 bg-neutral-200' />
                  ) : (
                    <p className='text-3xl font-bold text-neutral-dark'>{card.value}</p>
                  )}
                  {card.description ? (
                    isLoading ? (
                      <Skeleton className='h-4 w-20 bg-neutral-200' />
                    ) : (
                      <p className='text-sm font-medium text-neutral-500'>{card.description}</p>
                    )
                  ) : null}
                </div>
                <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                  <Icon className='h-5 w-5' />
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
