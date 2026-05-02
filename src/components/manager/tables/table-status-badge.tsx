import { Badge } from '@/components/ui/badge'
import type { TableWorkspaceRecord } from '@/components/manager/tables/table-workspace-types'

type TableStatusBadgeProps = {
  table: TableWorkspaceRecord
}

export function TableStatusBadge({ table }: TableStatusBadgeProps) {
  const badge = table.currentOrderId
    ? {
        className: 'border-sky-200 bg-sky-50 text-sky-700',
        label: 'Occupied',
      }
    : !table.isActive
      ? {
          className: 'border-neutral-200 bg-neutral-100 text-neutral-600',
          label: 'Inactive',
        }
      : {
          className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
          label: 'Active',
        }

  return (
    <span aria-live='polite' role='status'>
      <Badge className={badge.className} variant='outline'>
        {badge.label}
      </Badge>
    </span>
  )
}
