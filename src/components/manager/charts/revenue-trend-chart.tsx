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
  if (!data || data.length === 0) {
    return (
      <div
        aria-label='Revenue trend chart unavailable'
        className='flex h-full items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-background text-sm text-neutral-500'
        role='img'
      >
        No data for this period
      </div>
    )
  }

  const chartHeight = Math.max(height, 220)
  const chartWidth = Math.max(420, data.length * 76)
  const topPadding = 24
  const bottomPadding = 32
  const horizontalPadding = 24
  const chartBottom = chartHeight - bottomPadding
  const availableHeight = chartBottom - topPadding
  const step = (chartWidth - horizontalPadding * 2) / data.length
  const barWidth = Math.max(28, step - 16)
  const maxValue = Math.max(...data.map((point) => point.value), 1)

  return (
    <div aria-label='Revenue trend chart' className='h-full w-full overflow-x-auto' role='img'>
      <svg className='h-full min-w-full' viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
        <title>Revenue trend chart</title>
        <line
          stroke='currentColor'
          strokeWidth='1'
          x1={horizontalPadding}
          x2={chartWidth - horizontalPadding}
          y1={chartBottom}
          y2={chartBottom}
          className='text-neutral-200'
        />
        {data.map((point, index) => {
          const barHeight = Math.max(8, (point.value / maxValue) * availableHeight)
          const x = horizontalPadding + index * step + (step - barWidth) / 2
          const y = chartBottom - barHeight

          return (
            <g key={`${point.label}-${index}`}>
              <text
                className='fill-current text-[11px] text-neutral-500'
                textAnchor='middle'
                x={x + barWidth / 2}
                y={Math.max(16, y - 6)}
              >
                {formatCurrency(point.value)}
              </text>
              <rect
                className='text-primary'
                fill='currentColor'
                height={barHeight}
                rx='8'
                width={barWidth}
                x={x}
                y={y}
              />
              <text
                className='fill-current text-[11px] text-neutral-500'
                textAnchor='middle'
                x={x + barWidth / 2}
                y={chartHeight - 8}
              >
                {formatChartDateLabel(point.label)}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
