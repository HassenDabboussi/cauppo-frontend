export type IsoDateRange = {
  endDate: string
  startDate: string
}

export type DateRangeValidationErrors = {
  endDate?: string
  form?: string
  startDate?: string
}

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

function isValidIsoDate(value: string) {
  if (!isoDatePattern.test(value)) {
    return false
  }

  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

function parseIsoDate(value: string) {
  if (!isValidIsoDate(value)) {
    return null
  }

  const [year, month, day] = value.split('-').map(Number)

  return new Date(Date.UTC(year, month - 1, day))
}

export function validateDateRange(range: IsoDateRange): DateRangeValidationErrors {
  const errors: DateRangeValidationErrors = {}

  if (!range.startDate) {
    errors.startDate = 'Select a start date.'
  } else if (!isValidIsoDate(range.startDate)) {
    errors.startDate = 'Start date must be a real calendar date.'
  }

  if (!range.endDate) {
    errors.endDate = 'Select an end date.'
  } else if (!isValidIsoDate(range.endDate)) {
    errors.endDate = 'End date must be a real calendar date.'
  }

  if (!errors.startDate && !errors.endDate && range.startDate > range.endDate) {
    errors.form = 'Start date must be on or before end date.'
  }

  return errors
}

export function hasDateRangeValidationErrors(errors: DateRangeValidationErrors) {
  return Object.values(errors).some((value) => typeof value === 'string' && value.length > 0)
}

export function getDateRangeValidationMessage(errors: DateRangeValidationErrors) {
  if (errors.form) {
    return errors.form
  }

  if (errors.startDate && errors.endDate) {
    return 'Select both a start date and an end date before applying a custom range.'
  }

  return errors.startDate ?? errors.endDate ?? null
}

export function formatDateRangeLabel(range: IsoDateRange) {
  const start = parseIsoDate(range.startDate)
  const end = parseIsoDate(range.endDate)

  if (!start || !end) {
    return `${range.startDate} - ${range.endDate}`
  }

  const formatter = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    year: 'numeric',
  })

  return `${formatter.format(start)} - ${formatter.format(end)}`
}
