import { PencilLine, ShieldCheck, ShieldMinus, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { ManagerStaffMember } from '@/contracts/rest/manager-staff.contract'

type StaffRosterTableProps = {
  deletingStaffId?: string | null
  members: ReadonlyArray<ManagerStaffMember>
  onEdit?: (member: ManagerStaffMember) => void
  onRemove?: (member: ManagerStaffMember) => void
  onToggleStatus?: (member: ManagerStaffMember) => void
  statusUpdatingStaffId?: string | null
  title: string
}

const roleLabels: Record<ManagerStaffMember['role'], string> = {
  CASHIER: 'Cashier',
  CHEF: 'Chef',
  WAITER: 'Waiter',
}

const statusLabels: Record<ManagerStaffMember['status'], string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  PENDING: 'Pending',
}

const statusClassNames: Record<ManagerStaffMember['status'], string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  INACTIVE: 'border-amber-200 bg-amber-50 text-amber-900',
  PENDING: 'border-blue-200 bg-blue-50 text-blue-800',
}

const formatDate = (value: string | null | undefined) => {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '-'
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function StaffRosterTable({
  deletingStaffId = null,
  members,
  onEdit,
  onRemove,
  onToggleStatus,
  statusUpdatingStaffId = null,
  title,
}: StaffRosterTableProps) {
  if (members.length === 0) {
    return (
      <div className='rounded-2xl border border-dashed border-neutral-300 bg-background/70 p-6 text-sm text-neutral-600'>
        No roster rows match the current filters.
      </div>
    )
  }

  return (
    <div className='overflow-x-auto'>
      <table className='min-w-full text-sm'>
        <caption className='sr-only'>{title}</caption>
        <thead>
          <tr className='border-b border-border text-left text-xs uppercase tracking-wide text-neutral-500'>
            <th className='px-3 py-3 font-medium'>Staff</th>
            <th className='px-3 py-3 font-medium'>Role</th>
            <th className='px-3 py-3 font-medium'>Status</th>
            <th className='px-3 py-3 font-medium'>Hire date</th>
            <th className='px-3 py-3 font-medium'>Last login</th>
            <th className='px-3 py-3 font-medium text-right'>Actions</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => {
            const canMutateAssignment = member.status !== 'PENDING' && Boolean(member.userId)
            const isStatusUpdating = statusUpdatingStaffId === member.id
            const isDeleting = deletingStaffId === member.id

            return (
              <tr className='border-b border-border/70 align-top' key={member.id}>
                <td className='px-3 py-4'>
                  <div className='space-y-1'>
                    <p className='font-medium text-neutral-dark'>{member.name}</p>
                    <p className='text-neutral-500'>{member.email}</p>
                    {member.invitation?.status === 'PENDING' ? (
                      <p className='text-xs text-neutral-500'>Pending invite still awaiting acceptance.</p>
                    ) : null}
                  </div>
                </td>
                <td className='px-3 py-4 text-neutral-700'>{roleLabels[member.role]}</td>
                <td className='px-3 py-4'>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${statusClassNames[member.status]}`}
                  >
                    {statusLabels[member.status]}
                  </span>
                </td>
                <td className='px-3 py-4 text-neutral-700'>{formatDate(member.hireDate)}</td>
                <td className='px-3 py-4 text-neutral-700'>{formatDate(member.lastLoginAt)}</td>
                <td className='px-3 py-4'>
                  <div className='flex justify-end gap-2'>
                    <Button
                      disabled={!canMutateAssignment}
                      onClick={() => onEdit?.(member)}
                      size='icon'
                      type='button'
                      variant='outline'
                    >
                      <PencilLine className='h-4 w-4' aria-hidden='true' />
                      <span className='sr-only'>Edit {member.name}</span>
                    </Button>
                    <Button
                      disabled={!canMutateAssignment || isStatusUpdating}
                      onClick={() => onToggleStatus?.(member)}
                      size='icon'
                      type='button'
                      variant='outline'
                    >
                      {member.isActive ? (
                        <ShieldMinus className='h-4 w-4' aria-hidden='true' />
                      ) : (
                        <ShieldCheck className='h-4 w-4' aria-hidden='true' />
                      )}
                      <span className='sr-only'>
                        {member.isActive ? `Deactivate ${member.name}` : `Reactivate ${member.name}`}
                      </span>
                    </Button>
                    <Button
                      disabled={!canMutateAssignment || isDeleting}
                      onClick={() => onRemove?.(member)}
                      size='icon'
                      type='button'
                      variant='outline'
                    >
                      <Trash2 className='h-4 w-4' aria-hidden='true' />
                      <span className='sr-only'>Remove {member.name}</span>
                    </Button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
