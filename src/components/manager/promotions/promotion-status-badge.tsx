import { AlertTriangle, CheckCircle2, PauseCircle } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type PromotionWorkspaceStatus = 'active' | 'inactive' | 'expired'

type PromotionStatusBadgeProps = {
  className?: string
  status: PromotionWorkspaceStatus
}

function getStatusConfig(status: PromotionWorkspaceStatus) {
  if (status === 'active') {
    return {
      className: 'border-primary/20 bg-primary/10 text-primary',
      icon: CheckCircle2,
      label: 'Active',
    }
  }

  if (status === 'inactive') {
    return {
      className: 'border-amber-200 bg-amber-50 text-amber-800',
      icon: PauseCircle,
      label: 'Inactive',
    }
  }

  return {
    className: 'border-red-200 bg-red-50 text-red-700',
    icon: AlertTriangle,
    label: 'Expired',
  }
}

export function PromotionStatusBadge({ className, status }: PromotionStatusBadgeProps) {
  const config = getStatusConfig(status)
  const Icon = config.icon

  return (
    <Badge className={cn('w-fit gap-1.5', config.className, className)} variant='outline'>
      <Icon aria-hidden='true' className='h-3.5 w-3.5' />
      {config.label}
    </Badge>
  )
}
