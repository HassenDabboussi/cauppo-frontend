import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { formatCurrency } from '@/lib/currency'

import type { MenuWorkspaceItem } from './menu-types'

type MenuItemRowProps = {
  item: MenuWorkspaceItem
  categoryName: string
  extraNames: ReadonlyArray<string>
  onEdit: (itemId: string) => void
  onDelete: (itemId: string) => void
  onToggleAvailability: (itemId: string, nextValue: boolean) => void
}

function getPublishBadgeClass(state: MenuWorkspaceItem['publishState']) {
  switch (state) {
    case 'queued':
      return 'border-amber-200 bg-amber-50 text-amber-900'
    case 'draft':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    default:
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }
}

function getPublishMessage(state: MenuWorkspaceItem['publishState']) {
  switch (state) {
    case 'queued':
      return 'Guests may still see the last published version until you complete an explicit refresh.'
    case 'draft':
      return 'This item was just created and is still marked as waiting for publish refresh.'
    default:
      return 'This version is treated as the current published baseline in the manager workspace.'
  }
}

export function MenuItemRow({
  item,
  categoryName,
  extraNames,
  onDelete,
  onEdit,
  onToggleAvailability,
}: MenuItemRowProps) {
  return (
    <Card className='overflow-hidden border-neutral-200 bg-surface shadow-sm'>
      <div className='relative h-32 border-b border-neutral-200 bg-[linear-gradient(135deg,rgba(107,123,60,0.14),rgba(201,162,39,0.08),rgba(255,255,255,1))]'>
        <div className='flex h-full items-end justify-between p-4'>
          <Badge className='border-surface/70 bg-surface/90 text-neutral-dark' variant='outline'>
            {item.hasImage ? item.imageLabel : 'Image placeholder'}
          </Badge>
          {!item.isAvailable ? (
            <Badge className='border-red-200 bg-red-50 text-red-700' variant='outline'>
              Unavailable
            </Badge>
          ) : null}
        </div>
      </div>
      <CardContent className='space-y-4 p-5'>
        <div className='space-y-2'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <h2 className='text-lg font-semibold text-neutral-dark'>{item.name}</h2>
              <p className='mt-1 text-sm text-neutral-500'>{categoryName}</p>
            </div>
            <div className='flex items-center gap-2'>
              <Badge className={getPublishBadgeClass(item.publishState)} variant='outline'>
                {item.publishState === 'queued' ? 'Queued' : item.publishState}
              </Badge>
              <div className='flex items-center gap-2'>
                <Button
                  aria-label={`Edit ${item.name}`}
                  onClick={() => onEdit(item.id)}
                  type='button'
                  variant='outline'
                >
                  Edit
                </Button>
                <Button
                  aria-label={`Delete ${item.name}`}
                  className='text-red-700 hover:bg-red-50 hover:text-red-700'
                  onClick={() => onDelete(item.id)}
                  type='button'
                  variant='ghost'
                >
                  Delete
                </Button>
              </div>
            </div>
          </div>
          <p className='text-sm font-medium text-neutral-dark'>{formatCurrency(item.price)}</p>
          <p className='text-sm leading-relaxed text-neutral-500'>{item.description}</p>
          <p className='text-xs leading-relaxed text-neutral-500'>
            {getPublishMessage(item.publishState)}
          </p>
        </div>

        <div className='flex flex-wrap gap-2'>
          {!item.hasImage ? (
            <Badge className='border-amber-200 bg-amber-50 text-amber-900' variant='outline'>
              Media missing
            </Badge>
          ) : null}
          {extraNames.length === 0 ? (
            <span className='rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-600'>
              No extras linked
            </span>
          ) : (
            extraNames.map((extraName) => (
              <Badge
                className='border-neutral-200 bg-background text-neutral-600'
                key={extraName}
                variant='outline'
              >
                {extraName}
              </Badge>
            ))
          )}
        </div>

        <div className='flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-background px-3 py-3'>
          <div>
            <p className='text-sm font-medium text-neutral-dark'>Availability</p>
            <p className='text-xs text-neutral-500'>
              Unavailable items remain visible in the manager shell with a held-from-ordering state.
            </p>
          </div>
          <Switch
            checked={item.isAvailable}
            onCheckedChange={(value) => onToggleAvailability(item.id, value)}
          />
        </div>
      </CardContent>
    </Card>
  )
}
