import { AlertTriangle, CalendarRange } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export type AnalyticsErrorTone = 'invalid-range' | 'partial-data'

type AnalyticsErrorStateProps = {
  action?: {
    label: string
    onClick: () => void
  }
  description: string
  title: string
  tone: AnalyticsErrorTone
}

const toneStyles: Record<AnalyticsErrorTone, string> = {
  'invalid-range': 'border-red-200 bg-red-50 text-red-950 [&>svg]:text-red-700',
  'partial-data': 'border-amber-200 bg-amber-50 text-amber-950 [&>svg]:text-amber-700',
}

export function AnalyticsErrorState({
  action,
  description,
  title,
  tone,
}: AnalyticsErrorStateProps) {
  const Icon = tone === 'invalid-range' ? CalendarRange : AlertTriangle

  return (
    <Alert className={toneStyles[tone]}>
      <Icon className='h-4 w-4' />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <span>{description}</span>
        {action ? (
          <Button
            className='border-current/20 bg-white/80 hover:bg-white'
            onClick={action.onClick}
            type='button'
            variant='outline'
          >
            {action.label}
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
