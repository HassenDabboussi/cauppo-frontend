import { useId } from 'react'

import {
  formatChartDateLabel,
  formatCurrency,
} from '@/components/manager/manager-dashboard-helpers'

type RevenueTrendChartProps = {
  data?: ReadonlyArray<{
    label: string
    value: number
  }>
  height?: number
}

export function RevenueTrendChart({ data, height = 256 }: RevenueTrendChartProps) {
  const gradientId = useId()

  if (!data || data.length === 0) {
    return (
      <div
        aria-label='Revenue trend chart unavailable'
        className='flex h-full items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-background text-sm text-neutral-500'
        role='img'
      >
        No revenue trend is available for this period
      </div>
    )
  }

  const chartHeight = Math.max(height, 220)
  const chartWidth = Math.max(480, data.length * 84)
  const topPadding = 32
  const bottomPadding = 36
  const horizontalPadding = 24
  const chartBottom = chartHeight - bottomPadding
  const availableHeight = chartBottom - topPadding
  const step = data.length > 1 ? (chartWidth - horizontalPadding * 2) / (data.length - 1) : 0
  const maxValue = Math.max(...data.map((point) => point.value), 1)

  const points = data.map((point, index) => {
    const x = horizontalPadding + index * step
    const y = chartBottom - (point.value / maxValue) * availableHeight

    return {
      ...point,
      x,
      y,
    }
  })

  const polylinePoints = points.map((point) => `${point.x},${point.y}`).join(' ')
  const areaPath = [
    `M ${points[0]?.x ?? horizontalPadding} ${chartBottom}`,
    ...points.map((point) => `L ${point.x} ${point.y}`),
    `L ${points[points.length - 1]?.x ?? horizontalPadding} ${chartBottom}`,
    'Z',
  ].join(' ')

  return (
    <div aria-label='Revenue trend chart' className='h-full w-full overflow-x-auto' role='img'>
      <svg className='h-full min-w-full' viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
        <title>Revenue trend chart</title>
        <defs>
          <linearGradient id={gradientId} x1='0' x2='0' y1='0' y2='1'>
            <stop offset='0%' stopColor='rgba(107, 123, 60, 0.28)' />
            <stop offset='100%' stopColor='rgba(107, 123, 60, 0.02)' />
          </linearGradient>
        </defs>

        <line
          className='text-neutral-200'
          stroke='currentColor'
          strokeWidth='1'
          x1={horizontalPadding}
          x2={chartWidth - horizontalPadding}
          y1={chartBottom}
          y2={chartBottom}
        />
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <polyline
          className='text-primary'
          fill='none'
          points={polylinePoints}
          stroke='currentColor'
          strokeLinecap='round'
          strokeLinejoin='round'
          strokeWidth='3'
        />

        {points.map((point) => (
          <g key={`${point.label}-${point.x}`}>
            <circle cx={point.x} cy={point.y} fill='currentColor' r='4' className='text-primary' />
            <text
              className='fill-current text-[11px] text-neutral-500'
              textAnchor='middle'
              x={point.x}
              y={chartHeight - 10}
            >
              {formatChartDateLabel(point.label)}
            </text>
          </g>
        ))}

        <text
          className='fill-current text-xs font-medium text-neutral-500'
          textAnchor='end'
          x={chartWidth - horizontalPadding}
          y={topPadding - 8}
        >
          {formatCurrency(points[points.length - 1]?.value ?? 0)}
        </text>
      </svg>
    </div>
  )
}
