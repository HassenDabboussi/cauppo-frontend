import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  Ban,
  CalendarX2,
  LockKeyhole,
  PauseCircle,
  PlayCircle,
} from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

export type PromotionWarningState =
  | 'activation'
  | 'deactivation'
  | 'expired'
  | 'duplicate-code'
  | 'invalid-range'
  | 'immutable-field'

type PromotionErrorStateProps = {
  className?: string
  description?: string
  presentation?: 'alert' | 'inline'
  state: PromotionWarningState
}

type PromotionErrorStateCopy = {
  className: string
  description: string
  icon: LucideIcon
  title: string
}

export function getPromotionErrorStateCopy(state: PromotionWarningState): PromotionErrorStateCopy {
  switch (state) {
    case 'activation':
      return {
        className: 'border-primary/15 bg-primary/5 text-primary',
        description:
          'Activation affects only future order calculations, and expired campaigns stay blocked from going live.',
        icon: PlayCircle,
        title: 'Activation guard',
      }
    case 'deactivation':
      return {
        className: 'border-amber-200 bg-amber-50 text-amber-900',
        description:
          'Deactivation affects only future pricing evaluations once live wiring is added. Existing orders are not repriced.',
        icon: PauseCircle,
        title: 'Deactivation preview',
      }
    case 'expired':
      return {
        className: 'border-red-200 bg-red-50 text-red-800',
        description:
          'This promotion has passed its end date and should remain visible only as an explicit expired record.',
        icon: CalendarX2,
        title: 'Expired promotion',
      }
    case 'duplicate-code':
      return {
        className: 'border-red-200 bg-red-50 text-red-800',
        description:
          'The promo code already exists in this restaurant slice. Keep codes unique before live persistence is enabled.',
        icon: Ban,
        title: 'Duplicate promo code',
      }
    case 'invalid-range':
      return {
        className: 'border-red-200 bg-red-50 text-red-800',
        description:
          'The date window is invalid. End date must be later than start date before the promotion can be saved or activated.',
        icon: AlertTriangle,
        title: 'Invalid date range',
      }
    case 'immutable-field':
      return {
        className: 'border-neutral-200 bg-neutral-50 text-neutral-700',
        description:
          'Application type, discount type, and scope are treated as immutable after creation in this workspace.',
        icon: LockKeyhole,
        title: 'Immutable fields',
      }
  }
}

export function PromotionErrorState({
  className,
  description,
  presentation = 'alert',
  state,
}: PromotionErrorStateProps) {
  const copy = getPromotionErrorStateCopy(state)
  const Icon = copy.icon

  if (presentation === 'inline') {
    return (
      <div
        className={cn(
          'flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed',
          copy.className,
          className,
        )}
      >
        <Icon aria-hidden='true' className='mt-0.5 h-3.5 w-3.5 shrink-0' />
        <div className='space-y-0.5'>
          <p className='font-semibold'>{copy.title}</p>
          <p>{description ?? copy.description}</p>
        </div>
      </div>
    )
  }

  return (
    <Alert className={cn(copy.className, className)}>
      <Icon aria-hidden='true' className='h-4 w-4' />
      <AlertTitle>{copy.title}</AlertTitle>
      <AlertDescription>{description ?? copy.description}</AlertDescription>
    </Alert>
  )
}