import type { CustomerScannerTableTargetSource } from '@/contracts/rest/customer-browse.contract'

const tableIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type NormalizedCustomerTableTarget = {
  source: CustomerScannerTableTargetSource
  tableId: string
}

const normalizeOrigin = (value: string): string | null => {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

export const isCanonicalTableId = (value: string): boolean => tableIdPattern.test(value.trim())

export const normalizeCustomerTableTarget = (
  rawValue: string,
  allowedOrigins: readonly string[] = [],
): NormalizedCustomerTableTarget | null => {
  const value = rawValue.trim()

  if (isCanonicalTableId(value)) {
    return {
      source: 'PASTED_TABLE_ID',
      tableId: value,
    }
  }

  let parsedUrl: URL
  let isRelativeUrl = false

  try {
    parsedUrl = new URL(value)
  } catch {
    if (!value.startsWith('/')) {
      return null
    }

    try {
      parsedUrl = new URL(value, 'https://scanner.cauppo.local')
      isRelativeUrl = true
    } catch {
      return null
    }
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return null
  }

  const acceptedOrigins = new Set(
    allowedOrigins
      .map((origin) => normalizeOrigin(origin))
      .filter((origin): origin is string => typeof origin === 'string'),
  )

  if (!isRelativeUrl && acceptedOrigins.size > 0 && !acceptedOrigins.has(parsedUrl.origin)) {
    return null
  }

  const pathMatch = parsedUrl.pathname.match(/^\/table\/([^/]+)(?:\/(?:menu|cart))?\/?$/u)
  const tableId = pathMatch?.[1] ? decodeURIComponent(pathMatch[1]).trim() : ''

  if (!isCanonicalTableId(tableId)) {
    return null
  }

  return {
    source: 'PASTED_TABLE_URL',
    tableId,
  }
}
