import { BarChart3, ReceiptText, UtensilsCrossed } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

type OverviewEmptyStateVariant = 'items' | 'orders' | 'overview'

type OverviewEmptyStateProps = {
  variant: OverviewEmptyStateVariant
  className?: string
}

const emptyStateConfig: Record<
  OverviewEmptyStateVariant,
  {
    description: string
    icon: LucideIcon
    title: string
  }
> = {
  overview: {
    description:
      'The dashboard is ready, but no orders or sales activity has been recorded for this restaurant yet today.',
    icon: BarChart3,
    title: 'No service activity yet',
  },
  orders: {
    description:
      'Recent orders appear here as soon as the first ticket is created for the current restaurant context.',
    icon: ReceiptText,
    title: 'No orders yet',
  },
  items: {
    description:
      "Popular items need live order volume. This panel fills in after today's first completed orders arrive.",
    icon: UtensilsCrossed,
    title: 'Popular items are waiting for demand',
  },
}

export function OverviewEmptyState({ variant, className }: OverviewEmptyStateProps) {
  const config = emptyStateConfig[variant]
  const Icon = config.icon

  return (
    <div
      className={cn(
        'flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-background px-6 py-8 text-center',
        className,
      )}
    >
      <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
        <Icon className='h-6 w-6' aria-hidden='true' />
      </div>
      <h3 className='mt-4 text-lg font-semibold tracking-tight text-neutral-dark'>
        {config.title}
      </h3>
      <p className='mt-2 max-w-sm text-sm leading-relaxed text-neutral-500'>{config.description}</p>
    </div>
  )
}
