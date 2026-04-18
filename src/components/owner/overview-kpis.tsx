import { Building2, DollarSign, Layers, ShoppingBag } from 'lucide-react'

import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { OwnerAnalyticsOverviewResponse } from '@/contracts/rest/owner-analytics.contract'
import { cn } from '@/lib/utils'

type OverviewKpisProps = {
  overview?: OwnerAnalyticsOverviewResponse
  isLoading: boolean
}

export function OverviewKpis({ overview, isLoading }: OverviewKpisProps) {
  const cards = [
    {
      icon: Building2,
      label: 'Total Restaurants',
      value: overview ? String(overview.totalRestaurants) : '—',
    },
    {
      icon: Layers,
      label: 'Active Restaurants',
      value: overview ? String(overview.activeRestaurants) : '—',
    },
    {
      icon: DollarSign,
      label: 'Today Revenue',
      value: overview ? formatCurrency(overview.aggregated.todayRevenue) : '—',
    },
    {
      icon: ShoppingBag,
      label: 'Today Orders',
      value: overview ? String(overview.aggregated.todayOrdersCount) : '—',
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
                    <p
                      className={cn(
                        'text-3xl font-bold',
                        card.value === '—' ? 'text-neutral-400' : 'text-neutral-dark',
                      )}
                    >
                      {card.value}
                    </p>
                  )}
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
