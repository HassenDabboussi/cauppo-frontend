import { AlertTriangle, PauseCircle, RefreshCw, type LucideIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

type SettingsErrorStateTone = 'conflict' | 'degraded' | 'inactive'

type SettingsErrorStateProps = {
  actionLabel?: string
  description: string
  onAction?: () => void
  title: string
  tone: SettingsErrorStateTone
}

const toneStyles: Record<
  SettingsErrorStateTone,
  {
    className: string
    icon: LucideIcon
  }
> = {
  conflict: {
    className: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: AlertTriangle,
  },
  degraded: {
    className: 'border-red-200 bg-red-50 text-red-900',
    icon: RefreshCw,
  },
  inactive: {
    className: 'border-neutral-300 bg-neutral-100 text-neutral-800',
    icon: PauseCircle,
  },
}

export function SettingsErrorState({
  actionLabel,
  description,
  onAction,
  title,
  tone,
}: SettingsErrorStateProps) {
  const Icon = toneStyles[tone].icon

  return (
    <Alert className={toneStyles[tone].className}>
      <Icon className='h-4 w-4' />
      <div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
        <div className='space-y-1'>
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>{description}</AlertDescription>
        </div>

        {actionLabel && onAction ? (
          <Button className='shrink-0' onClick={onAction} size='sm' type='button' variant='outline'>
            {actionLabel}
          </Button>
        ) : null}
      </div>
    </Alert>
  )
}
