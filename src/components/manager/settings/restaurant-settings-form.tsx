import { Save, Store } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type {
  RestaurantSettingsDraft,
  RestaurantSettingsFieldErrors,
} from '@/lib/validation/restaurant-settings'
import { cn } from '@/lib/utils'

export type RestaurantSettingsFormProps = {
  disabled?: boolean
  fieldErrors?: RestaurantSettingsFieldErrors
  isDirty?: boolean
  isSubmitting?: boolean
  onChange: (field: keyof RestaurantSettingsDraft, value: string) => void
  onReset?: () => void
  onSubmit: () => void
  value: RestaurantSettingsDraft
}

const inputClassName =
  'border-neutral-200 bg-surface text-neutral-dark shadow-sm placeholder:text-neutral-500'

const invalidInputClassName = 'border-red-300 bg-red-50/40 focus-visible:ring-red-200'

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null
  }

  return <p className='text-sm text-red-600'>{message}</p>
}

export function RestaurantSettingsForm({
  disabled = false,
  fieldErrors = {},
  isDirty = false,
  isSubmitting = false,
  onChange,
  onReset,
  onSubmit,
  value,
}: RestaurantSettingsFormProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-3'>
        <div className='flex items-start gap-3'>
          <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
            <Store className='h-5 w-5' />
          </div>
          <div className='space-y-1'>
            <CardTitle>Restaurant identity</CardTitle>
            <CardDescription>
              Keep guest-facing contact details, address, and operating copy aligned with the live
              restaurant settings record.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className='space-y-6'>
        <Alert className='border-primary/15 bg-primary/5'>
          <Store className='h-4 w-4 text-primary' />
          <AlertTitle>Identity details stay separate from service-mode governance</AlertTitle>
          <AlertDescription>
            This form is scoped to restaurant profile data only. Operational mode selection stays in
            its own workspace card so later API wiring can remain explicit and safe.
          </AlertDescription>
        </Alert>

        <div className='grid gap-5 md:grid-cols-2'>
          <div className='space-y-2'>
            <Label htmlFor='manager-settings-name'>Restaurant name</Label>
            <Input
              aria-invalid={fieldErrors.name ? 'true' : 'false'}
              className={cn(inputClassName, fieldErrors.name ? invalidInputClassName : undefined)}
              disabled={disabled}
              id='manager-settings-name'
              onChange={(event) => onChange('name', event.target.value)}
              placeholder='Enter the restaurant name'
              value={value.name}
            />
            <FieldError message={fieldErrors.name} />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='manager-settings-phone'>Phone</Label>
            <Input
              aria-invalid={fieldErrors.phone ? 'true' : 'false'}
              className={cn(inputClassName, fieldErrors.phone ? invalidInputClassName : undefined)}
              disabled={disabled}
              id='manager-settings-phone'
              onChange={(event) => onChange('phone', event.target.value)}
              placeholder='+216 71 000 000'
              value={value.phone}
            />
            <FieldError message={fieldErrors.phone} />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='manager-settings-opening-hours'>Operating hours</Label>
            <Textarea
              aria-invalid={fieldErrors.openingHours ? 'true' : 'false'}
              className={cn(
                inputClassName,
                'min-h-24',
                fieldErrors.openingHours ? invalidInputClassName : undefined,
              )}
              disabled={disabled}
              id='manager-settings-opening-hours'
              onChange={(event) => onChange('openingHours', event.target.value)}
              placeholder='Monday: 09:00-22:00\nTuesday: 09:00-22:00\nWednesday: 09:00-22:00\nThursday: 09:00-22:00\nFriday: 09:00-23:00\nSaturday: 10:00-23:00\nSunday: Closed'
              value={value.openingHours}
            />
            <FieldError message={fieldErrors.openingHours} />
          </div>
        </div>

        <div className='space-y-2'>
          <Label htmlFor='manager-settings-address'>Address</Label>
          <Textarea
            aria-invalid={fieldErrors.address ? 'true' : 'false'}
            className={cn(
              inputClassName,
              'min-h-24',
              fieldErrors.address ? invalidInputClassName : undefined,
            )}
            disabled={disabled}
            id='manager-settings-address'
            onChange={(event) => onChange('address', event.target.value)}
            placeholder='Street, city, governorate, and access notes'
            value={value.address}
          />
          <FieldError message={fieldErrors.address} />
        </div>

        <div className='space-y-2'>
          <Label htmlFor='manager-settings-description'>Description</Label>
          <Textarea
            aria-invalid={fieldErrors.description ? 'true' : 'false'}
            className={cn(
              inputClassName,
              'min-h-32',
              fieldErrors.description ? invalidInputClassName : undefined,
            )}
            disabled={disabled}
            id='manager-settings-description'
            onChange={(event) => onChange('description', event.target.value)}
            placeholder='Share the service style, signature dishes, and what guests should expect.'
            value={value.description}
          />
          <FieldError message={fieldErrors.description} />
        </div>

        <div className='flex flex-col gap-3 border-t border-neutral-200 pt-5 sm:flex-row sm:items-center sm:justify-between'>
          <p className='text-sm text-neutral-500'>
            {isDirty
              ? 'You have unsaved restaurant identity changes.'
              : 'The profile draft matches the current saved snapshot.'}
          </p>
          <div className='flex flex-col gap-3 sm:flex-row'>
            {onReset ? (
              <Button
                disabled={disabled || !isDirty}
                onClick={onReset}
                type='button'
                variant='outline'
              >
                Reset draft
              </Button>
            ) : null}
            <Button disabled={disabled || isSubmitting} onClick={onSubmit} type='button'>
              <Save className='mr-2 h-4 w-4' />
              Save restaurant details
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
