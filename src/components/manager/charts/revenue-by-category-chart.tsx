import { formatCurrency } from '@/components/manager/manager-dashboard-helpers'
import type { ManagerAnalyticsRevenueByCategoryPoint } from '@/contracts/rest/manager-analytics.contract'

const chartColors = ['#6b7b3c', '#c9a227', '#8a9b5c', '#4a5628', '#d7bb65', '#9a8140']

type RevenueByCategoryChartProps = {
  data?: ReadonlyArray<ManagerAnalyticsRevenueByCategoryPoint>
  height?: number
}

export function RevenueByCategoryChart({ data, height = 192 }: RevenueByCategoryChartProps) {
  if (!data || data.length === 0) {
    return (
      <div
        aria-label='Revenue by category chart unavailable'
        className='flex h-full items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-background text-sm text-neutral-500'
        role='img'
      >
        No data for this period
      </div>
    )
  }

  const donutSize = Math.max(96, Math.min(height - 48, 120))
  const radius = 38
  const circumference = 2 * Math.PI * radius
  const visibleItems = data.slice(0, 5)
  let currentOffset = 0

  return (
    <div
      aria-label='Revenue by category chart'
      className='flex h-full flex-col items-center gap-4'
      role='img'
    >
      <div className='flex items-center justify-center'>
        <svg
          className='overflow-visible'
          height={donutSize}
          viewBox='0 0 120 120'
          width={donutSize}
        >
          <title>Revenue by category chart</title>
          <g transform='translate(60 60) rotate(-90)'>
            <circle
              className='text-neutral-200'
              cx='0'
              cy='0'
              fill='none'
              r={radius}
              stroke='currentColor'
              strokeWidth='12'
            />
            {visibleItems.map((item, index) => {
              const segmentLength = (Math.max(item.percentage, 0) / 100) * circumference
              const dashOffset = -currentOffset
              currentOffset += segmentLength

              return (
                <circle
                  cx='0'
                  cy='0'
                  fill='none'
                  key={item.categoryId}
                  r={radius}
                  stroke={chartColors[index % chartColors.length]}
                  strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap='round'
                  strokeWidth='12'
                />
              )
            })}
          </g>
          <text
            className='fill-current text-[10px] text-neutral-500'
            textAnchor='middle'
            x='60'
            y='56'
          >
            Categories
          </text>
          <text
            className='fill-current text-sm font-semibold text-neutral-dark'
            textAnchor='middle'
            x='60'
            y='72'
          >
            {visibleItems.length}
          </text>
        </svg>
      </div>
      <div className='w-full space-y-2'>
        {visibleItems.map((item, index) => (
          <div className='flex items-start gap-2' key={item.categoryId}>
            <svg aria-hidden='true' className='mt-1 shrink-0' height='10' width='10'>
              <circle cx='5' cy='5' fill={chartColors[index % chartColors.length]} r='5' />
            </svg>
            <div className='min-w-0 flex-1'>
              <div className='flex items-center justify-between gap-2'>
                <span className='truncate text-xs font-medium text-neutral-dark'>{item.name}</span>
                <span className='text-[11px] text-neutral-500'>{item.percentage.toFixed(1)}%</span>
              </div>
              <p className='text-[11px] text-neutral-500'>{formatCurrency(item.revenue)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
