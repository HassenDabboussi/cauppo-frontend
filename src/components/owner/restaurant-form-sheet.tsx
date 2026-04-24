import { Loader2, RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type {
  OwnerRestaurantDayKey,
  OwnerRestaurantDetail,
  OwnerRestaurantEditableFields,
  OwnerRestaurantMediaField,
  OwnerRestaurantPartialSaveWarning,
} from '@/contracts/rest/owner.contract'
import { cn } from '@/lib/utils'

type RestaurantFormSheetProps = {
  mode: 'create' | 'edit'
  open: boolean
  onOpenChange: (open: boolean) => void
  onRetryLoad?: () => void
  onSubmit: (values: OwnerRestaurantEditableFields) => Promise<void> | void
  restaurant?: OwnerRestaurantDetail | null
  isLoading?: boolean
  isSubmitting?: boolean
  isOrganizationInactive?: boolean
  loadErrorMessage?: string | null
  submitErrorMessage?: string | null
  warning?: OwnerRestaurantPartialSaveWarning | null
}

type RestaurantFormValues = {
  name: string
  address: string
  phone: string
  description: string
  logoImageUrl: string
  coverImageUrl: string
  timezone: string
  serviceMode: OwnerRestaurantEditableFields['serviceMode']
  openingHours: Record<OwnerRestaurantDayKey, { enabled: boolean; open: string; close: string }>
}

const dayDefinitions: Array<{ key: OwnerRestaurantDayKey; label: string }> = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
]

const timezoneOptions = ['Africa/Tunis', 'Europe/Paris', 'Europe/London', 'Europe/Berlin', 'UTC']

const textareaClassName =
  'flex min-h-28 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-neutral-dark shadow-sm transition-[border-color,box-shadow,color] duration-150 placeholder:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-red-500'

const emptyOpeningHours = () =>
  dayDefinitions.reduce<RestaurantFormValues['openingHours']>(
    (accumulator, day) => {
      accumulator[day.key] = {
        enabled: false,
        open: '09:00',
        close: '18:00',
      }
      return accumulator
    },
    {} as RestaurantFormValues['openingHours'],
  )

const createEmptyValues = (): RestaurantFormValues => ({
  name: '',
  address: '',
  phone: '',
  description: '',
  logoImageUrl: '',
  coverImageUrl: '',
  timezone: 'Africa/Tunis',
  serviceMode: 'WAITER',
  openingHours: emptyOpeningHours(),
})

const toFormValues = (restaurant?: OwnerRestaurantDetail | null): RestaurantFormValues => {
  const values = createEmptyValues()

  if (!restaurant) {
    return values
  }

  for (const day of dayDefinitions) {
    const window = restaurant.openingHours?.[day.key]

    if (!window) {
      continue
    }

    values.openingHours[day.key] = {
      enabled: true,
      open: window.open,
      close: window.close,
    }
  }

  return {
    name: restaurant.name,
    address: restaurant.address ?? '',
    phone: restaurant.phone ?? '',
    description: restaurant.description ?? '',
    logoImageUrl: restaurant.logoImageUrl ?? '',
    coverImageUrl: restaurant.coverImageUrl ?? '',
    timezone: restaurant.timezone ?? 'Africa/Tunis',
    serviceMode: restaurant.serviceMode ?? 'WAITER',
    openingHours: values.openingHours,
  }
}

