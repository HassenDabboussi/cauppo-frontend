import { Badge } from '@/components/ui/badge'
import type { ManagerStaffInvitationStatus } from '@/contracts/rest/manager-staff.contract'
import type { InvitationStatus } from '@/contracts/rest/invitations.contract'

type StaffInvitationStatusBadgeProps = {
  status: InvitationStatus | ManagerStaffInvitationStatus
}

const statusClassNames: Record<InvitationStatus | ManagerStaffInvitationStatus, string> = {
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  CANCELLED: 'border-neutral-300 bg-neutral-100 text-neutral-700',
  DECLINED: 'border-red-200 bg-red-50 text-red-700',
  EXPIRED: 'border-amber-200 bg-amber-50 text-amber-900',
  PENDING: 'border-primary/20 bg-primary/10 text-primary',
}

const statusLabels: Record<InvitationStatus | ManagerStaffInvitationStatus, string> = {
  ACCEPTED: 'Accepted',
  CANCELLED: 'Cancelled',
  DECLINED: 'Declined',
  EXPIRED: 'Expired',
  PENDING: 'Pending',
}

export function StaffInvitationStatusBadge({ status }: StaffInvitationStatusBadgeProps) {
  return (
    <Badge className={statusClassNames[status]} variant='outline'>
      {statusLabels[status]}
    </Badge>
  )
}
