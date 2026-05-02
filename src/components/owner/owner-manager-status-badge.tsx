import { Badge } from '@/components/ui/badge'
import type { OwnerInvitationStatus, OwnerManagerStatus } from '@/contracts/rest/owner.contract'

type OwnerManagerStatusBadgeProps = {
  status: OwnerInvitationStatus | OwnerManagerStatus
}

const statusStyles: Record<OwnerInvitationStatus | OwnerManagerStatus, string> = {
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  CANCELLED: 'border-neutral-300 bg-neutral-100 text-neutral-700',
  DECLINED: 'border-red-200 bg-red-50 text-red-700',
  EXPIRED: 'border-destructive/20 bg-destructive/10 text-destructive',
  INACTIVE: 'border-amber-200 bg-amber-50 text-amber-800',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
}

const statusLabels: Record<OwnerInvitationStatus | OwnerManagerStatus, string> = {
  ACCEPTED: 'Accepted',
  ACTIVE: 'Active',
  CANCELLED: 'Cancelled',
  DECLINED: 'Declined',
  EXPIRED: 'Expired',
  INACTIVE: 'Inactive',
  PENDING: 'Pending',
}

export function OwnerManagerStatusBadge({ status }: OwnerManagerStatusBadgeProps) {
  return (
    <Badge className={statusStyles[status]} variant='outline'>
      {statusLabels[status]}
    </Badge>
  )
}
