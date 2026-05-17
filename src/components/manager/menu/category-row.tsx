import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type { MenuWorkspaceCategorySummary } from './menu-types'

type CategoryRowProps = {
  category: MenuWorkspaceCategorySummary
  isSelected: boolean
  onSelect: (categoryId: string) => void
  onEdit: (categoryId: string) => void
  onDelete: (categoryId: string) => void
}

function getPublishBadgeClass(state: MenuWorkspaceCategorySummary['publishState']) {
  switch (state) {
    case 'queued':
      return 'border-amber-200 bg-amber-50 text-amber-900'
    case 'draft':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    default:
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }
}

export function CategoryRow({
  category,
  isSelected,
  onDelete,
  onEdit,
  onSelect,
}: CategoryRowProps) {
  const isDeleteBlocked = category.itemCount > 0

  return (
    <div
      className={cn(
        'rounded-2xl border px-3 py-3 transition-colors duration-150',
        isSelected
          ? 'border-primary/30 bg-primary/10'
          : 'border-transparent bg-background hover:border-neutral-200 hover:bg-neutral-50',
      )}
    >
      <div className='flex items-start gap-3'>
        <button
          className='min-w-0 flex-1 text-left focus-visible:outline-none'
          onClick={() => onSelect(category.id)}
          type='button'
        >
          <div className='flex flex-wrap items-center gap-2'>
            <p className='truncate text-sm font-semibold text-neutral-dark'>{category.name}</p>
            {!category.isActive ? (
              <Badge
                className='border-neutral-300 bg-neutral-100 text-neutral-600'
                variant='outline'
              >
                Hidden
              </Badge>
            ) : null}
            {category.itemCount === 0 ? (
              <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                Empty category
              </Badge>
            ) : null}
          </div>
          <p className='mt-1 line-clamp-2 text-xs leading-relaxed text-neutral-500'>
            {category.description}
          </p>
        </button>

        <div className='flex shrink-0 items-center gap-2'>
          <Button
            aria-label={`Edit ${category.name}`}
            onClick={() => onEdit(category.id)}
            type='button'
            variant='outline'
          >
            Edit
          </Button>
          <Button
            aria-label={`Delete ${category.name}`}
            className='text-red-700 hover:bg-red-50 hover:text-red-700'
            onClick={() => onDelete(category.id)}
            type='button'
            variant='ghost'
          >
            Delete
          </Button>
        </div>
      </div>

      <div className='mt-3 flex flex-wrap items-center gap-2'>
        <span className='rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-600'>
          {category.itemCount} item{category.itemCount === 1 ? '' : 's'}
        </span>
        <Badge className={getPublishBadgeClass(category.publishState)} variant='outline'>
          {category.publishState === 'queued' ? 'Publish queued' : category.publishState}
        </Badge>
      </div>

      {isDeleteBlocked ? (
        <p className='mt-2 text-xs leading-relaxed text-amber-700'>
          Delete stays blocked until linked items move to another category.
        </p>
      ) : null}
    </div>
  )
}
