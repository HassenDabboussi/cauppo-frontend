import { CalendarRange } from 'lucide-react'

import type { AnalyticsPeriod } from '@/contracts/rest/manager-analytics.contract'
import type { DateRangeValidationErrors } from '@/lib/date-range'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

const periodOptions: ReadonlyArray<{ label: string; value: AnalyticsPeriod }> = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'This Year', value: 'year' },
]

type AnalyticsPeriodToolbarProps = {
  customRangeFieldErrors: DateRangeValidationErrors
  customRangeSummary?: string | null
  customRangeValidationMessage?: string | null
  customRangeDraft: {
    endDate: string
    startDate: string
  }
  isCustomRangeApplied: boolean
  isCustomRangeOpen: boolean
  onApplyCustomRange: () => void
  onCustomRangeChange: (field: 'startDate' | 'endDate', value: string) => void
  onCustomRangeOpenChange: (nextOpen: boolean) => void
  onPeriodChange: (period: AnalyticsPeriod) => void
  onResetCustomRange: () => void
  period: AnalyticsPeriod
}

export function AnalyticsPeriodToolbar({
  customRangeFieldErrors,
  customRangeSummary,
  customRangeValidationMessage,
  customRangeDraft,
  isCustomRangeApplied,
  isCustomRangeOpen,
  onApplyCustomRange,
  onCustomRangeChange,
  onCustomRangeOpenChange,
  onPeriodChange,
  onResetCustomRange,
  period,
}: AnalyticsPeriodToolbarProps) {
  const hasFormError = Boolean(customRangeFieldErrors.form)

  return (
    <div className='space-y-4'>
      <div className='flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between'>
        <div className='hidden xl:block'>
          <Tabs onValueChange={(value) => onPeriodChange(value as AnalyticsPeriod)} value={period}>
            <TabsList className='h-11 rounded-full bg-surface/90 p-1 shadow-sm'>
              {periodOptions.map((option) => (
                <TabsTrigger
                  className='rounded-full px-4 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground'
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <div className='grid gap-3 md:grid-cols-[minmax(0,16rem)_auto] xl:hidden'>
          <Select
            onValueChange={(value) => onPeriodChange(value as AnalyticsPeriod)}
            value={period}
          >
            <SelectTrigger className='h-11 rounded-full bg-surface'>
              <SelectValue placeholder='Select a period' />
            </SelectTrigger>
            <SelectContent>
              {periodOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            className='h-11 gap-2 rounded-full border-neutral-200 bg-surface text-neutral-dark'
            onClick={() => onCustomRangeOpenChange(!isCustomRangeOpen)}
            type='button'
            variant='outline'
          >
            <CalendarRange className='h-4 w-4' />
            Custom range
          </Button>
        </div>

        <div className='hidden xl:flex xl:items-center xl:gap-3'>
          <Button
            className='h-11 gap-2 rounded-full border-neutral-200 bg-surface text-neutral-dark'
            onClick={() => onCustomRangeOpenChange(!isCustomRangeOpen)}
            type='button'
            variant='outline'
          >
            <CalendarRange className='h-4 w-4' />
            Custom range
          </Button>
        </div>
      </div>

      {isCustomRangeOpen ? (
        <div className='rounded-3xl border border-primary/10 bg-primary/4 p-4 shadow-sm'>
          <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'>
            <div className='space-y-2'>
              <Label htmlFor='manager-analytics-start-date'>Start date</Label>
              <Input
                aria-describedby={
                  customRangeFieldErrors.startDate
                    ? 'manager-analytics-start-date-error'
                    : undefined
                }
                aria-invalid={Boolean(customRangeFieldErrors.startDate) || hasFormError}
                id='manager-analytics-start-date'
                onChange={(event) => onCustomRangeChange('startDate', event.target.value)}
                type='date'
                value={customRangeDraft.startDate}
              />
              {customRangeFieldErrors.startDate ? (
                <p className='text-xs text-red-700' id='manager-analytics-start-date-error'>
                  {customRangeFieldErrors.startDate}
                </p>
              ) : null}
            </div>
            <div className='space-y-2'>
              <Label htmlFor='manager-analytics-end-date'>End date</Label>
              <Input
                aria-describedby={
                  customRangeFieldErrors.endDate ? 'manager-analytics-end-date-error' : undefined
                }
                aria-invalid={Boolean(customRangeFieldErrors.endDate) || hasFormError}
                id='manager-analytics-end-date'
                onChange={(event) => onCustomRangeChange('endDate', event.target.value)}
                type='date'
                value={customRangeDraft.endDate}
              />
              {customRangeFieldErrors.endDate ? (
                <p className='text-xs text-red-700' id='manager-analytics-end-date-error'>
                  {customRangeFieldErrors.endDate}
                </p>
              ) : null}
            </div>
          </div>

          <div className='mt-4 flex flex-wrap gap-2'>
            <Button className='rounded-full' onClick={onApplyCustomRange} type='button'>
              Apply range
            </Button>
            <Button
              className='rounded-full border-neutral-200 bg-surface text-neutral-dark'
              onClick={onResetCustomRange}
              type='button'
              variant='outline'
            >
              Use preset periods
            </Button>
          </div>

          {customRangeValidationMessage ? (
            <Alert className='mt-4 border-red-200 bg-red-50 text-red-950 [&>svg]:text-red-700'>
              <CalendarRange className='h-4 w-4' />
              <AlertTitle>Custom range needs attention</AlertTitle>
              <AlertDescription>{customRangeValidationMessage}</AlertDescription>
            </Alert>
          ) : isCustomRangeApplied ? (
            <Alert className='mt-4 border-primary/15 bg-background/80 text-neutral-dark [&>svg]:text-primary'>
              <CalendarRange className='h-4 w-4' />
              <AlertTitle>Custom range is active</AlertTitle>
              <AlertDescription>
                {customRangeSummary
                  ? `Showing historical analytics for ${customRangeSummary}.`
                  : 'Showing historical analytics for the selected custom range.'}
              </AlertDescription>
            </Alert>
          ) : (
            <Alert className='mt-4 border-primary/15 bg-background/80 text-neutral-dark [&>svg]:text-primary'>
              <CalendarRange className='h-4 w-4' />
              <AlertTitle>Custom range controls are in place</AlertTitle>
              <AlertDescription>
                Switch between preset periods or apply a custom start and end date before the
                analytics route redraws its charts and summary cards.
              </AlertDescription>
            </Alert>
          )}
        </div>
      ) : null}
    </div>
  )
}
