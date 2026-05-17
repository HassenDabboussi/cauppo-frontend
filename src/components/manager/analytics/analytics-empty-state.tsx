import type { LucideIcon } from 'lucide-react'
import { BarChart3, Clock3, PieChart, Table2 } from 'lucide-react'

export type AnalyticsView = 'category' | 'order-status' | 'peak-hour' | 'revenue' | 'top-item'

const viewCopy: Record<
  AnalyticsView,
  {
    description: string
    icon: LucideIcon
    title: string
  }
> = {
  category: {
    description:
      'Category contribution appears here once the selected period includes revenue attributed to menu categories.',
    icon: PieChart,
    title: 'No category revenue yet',
  },
  'order-status': {
    description:
      'This breakdown stays explicit when no finalized order-state totals exist for the selected period.',
    icon: BarChart3,
    title: 'No order-status data yet',
  },
  'peak-hour': {
    description:
      'Peak service windows need hourly order history. The route keeps that absence visible instead of inferring a busiest hour.',
    icon: Clock3,
    title: 'No peak-hour history yet',
  },
  revenue: {
    description:
      'Revenue history will render here once the selected period contains daily rollup records for the current restaurant.',
    icon: BarChart3,
    title: 'No revenue history for this period',
  },
  'top-item': {
    description:
      'Best-selling items appear here when the selected period includes completed menu-item sales.',
    icon: Table2,
    title: 'No top-item history yet',
  },
}

type AnalyticsEmptyStateProps = {
  description?: string
  title?: string
  view: AnalyticsView
}

export function AnalyticsEmptyState({ description, title, view }: AnalyticsEmptyStateProps) {
  const copy = viewCopy[view]
  const Icon = copy.icon

  return (
    <div className='flex h-full min-h-56 flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-200 bg-background px-6 py-8 text-center'>
      <div className='flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
        <Icon className='h-5 w-5' />
      </div>
      <h3 className='mt-4 text-base font-semibold text-neutral-dark'>{title ?? copy.title}</h3>
      <p className='mt-2 max-w-md text-sm leading-relaxed text-neutral-500'>
        {description ?? copy.description}
      </p>
    </div>
  )
}