const isValidAbsoluteUrl = (value: string) => {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function RestaurantFormSheet({
  mode,
  open,
  onOpenChange,
  onRetryLoad,
  onSubmit,
  restaurant = null,
  isLoading = false,
  isSubmitting = false,
  isOrganizationInactive = false,
  loadErrorMessage = null,
  submitErrorMessage = null,
  warning = null,
}: RestaurantFormSheetProps) {
  const [values, setValues] = useState<RestaurantFormValues>(() => createEmptyValues())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const draftKeyRef = useRef<string>('')

  const isEditMode = mode === 'edit'
  const resolvedTitle = isEditMode ? 'Edit Restaurant' : 'Create Restaurant'
  const resolvedDescription = isEditMode
    ? 'Update the same canonical restaurant fields used during creation. Sprint 10 keeps this flow inside the owner workspace.'
    : 'All owner-editable restaurant fields are available here now, including media, schedule, timezone, and service mode.'

  const warningFieldsLabel = useMemo(() => {
    const unsavedFields = warning?.unsavedFields ?? []

    if (unsavedFields.length === 0) {
      return null
    }

    return unsavedFields
      .map((field) => (field === 'logoImageUrl' ? 'Logo image URL' : 'Cover image URL'))
      .join(' and ')
  }, [warning])

  useEffect(() => {
    if (!open) {
      draftKeyRef.current = ''
      setFieldErrors({})
      return
    }

    const nextDraftKey = isEditMode
      ? restaurant
        ? `${restaurant.id}:${restaurant.updatedAt}`
        : 'edit-loading'
      : 'create'

    if (draftKeyRef.current === nextDraftKey || (isEditMode && !restaurant)) {
      return
    }

    draftKeyRef.current = nextDraftKey
    setValues(toFormValues(restaurant))
    setFieldErrors({})
  }, [isEditMode, open, restaurant])

  const handleFieldChange = (
    field: keyof Omit<RestaurantFormValues, 'openingHours'>,
    value: string,
  ) => {
    setValues((current) => ({
      ...current,
      [field]: value,
    }))

    setFieldErrors((current) => {
      if (!(field in current)) {
        return current
      }

      const next = { ...current }
      delete next[field]
      return next
    })
  }

  const handleOpeningHoursToggle = (day: OwnerRestaurantDayKey, checked: boolean) => {
    setValues((current) => ({
      ...current,
      openingHours: {
        ...current.openingHours,
        [day]: {
          ...current.openingHours[day],
          enabled: checked,
        },
      },
    }))

    setFieldErrors((current) => {
      const next = { ...current }
      delete next[`openingHours.${day}`]
      return next
    })
  }

  const handleOpeningHoursFieldChange = (
    day: OwnerRestaurantDayKey,
    field: 'open' | 'close',
    value: string,
  ) => {
    setValues((current) => ({
      ...current,
      openingHours: {
        ...current.openingHours,
        [day]: {
          ...current.openingHours[day],
          [field]: value,
        },
      },
    }))

    setFieldErrors((current) => {
      const next = { ...current }
      delete next[`openingHours.${day}`]
      return next
    })
  }

  const handleSelectChange = (field: 'serviceMode' | 'timezone', value: string) => {
    setValues((current) => ({
      ...current,
      [field]: value,
    }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}

    const name = values.name.trim()
    const address = values.address.trim()
    const phone = values.phone.trim()
    const description = values.description.trim()
    const logoImageUrl = values.logoImageUrl.trim()
    const coverImageUrl = values.coverImageUrl.trim()

    if (name.length < 2) {
      nextErrors.name = 'Restaurant name must be at least 2 characters.'
    } else if (name.length > 200) {
      nextErrors.name = 'Restaurant name must stay within 200 characters.'
    }

    if (address.length > 500) {
      nextErrors.address = 'Address must stay within 500 characters.'
    }

    if (phone && (phone.length < 6 || phone.length > 30)) {
      nextErrors.phone = 'Enter a valid phone number.'
    }

    if (description.length > 1000) {
      nextErrors.description = 'Description must stay within 1000 characters.'
    }

    if (logoImageUrl && !isValidAbsoluteUrl(logoImageUrl)) {
      nextErrors.logoImageUrl = 'Use a valid absolute URL for the logo image.'
    }

    if (coverImageUrl && !isValidAbsoluteUrl(coverImageUrl)) {
      nextErrors.coverImageUrl = 'Use a valid absolute URL for the cover image.'
    }

    for (const day of dayDefinitions) {
      const schedule = values.openingHours[day.key]

      if (!schedule.enabled) {
        continue
      }

      if (!schedule.open || !schedule.close) {
        nextErrors[`openingHours.${day.key}`] = 'Provide both opening and closing time.'
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    const openingHours = dayDefinitions.reduce<
      NonNullable<OwnerRestaurantEditableFields['openingHours']>
    >((accumulator, day) => {
      const schedule = values.openingHours[day.key]

      if (!schedule.enabled) {
        return accumulator
      }

      accumulator[day.key] = {
        open: schedule.open,
        close: schedule.close,
      }

      return accumulator
    }, {})

    await onSubmit({
      name,
      ...(address ? { address } : {}),
      ...(phone ? { phone } : {}),
      ...(description ? { description } : {}),
      ...(Object.keys(openingHours).length > 0 ? { openingHours } : {}),
      ...(logoImageUrl ? { logoImageUrl } : {}),
      ...(coverImageUrl ? { coverImageUrl } : {}),
      ...(values.timezone ? { timezone: values.timezone } : {}),
      ...(values.serviceMode ? { serviceMode: values.serviceMode } : {}),
    })
  }

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className='w-full overflow-hidden p-0 sm:max-w-2xl' side='right'>
        <div className='flex h-full flex-col'>
          <SheetHeader className='border-b border-neutral-200 px-6 py-5'>
            <SheetTitle>{resolvedTitle}</SheetTitle>
            <SheetDescription>{resolvedDescription}</SheetDescription>
          </SheetHeader>

          <div className='flex-1 overflow-y-auto px-6 py-5'>
            <div className='space-y-5'>
              {isOrganizationInactive ? (
                <Alert className='border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'>
                  <TriangleAlert className='h-4 w-4' aria-hidden='true' />
                  <AlertTitle>Organization is inactive</AlertTitle>
                  <AlertDescription>
                    This organization is currently in restricted read-only mode. Restaurant writes
                    are disabled until it is reactivated.
                  </AlertDescription>
                </Alert>
              ) : null}

              {loadErrorMessage ? (
                <Alert variant='destructive'>
                  <TriangleAlert className='h-4 w-4' aria-hidden='true' />
                  <AlertTitle>Unable to load restaurant details</AlertTitle>
                  <AlertDescription className='space-y-3'>
                    <p>{loadErrorMessage}</p>
                    {onRetryLoad ? (
                      <Button onClick={onRetryLoad} size='sm' type='button' variant='outline'>
                        <RefreshCw className='h-4 w-4' />
                        Retry
                      </Button>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}

              {submitErrorMessage ? (
                <Alert variant='destructive'>
                  <TriangleAlert className='h-4 w-4' aria-hidden='true' />
                  <AlertTitle>
                    {isEditMode ? 'Restaurant update failed' : 'Restaurant creation failed'}
                  </AlertTitle>
                  <AlertDescription>{submitErrorMessage}</AlertDescription>
                </Alert>
              ) : null}

              {warning ? (
                <Alert className='border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'>
                  <TriangleAlert className='h-4 w-4' aria-hidden='true' />
                  <AlertTitle>Media warning</AlertTitle>
                  <AlertDescription>
                    {warning.message}
                    {warningFieldsLabel ? ` Unsaved fields: ${warningFieldsLabel}.` : ''}
                  </AlertDescription>
                </Alert>
              ) : null}

              {isEditMode && isLoading && !restaurant ? (
                <div className='space-y-4'>
                  <div className='grid gap-4 md:grid-cols-2'>
                    {Array.from({ length: 6 }, (_, index) => index).map((item) => (
                      <div className='space-y-2' key={`restaurant-sheet-skeleton-${item}`}>
                        <div className='h-4 w-28 animate-pulse rounded-md bg-neutral-200' />
                        <div className='h-10 w-full animate-pulse rounded-md bg-neutral-200' />
                      </div>
                    ))}
                  </div>
                  <div className='h-40 animate-pulse rounded-2xl bg-neutral-200' />
                </div>
              ) : !loadErrorMessage && (!isEditMode || restaurant) ? (
                <form className='space-y-6' onSubmit={handleSubmit}>
                  <div className='grid gap-4 md:grid-cols-2'>
                    <div className='space-y-2 md:col-span-2'>
                      <Label htmlFor='restaurant-name'>Restaurant Name</Label>
                      <Input
                        aria-invalid={Boolean(fieldErrors.name)}
                        disabled={isOrganizationInactive || isSubmitting}
                        id='restaurant-name'
                        onChange={(event) => handleFieldChange('name', event.target.value)}
                        placeholder='North Star Bistro'
                        value={values.name}
                      />
                      {fieldErrors.name ? (
                        <p className='text-sm font-medium text-destructive'>{fieldErrors.name}</p>
                      ) : null}
                    </div>

                    <div className='space-y-2 md:col-span-2'>
                      <Label htmlFor='restaurant-address'>Address</Label>
                      <Input
                        aria-invalid={Boolean(fieldErrors.address)}
                        disabled={isOrganizationInactive || isSubmitting}
                        id='restaurant-address'
                        onChange={(event) => handleFieldChange('address', event.target.value)}
                        placeholder='123 Main Street, Tunis'
                        value={values.address}
                      />
                      {fieldErrors.address ? (
                        <p className='text-sm font-medium text-destructive'>
                          {fieldErrors.address}
                        </p>
                      ) : null}
                    </div>

                    <div className='space-y-2'>
                      <Label htmlFor='restaurant-phone'>Phone Number</Label>
                      <Input
                        aria-invalid={Boolean(fieldErrors.phone)}
                        disabled={isOrganizationInactive || isSubmitting}
                        id='restaurant-phone'
                        onChange={(event) => handleFieldChange('phone', event.target.value)}
                        placeholder='+216 71 123 456'
                        value={values.phone}
                      />
                      {fieldErrors.phone ? (
                        <p className='text-sm font-medium text-destructive'>{fieldErrors.phone}</p>
                      ) : null}
                    </div>

                    <div className='space-y-2'>
                      <Label htmlFor='restaurant-timezone'>Timezone</Label>
                      <Select
                        disabled={isOrganizationInactive || isSubmitting}
                        onValueChange={(value) => handleSelectChange('timezone', value)}
                        value={values.timezone}
                      >
                        <SelectTrigger id='restaurant-timezone'>
                          <SelectValue placeholder='Select a timezone' />
                        </SelectTrigger>
                        <SelectContent>
                          {timezoneOptions.map((timezone) => (
                            <SelectItem key={timezone} value={timezone}>
                              {timezone}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className='space-y-2'>
                      <Label htmlFor='restaurant-service-mode'>Service Mode</Label>
                      <Select
                        disabled={isOrganizationInactive || isSubmitting}
                        onValueChange={(value) => handleSelectChange('serviceMode', value)}
                        value={values.serviceMode ?? 'WAITER'}
                      >
                        <SelectTrigger id='restaurant-service-mode'>
                          <SelectValue placeholder='Select service mode' />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value='WAITER'>Waiter service</SelectItem>
                          <SelectItem value='SELF_SERVICE'>Self service</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className='space-y-2'>
                      <Label htmlFor='restaurant-logo-url'>Logo Image URL</Label>
                      <Input
                        aria-invalid={Boolean(fieldErrors.logoImageUrl)}
                        disabled={isOrganizationInactive || isSubmitting}
                        id='restaurant-logo-url'
                        onChange={(event) => handleFieldChange('logoImageUrl', event.target.value)}
                        placeholder='https://cdn.cauppo.com/restaurants/location/logo.png'
                        value={values.logoImageUrl}
                      />
                      {fieldErrors.logoImageUrl ? (
                        <p className='text-sm font-medium text-destructive'>
                          {fieldErrors.logoImageUrl}
                        </p>
                      ) : null}
                    </div>

                    <div className='space-y-2'>
                      <Label htmlFor='restaurant-cover-url'>Cover Image URL</Label>
                      <Input
                        aria-invalid={Boolean(fieldErrors.coverImageUrl)}
                        disabled={isOrganizationInactive || isSubmitting}
                        id='restaurant-cover-url'
                        onChange={(event) => handleFieldChange('coverImageUrl', event.target.value)}
                        placeholder='https://cdn.cauppo.com/restaurants/location/cover.png'
                        value={values.coverImageUrl}
                      />
                      {fieldErrors.coverImageUrl ? (
                        <p className='text-sm font-medium text-destructive'>
                          {fieldErrors.coverImageUrl}
                        </p>
                      ) : null}
                    </div>

                    <div className='space-y-2 md:col-span-2'>
                      <Label htmlFor='restaurant-description'>Description</Label>
                      <textarea
                        aria-invalid={Boolean(fieldErrors.description)}
                        className={cn(textareaClassName)}
                        disabled={isOrganizationInactive || isSubmitting}
                        id='restaurant-description'
                        onChange={(event) => handleFieldChange('description', event.target.value)}
                        placeholder='Tell owners and future managers what makes this location distinct.'
                        value={values.description}
                      />
                      {fieldErrors.description ? (
                        <p className='text-sm font-medium text-destructive'>
                          {fieldErrors.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className='space-y-4 rounded-2xl border border-neutral-200 bg-background/70 p-4'>
                    <div>
                      <h3 className='text-base font-semibold text-neutral-dark'>Opening Hours</h3>
                      <p className='text-sm text-neutral-500'>
                        Enable only the days this restaurant operates. Existing edits stay in this
                        sheet; no separate detail route is required.
                      </p>
                    </div>

                    <div className='space-y-4'>
                      {dayDefinitions.map((day) => {
                        const schedule = values.openingHours[day.key]
                        const errorKey = `openingHours.${day.key}`

                        return (
                          <div
                            className='rounded-2xl border border-neutral-200 bg-surface p-3'
                            key={day.key}
                          >
                            <div className='flex flex-col gap-3 md:flex-row md:items-center md:justify-between'>
                              <div className='flex items-center gap-3'>
                                <Checkbox
                                  checked={schedule.enabled}
                                  disabled={isOrganizationInactive || isSubmitting}
                                  id={`opening-hours-${day.key}`}
                                  onCheckedChange={(checked) =>
                                    handleOpeningHoursToggle(day.key, checked === true)
                                  }
                                />
                                <Label htmlFor={`opening-hours-${day.key}`}>{day.label}</Label>
                              </div>

                              <div className='grid gap-3 md:grid-cols-2'>
                                <Input
                                  disabled={
                                    isOrganizationInactive || isSubmitting || !schedule.enabled
                                  }
                                  onChange={(event) =>
                                    handleOpeningHoursFieldChange(
                                      day.key,
                                      'open',
                                      event.target.value,
                                    )
                                  }
                                  type='time'
                                  value={schedule.open}
                                />
                                <Input
                                  disabled={
                                    isOrganizationInactive || isSubmitting || !schedule.enabled
                                  }
                                  onChange={(event) =>
                                    handleOpeningHoursFieldChange(
                                      day.key,
                                      'close',
                                      event.target.value,
                                    )
                                  }
                                  type='time'
                                  value={schedule.close}
                                />
                              </div>
                            </div>

                            {fieldErrors[errorKey] ? (
                              <p className='mt-2 text-sm font-medium text-destructive'>
                                {fieldErrors[errorKey]}
                              </p>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <SheetFooter className='border-t border-neutral-200 pt-5'>
                    <Button
                      disabled={isSubmitting}
                      onClick={() => onOpenChange(false)}
                      type='button'
                      variant='outline'
                    >
                      Cancel
                    </Button>
                    <Button disabled={isOrganizationInactive || isSubmitting} type='submit'>
                      {isSubmitting ? <Loader2 className='h-4 w-4 animate-spin' /> : null}
                      {isEditMode ? 'Save Changes' : 'Create Restaurant'}
                    </Button>
                  </SheetFooter>
                </form>
              ) : null}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
