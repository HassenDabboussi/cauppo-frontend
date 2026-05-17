import { AlertTriangle, Lock, RotateCcw } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type OverviewErrorStateTone = 'forbidden' | 'partial-failure'

type OverviewErrorStateProps = {
  description: string
  title: string
  tone: OverviewErrorStateTone
  compact?: boolean
  action?: {
    label: string
    onClick: () => void
  }
}

const toneConfig: Record<
  OverviewErrorStateTone,
  {
    actionClassName: string
    icon: LucideIcon
    rootClassName: string
  }
> = {
  'partial-failure': {
    actionClassName: 'border-amber-200 bg-white text-amber-900 hover:bg-amber-50',
    icon: AlertTriangle,
    rootClassName: 'border-amber-200 bg-amber-50 text-amber-950 [&>svg]:text-amber-700',
  },
  forbidden: {
    actionClassName: 'border-red-200 bg-white text-red-700 hover:bg-red-50',
    icon: Lock,
    rootClassName: 'border-red-200 bg-red-50 text-red-900 [&>svg]:text-red-700',
  },
}

export function OverviewErrorState({
  description,
  title,
  tone,
  compact = false,
  action,
}: OverviewErrorStateProps) {
  const config = toneConfig[tone]
  const Icon = config.icon

  return (
    <Alert className={cn(config.rootClassName, compact && 'rounded-2xl')}>
      <Icon className='h-4 w-4' aria-hidden='true' />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <span>{description}</span>
        {action ? (
          <Button
            className={config.actionClassName}
            onClick={action.onClick}
            type='button'
            variant='outline'
          >
            <RotateCcw className='h-4 w-4' aria-hidden='true' />
            {action.label}
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
