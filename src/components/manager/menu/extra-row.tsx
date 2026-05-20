import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TableCell, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/currency'

import type { MenuWorkspaceExtraSummary } from './menu-types'

type ExtraRowProps = {
  extra: MenuWorkspaceExtraSummary
  onEdit: (extraId: string) => void
  onDelete: (extraId: string) => void
}

function getPublishBadgeClass(state: MenuWorkspaceExtraSummary['publishState']) {
  switch (state) {
    case 'queued':
      return 'border-amber-200 bg-amber-50 text-amber-900'
    case 'draft':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    default:
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }
}

export function ExtraRow({ extra, onDelete, onEdit }: ExtraRowProps) {
  const isDeleteBlocked = extra.linkedItemCount > 0

  return (
    <TableRow>
      <TableCell>
        <div className='space-y-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='font-medium text-neutral-dark'>{extra.name}</span>
            {!extra.isAvailable ? (
              <Badge
                className='border-neutral-300 bg-neutral-100 text-neutral-600'
                variant='outline'
              >
                Hidden
              </Badge>
            ) : null}
          </div>
          {isDeleteBlocked ? (
            <p className='text-xs leading-relaxed text-amber-700'>
              Delete blocked until the linked items are updated.
            </p>
          ) : null}
        </div>
      </TableCell>
      <TableCell className='font-medium text-neutral-dark'>{formatCurrency(extra.price)}</TableCell>
      <TableCell>
        <span className='rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-600'>
          {extra.linkedItemCount} linked item{extra.linkedItemCount === 1 ? '' : 's'}
        </span>
      </TableCell>
      <TableCell>
        <Badge className={getPublishBadgeClass(extra.publishState)} variant='outline'>
          {extra.publishState === 'queued' ? 'Queued' : extra.publishState}
        </Badge>
      </TableCell>
      <TableCell className='text-right'>
        <div className='flex justify-end gap-2'>
          <Button
            aria-label={`Edit ${extra.name}`}
            onClick={() => onEdit(extra.id)}
            type='button'
            variant='outline'
          >
            Edit
          </Button>
          <Button
            aria-label={`Delete ${extra.name}`}
            className='text-red-700 hover:bg-red-50 hover:text-red-700'
            onClick={() => onDelete(extra.id)}
            type='button'
            variant='ghost'
          >
            Delete
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
