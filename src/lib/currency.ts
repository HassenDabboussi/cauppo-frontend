export const TUNISIAN_DINAR_CODE = 'TND'
export const TUNISIAN_DINAR_SYMBOL = 'DT'

type CurrencyFormatOptions = {
  compact?: boolean
  currency?: string | null | undefined
  maximumFractionDigits?: number
  minimumFractionDigits?: number
}

function normalizeCurrency(currency: string | null | undefined) {
  const trimmedCurrency = currency?.trim().toUpperCase()

  if (!trimmedCurrency) {
    return TUNISIAN_DINAR_CODE
  }

  return trimmedCurrency
}

export function formatCurrency(amount: number, options: CurrencyFormatOptions = {}) {
  const value = Number.isFinite(amount) ? amount : 0
  const currency = normalizeCurrency(options.currency)
  const compact = options.compact === true
  const minimumFractionDigits = options.minimumFractionDigits ?? (compact ? 0 : 2)
  const maximumFractionDigits = options.maximumFractionDigits ?? (compact ? 1 : 2)
  const formatter = new Intl.NumberFormat('en', {
    maximumFractionDigits,
    minimumFractionDigits,
    notation: compact ? 'compact' : 'standard',
  })

  return `${formatter.format(value)} ${currency === TUNISIAN_DINAR_CODE ? TUNISIAN_DINAR_SYMBOL : currency}`
}
