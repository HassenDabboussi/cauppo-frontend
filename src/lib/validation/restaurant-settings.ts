import type {
  ManagerRestaurantOpeningHours,
  ManagerRestaurantOpeningHoursDayKey,
  ManagerRestaurantRecord,
  UpdateManagerRestaurantBody,
} from '@/contracts/rest/manager-settings.contract'

export type RestaurantSettingsDraft = {
  name: string
  phone: string
  address: string
  description: string
  openingHours: string
}

export type RestaurantSettingsFieldErrors = Partial<Record<keyof RestaurantSettingsDraft, string>>

export type RestaurantSettingsValidationResult = {
  fieldErrors: RestaurantSettingsFieldErrors
  openingHours: ManagerRestaurantOpeningHours | null
}

const orderedDayKeys = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const satisfies ReadonlyArray<ManagerRestaurantOpeningHoursDayKey>

const dayLabels: Record<ManagerRestaurantOpeningHoursDayKey, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
}

const dayAliases: Record<string, ManagerRestaurantOpeningHoursDayKey> = {
  mon: 'monday',
  monday: 'monday',
  tue: 'tuesday',
  tues: 'tuesday',
  tuesday: 'tuesday',
  wed: 'wednesday',
  wednesday: 'wednesday',
  thu: 'thursday',
  thur: 'thursday',
  thurs: 'thursday',
  thursday: 'thursday',
  fri: 'friday',
  friday: 'friday',
  sat: 'saturday',
  saturday: 'saturday',
  sun: 'sunday',
  sunday: 'sunday',
}

const openingHoursLinePattern =
  /^([A-Za-z]+)\s*:\s*(closed|([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d)$/i

export const emptyRestaurantSettingsDraft: RestaurantSettingsDraft = {
  name: '',
  phone: '',
  address: '',
  description: '',
  openingHours: '',
}

export const areRestaurantDraftsEqual = (
  left: RestaurantSettingsDraft,
  right: RestaurantSettingsDraft,
) =>
  left.name === right.name &&
  left.phone === right.phone &&
  left.address === right.address &&
  left.description === right.description &&
  left.openingHours === right.openingHours

export const formatRestaurantOpeningHours = (
  openingHours: ManagerRestaurantOpeningHours | null | undefined,
) =>
  orderedDayKeys
    .map((dayKey) => {
      const dayHours = openingHours?.[dayKey]

      return dayHours
        ? `${dayLabels[dayKey]}: ${dayHours.open}-${dayHours.close}`
        : `${dayLabels[dayKey]}: Closed`
    })
    .join('\n')

export const restaurantSettingsDraftFromRecord = (
  restaurant: ManagerRestaurantRecord,
): RestaurantSettingsDraft => ({
  name: restaurant.name,
  phone: restaurant.phone ?? '',
  address: restaurant.address ?? '',
  description: restaurant.description ?? '',
  openingHours: formatRestaurantOpeningHours(restaurant.openingHours),
})

const parseOpeningHours = (value: string) => {
  const trimmedValue = value.trim()

  if (trimmedValue.length === 0) {
    return {
      openingHours: null,
      error:
        'Provide one line per day using "Monday: 09:00-22:00" or "Monday: Closed".',
    }
  }

  const nextOpeningHours: ManagerRestaurantOpeningHours = {}
  const seenDays = new Set<ManagerRestaurantOpeningHoursDayKey>()
  const lines = trimmedValue
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  for (const line of lines) {
    const lineMatch = line.match(openingHoursLinePattern)

    if (!lineMatch) {
      return {
        openingHours: null,
        error:
          'Use one line per day in the format "Monday: 09:00-22:00" or "Monday: Closed".',
      }
    }

    const dayKey = dayAliases[lineMatch[1].toLowerCase()]

    if (!dayKey) {
      return {
        openingHours: null,
        error: `"${lineMatch[1]}" is not a supported day label. Use Monday through Sunday.`,
      }
    }

    if (seenDays.has(dayKey)) {
      return {
        openingHours: null,
        error: `Opening hours already include ${dayLabels[dayKey]}.`,
      }
    }

    seenDays.add(dayKey)

    if (lineMatch[2].toLowerCase() === 'closed') {
      continue
    }

    const [open, close] = lineMatch[2].split('-').map((timeValue) => timeValue.trim())

    if (open >= close) {
      return {
        openingHours: null,
        error: `${dayLabels[dayKey]} closing time must be later than the opening time.`,
      }
    }

    nextOpeningHours[dayKey] = { open, close }
  }

  const missingDays = orderedDayKeys.filter((dayKey) => !seenDays.has(dayKey))

  if (missingDays.length > 0) {
    return {
      openingHours: null,
      error: `Include every day from Monday through Sunday. Missing: ${missingDays
        .map((dayKey) => dayLabels[dayKey])
        .join(', ')}.`,
    }
  }

  return {
    openingHours: nextOpeningHours,
    error: null,
  }
}

export const validateRestaurantSettingsDraft = (
  draft: RestaurantSettingsDraft,
): RestaurantSettingsValidationResult => {
  const fieldErrors: RestaurantSettingsFieldErrors = {}

  if (draft.name.trim().length < 2) {
    fieldErrors.name = 'Restaurant name must be at least 2 characters.'
  } else if (draft.name.trim().length > 100) {
    fieldErrors.name = 'Restaurant name must be 100 characters or fewer.'
  }

  if (draft.phone.trim().length === 0) {
    fieldErrors.phone = 'Phone is required.'
  } else if (!/^\+?[\d\s()-]{8,50}$/.test(draft.phone.trim())) {
    fieldErrors.phone = 'Enter a valid phone number with at least 8 digits.'
  }

  if (draft.address.trim().length === 0) {
    fieldErrors.address = 'Address is required.'
  } else if (draft.address.trim().length > 500) {
    fieldErrors.address = 'Address must be 500 characters or fewer.'
  }

  if (draft.description.trim().length > 1000) {
    fieldErrors.description = 'Description must be 1000 characters or fewer.'
  }

  const openingHoursResult = parseOpeningHours(draft.openingHours)

  if (openingHoursResult.error) {
    fieldErrors.openingHours = openingHoursResult.error
  }

  return {
    fieldErrors,
    openingHours: openingHoursResult.openingHours,
  }
}

export const buildManagerRestaurantUpdateBody = (
  draft: RestaurantSettingsDraft,
  openingHours: ManagerRestaurantOpeningHours | null,
): UpdateManagerRestaurantBody => ({
  name: draft.name.trim(),
  phone: draft.phone.trim(),
  address: draft.address.trim(),
  description: draft.description.trim(),
  openingHours,
})