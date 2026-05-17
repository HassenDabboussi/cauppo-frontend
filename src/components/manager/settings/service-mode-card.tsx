import { ConciergeBell, Save, ShoppingBag } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

export type ServiceModeOption = 'WAITER' | 'SELF_SERVICE'

export type ServiceModeCardProps = {
  currentMode: ServiceModeOption
  disabled?: boolean
  isDirty?: boolean
  isSubmitting?: boolean
  onModeChange: (mode: ServiceModeOption) => void
  onReset?: () => void
  onSubmit: () => void
  value: ServiceModeOption
}

const serviceModeOptions: Array<{
  description: string
  icon: typeof ConciergeBell
  title: string
  value: ServiceModeOption
}> = [
  {
    description: 'Orders keep the staffed table-service path and front-of-house coordination.',
    icon: ConciergeBell,
    title: 'Waiter service',
    value: 'WAITER',
  },
  {
    description: 'Orders keep the customer-led pickup flow used by self-service dining rooms.',
    icon: ShoppingBag,
    title: 'Self-service',
    value: 'SELF_SERVICE',
  },
]

export function ServiceModeCard({
  currentMode,
  disabled = false,
  isDirty = false,
  isSubmitting = false,
  onModeChange,
  onReset,
  onSubmit,
  value,
}: ServiceModeCardProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-3'>
        <div className='space-y-1'>
          <CardTitle>Service mode governance</CardTitle>
          <CardDescription>
            Choose the operating mode separately from restaurant identity details so the eventual
            propagation rules can be wired without mixing concerns.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className='space-y-6'>
        <Alert className='border-amber-200 bg-amber-50 text-amber-950'>
          <ShoppingBag className='h-4 w-4 text-amber-700' />
          <AlertTitle>Only new orders change path after save</AlertTitle>
          <AlertDescription>
            Save applies the selected mode to future orders only. Orders already moving through
            waiter service, kitchen prep, or cashier settlement keep their current in-flight path.
          </AlertDescription>
        </Alert>

        <div className='space-y-2'>
          <label className='text-sm font-medium text-neutral-dark' htmlFor='manager-service-mode'>
            Service mode
          </label>
          <Select
            disabled={disabled}
            onValueChange={(nextValue) => onModeChange(nextValue as ServiceModeOption)}
            value={value}
          >
            <SelectTrigger className='w-full' id='manager-service-mode'>
              <SelectValue placeholder='Choose how orders should enter service' />
            </SelectTrigger>
            <SelectContent>
              {serviceModeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className='grid gap-4 lg:grid-cols-2'>
          {serviceModeOptions.map((option) => {
            const Icon = option.icon
            const isSelected = value === option.value
            const isCurrent = currentMode === option.value

            return (
              <div
                className={cn(
                  'rounded-2xl border p-5 transition-colors duration-150',
                  isSelected
                    ? 'border-primary bg-primary/5 shadow-sm'
                    : 'border-neutral-200 bg-background',
                )}
                key={option.value}
              >
                <div className='flex items-start justify-between gap-3'>
                  <div className='space-y-3'>
                    <div className='flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                      <Icon className='h-5 w-5' />
                    </div>
                    <div className='space-y-1'>
                      <h3 className='text-base font-semibold text-neutral-dark'>{option.title}</h3>
                      <p className='text-sm leading-relaxed text-neutral-500'>
                        {option.description}
                      </p>
                    </div>
                  </div>

                  <div className='rounded-full border border-neutral-200 bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    {isCurrent ? 'Current' : isSelected ? 'Draft' : 'Available'}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className='flex flex-col gap-3 border-t border-neutral-200 pt-5 sm:flex-row sm:items-center sm:justify-between'>
          <p className='text-sm text-neutral-500'>
            {isDirty
              ? 'The selected mode differs from the current local snapshot.'
              : 'The selected mode matches the current local snapshot.'}
          </p>
          <div className='flex flex-col gap-3 sm:flex-row'>
            {onReset ? (
              <Button
                disabled={disabled || !isDirty}
                onClick={onReset}
                type='button'
                variant='outline'
              >
                Revert selection
              </Button>
            ) : null}
            <Button disabled={disabled || isSubmitting} onClick={onSubmit} type='button'>
              <Save className='mr-2 h-4 w-4' />
              Apply service mode
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
