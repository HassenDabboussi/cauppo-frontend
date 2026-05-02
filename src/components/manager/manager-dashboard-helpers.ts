import type {
  AnalyticsFreshness,
  AnalyticsFreshnessStatus,
  OrderStatus,
} from '@/contracts/rest/manager-analytics.contract'

const currencyFormatter = new Intl.NumberFormat('en-US', {
  currency: 'USD',
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  style: 'currency',
})

const dashboardDateFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'long',
  weekday: 'long',
  year: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
})

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', {
  numeric: 'auto',
})

export function formatCurrency(value: number) {
  return currencyFormatter.format(value)
}

export function formatDashboardDate(value?: string) {
  const parsedDate = value ? new Date(value) : new Date()

  if (Number.isNaN(parsedDate.getTime())) {
    return dashboardDateFormatter.format(new Date())
  }

  return dashboardDateFormatter.format(parsedDate)
}

export function formatChartDateLabel(value: string) {
  const parsedDate = new Date(value)

  if (Number.isNaN(parsedDate.getTime())) {
    return value
  }

  return shortDateFormatter.format(parsedDate)
}

export function formatRelativeTime(value: string) {
  const timestamp = new Date(value)

  if (Number.isNaN(timestamp.getTime())) {
    return 'Unknown'
  }

  const secondsDifference = Math.round((timestamp.getTime() - Date.now()) / 1000)
  const absoluteSeconds = Math.abs(secondsDifference)

  if (absoluteSeconds < 60) {
    return relativeTimeFormatter.format(secondsDifference, 'second')
  }

  const minutesDifference = Math.round(secondsDifference / 60)

  if (Math.abs(minutesDifference) < 60) {
    return relativeTimeFormatter.format(minutesDifference, 'minute')
  }

  const hoursDifference = Math.round(minutesDifference / 60)

  if (Math.abs(hoursDifference) < 24) {
    return relativeTimeFormatter.format(hoursDifference, 'hour')
  }

  const daysDifference = Math.round(hoursDifference / 24)
  return relativeTimeFormatter.format(daysDifference, 'day')
}

export function formatFreshnessAsOf(value: string) {
  const timestamp = new Date(value)

  if (Number.isNaN(timestamp.getTime())) {
    return 'Unknown time'
  }

  return timestamp.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function formatFreshnessSource(value: string) {
  if (!value) {
    return 'Unknown source'
  }

  const normalizedValue = value.trim().toLowerCase()

  if (normalizedValue === 'websocket') {
    return 'WebSocket'
  }

  return value.replace(/[-_]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}

export function getInitials(value: string | null | undefined) {
  if (!value) {
    return 'MG'
  }

  const parts = value.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) {
    return 'MG'
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }

  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

export function formatCompactOrderId(value: string) {
  return value.slice(-8).toUpperCase()
}

export function getOrderStatusBadgeClass(status: OrderStatus) {
  switch (status) {
    case 'PAID':
      return 'bg-neutral-100 text-neutral-dark'
    case 'SERVED':
      return 'bg-primary/10 text-primary'
    case 'READY':
      return 'bg-accent/20 text-accent'
    case 'PREPARING':
      return 'bg-sky-100 text-sky-700'
    case 'ACCEPTED':
      return 'bg-emerald-100 text-emerald-700'
    case 'CANCELLED':
      return 'bg-red-100 text-red-700'
    default:
      return 'bg-amber-100 text-amber-700'
  }
}

export function getFreshnessBadgeClass(status: AnalyticsFreshnessStatus) {
  switch (status) {
    case 'stale':
      return 'bg-accent/20 text-accent'
    case 'unavailable':
      return 'bg-neutral-100 text-neutral-500'
    default:
      return 'bg-primary/10 text-primary'
  }
}

export function getFreshnessBadgeLabel(status: AnalyticsFreshnessStatus) {
  switch (status) {
    case 'stale':
      return 'Stale data'
    case 'unavailable':
      return 'Unavailable'
    default:
      return 'Fresh'
  }
}

export function getFreshnessSummary(freshness: AnalyticsFreshness) {
  return `${formatFreshnessSource(freshness.source)} as of ${formatFreshnessAsOf(freshness.asOf)}`
}
