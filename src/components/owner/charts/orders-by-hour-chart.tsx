import type { ManagerAnalyticsOrdersByHourPoint } from '@/contracts/rest/manager-analytics.contract'

type OrdersByHourChartProps = {
  data?: ReadonlyArray<ManagerAnalyticsOrdersByHourPoint>
  height?: number
}

export function OrdersByHourChart({ data, height = 220 }: OrdersByHourChartProps) {
  if (!data || data.length === 0) {
    return (
      <div
        aria-label='Orders by hour chart unavailable'
        className='flex h-full items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-background text-sm text-neutral-500'
        role='img'
      >
        No hourly order data is available for this restaurant
      </div>
    )
  }

  const chartHeight = Math.max(height, 180)
  const chartWidth = Math.max(440, data.length * 54)
  const topPadding = 24
  const bottomPadding = 30
  const horizontalPadding = 20
  const chartBottom = chartHeight - bottomPadding
  const availableHeight = chartBottom - topPadding
  const step = (chartWidth - horizontalPadding * 2) / data.length
  const barWidth = Math.max(20, step - 12)
  const maxValue = Math.max(...data.map((point) => point.ordersCount), 1)

  return (
    <div aria-label='Orders by hour chart' className='h-full w-full overflow-x-auto' role='img'>
      <svg className='h-full min-w-full' viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
        <title>Orders by hour chart</title>
        <line
          className='text-neutral-200'
          stroke='currentColor'
          strokeWidth='1'
          x1={horizontalPadding}
          x2={chartWidth - horizontalPadding}
          y1={chartBottom}
          y2={chartBottom}
        />
        {data.map((point, index) => {
          const barHeight = Math.max(8, (point.ordersCount / maxValue) * availableHeight)
          const x = horizontalPadding + index * step + (step - barWidth) / 2
          const y = chartBottom - barHeight

          return (
            <g key={`${point.hour}-${index}`}>
              <text
                className='fill-current text-[11px] text-neutral-500'
                textAnchor='middle'
                x={x + barWidth / 2}
                y={Math.max(16, y - 6)}
              >
                {point.ordersCount}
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
                className='fill-current text-[10px] text-neutral-500'
                textAnchor='middle'
                x={x + barWidth / 2}
                y={chartHeight - 8}
              >
                {point.hour}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
