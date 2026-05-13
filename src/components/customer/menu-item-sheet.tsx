import { Minus, Plus, ShoppingCart } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import type { SessionParticipationMode } from '@/contracts/rest/menu.contract'
import { useGetMenuItemQuery } from '@/services/api/table-api'

export type DraftCartItem = {
  imageUrl: string | null
  itemPrice: number
  menuItemId: string
  name: string
  notes: string | null
  quantity: number
  selectedExtras: ReadonlyArray<{
    id: string
    name: string
    price: number
  }>
}

type MenuItemSheetProps = {
  canOrder: boolean
  menuId: string
  onAddToCart: (item: DraftCartItem) => Promise<void>
  onOpenChange: (open: boolean) => void
  selectedItemId: string | null
  sessionMode: SessionParticipationMode | null
}

function formatPrice(value: number | null | undefined) {
  if (typeof value !== 'number') {
    return '--'
  }

  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

export function MenuItemSheet({
  canOrder,
  menuId,
  onAddToCart,
  onOpenChange,
  selectedItemId,
  sessionMode,
}: MenuItemSheetProps) {
  const { data, error, isError, isFetching, isLoading } = useGetMenuItemQuery(
    {
      itemId: selectedItemId ?? '',
      menuId,
    },
    {
      skip: !selectedItemId,
    },
  )

  const isBrowseOnly = sessionMode === 'BROWSE_ONLY'
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')
  const [selectedExtraIds, setSelectedExtraIds] = useState<ReadonlyArray<string>>([])

  useEffect(() => {
    if (!data) {
      return
    }

    setQuantity(1)
    setNotes('')
    setSelectedExtraIds([])
  }, [data])

  const selectedExtras = useMemo(() => {
    if (!data) {
      return []
    }

    return data.extras.filter((extra) => selectedExtraIds.includes(extra.id))
  }, [data, selectedExtraIds])

  const extrasTotal = selectedExtras.reduce((sum, extra) => sum + extra.price, 0)
  const lineTotal = data ? (data.price + extrasTotal) * quantity : null

  const handleExtraChange = (extraId: string, checked: boolean | 'indeterminate') => {
    if (checked !== true) {
      setSelectedExtraIds((current) => current.filter((id) => id !== extraId))
      return
    }

    setSelectedExtraIds((current) => (current.includes(extraId) ? current : [...current, extraId]))
  }

  const handleAddToCart = async () => {
    if (!data || !canOrder || !data.isAvailable) {
      return
    }

    const trimmedNotes = notes.trim()

    await onAddToCart({
      imageUrl: data.imageUrl ?? null,
      itemPrice: data.price,
      menuItemId: data.id,
      name: data.name,
      notes: trimmedNotes ? trimmedNotes : null,
      quantity,
      selectedExtras: selectedExtras.map((extra) => ({
        id: extra.id,
        name: extra.name,
        price: extra.price,
      })),
    })
    onOpenChange(false)
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={Boolean(selectedItemId)}>
      <DialogContent className='max-h-[90vh] overflow-y-auto p-0'>
        <DialogTitle className='sr-only'>{data?.name ?? 'Menu item details'}</DialogTitle>
        <DialogDescription className='sr-only'>
          Review the selected menu item, choose extras, set quantity, and add notes before adding it
          to your cart.
        </DialogDescription>
        {isLoading || isFetching ? (
          <div className='space-y-4'>
            <Skeleton className='aspect-video w-full rounded-none' />
            <div className='space-y-3 px-4 pb-8'>
              <Skeleton className='h-6 w-3/5' />
              <Skeleton className='h-4 w-full' />
              <Skeleton className='h-4 w-4/5' />
              <Skeleton className='h-12 w-full rounded-xl' />
            </div>
          </div>
        ) : null}

        {isError ? (
          <div className='px-4 pb-8 pt-6'>
            <Alert variant='destructive'>
              <AlertDescription>
                {typeof error === 'object' && error && 'message' in error
                  ? String(error.message)
                  : 'This item could not be loaded right now.'}
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {data ? (
          <div>
            <div className='aspect-video overflow-hidden bg-neutral-100'>
              {data.imageUrl ? (
                <img alt={data.name} className='h-full w-full object-cover' src={data.imageUrl} />
              ) : (
                <div className='flex h-full w-full items-center justify-center text-sm text-neutral-400'>
                  No preview image
                </div>
              )}
            </div>
            <div className='space-y-3 px-4 pb-8 pt-4'>
              <div className='flex items-start justify-between gap-3'>
                <div>
                  <div className='flex flex-wrap items-center gap-2'>
                    <h2 className='text-base font-semibold text-neutral-dark'>{data.name}</h2>
                    {data.hasPromotion ? (
                      <Badge className='border-0 bg-accent/20 text-[10px] text-accent'>Promo</Badge>
                    ) : null}
                  </div>
                  <p className='mt-1 text-xs text-neutral-500'>{data.categoryName}</p>
                </div>
                <span className='shrink-0 text-base font-bold text-primary'>
                  {formatPrice(data.promotionalPrice ?? data.price)}
                </span>
              </div>

              {data.description ? (
                <p className='text-sm leading-relaxed text-neutral-500'>{data.description}</p>
              ) : null}

              {!data.isAvailable ? (
                <Alert>
                  <AlertDescription className='text-xs text-neutral-500'>
                    This item is currently unavailable.
                  </AlertDescription>
                </Alert>
              ) : null}

              {data.extras.length > 0 ? (
                <div className='space-y-2'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='text-sm font-medium text-neutral-dark'>Customize your order</p>
                    <p className='text-xs text-neutral-500'>Optional</p>
                  </div>
                  <div className='space-y-2'>
                    {data.extras.map((extra) => {
                      const checked = selectedExtraIds.includes(extra.id)

                      return (
                        <div
                          className='flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-neutral-200 px-3 py-2'
                          key={extra.id}
                        >
                          <div className='flex items-center gap-3'>
                            <Checkbox
                              aria-label={`Add ${extra.name}`}
                              checked={checked}
                              onCheckedChange={(value) => handleExtraChange(extra.id, value)}
                            />
                            <div>
                              <p className='text-sm font-medium text-neutral-dark'>{extra.name}</p>
                              <p className='text-xs text-neutral-500'>
                                +{formatPrice(extra.price)}
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : null}

              <div className='space-y-2'>
                <Label
                  className='text-sm font-medium text-neutral-dark'
                  htmlFor='customer-item-notes'
                >
                  Notes
                </Label>
                <Textarea
                  id='customer-item-notes'
                  maxLength={200}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder='Add a note for the kitchen or service team'
                  value={notes}
                />
              </div>

              <div className='space-y-2'>
                <p className='text-sm font-medium text-neutral-dark'>Quantity</p>
                <div className='flex items-center justify-between rounded-2xl border border-neutral-200 px-3 py-2'>
                  <Button
                    aria-label={`Decrease ${data.name}`}
                    className='size-10 rounded-full'
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                    size='icon'
                    type='button'
                    variant='outline'
                  >
                    <Minus aria-hidden='true' className='size-4' />
                  </Button>
                  <span className='text-base font-semibold text-neutral-dark'>{quantity}</span>
                  <Button
                    aria-label={`Increase ${data.name}`}
                    className='size-10 rounded-full'
                    disabled={quantity >= 10}
                    onClick={() => setQuantity((current) => Math.min(10, current + 1))}
                    size='icon'
                    type='button'
                    variant='outline'
                  >
                    <Plus aria-hidden='true' className='size-4' />
                  </Button>
                </div>
              </div>

              <div className='rounded-2xl border border-neutral-200 bg-neutral-50 px-3 py-3'>
                <div className='flex items-center justify-between gap-3 text-sm'>
                  <span className='text-neutral-500'>Current selection</span>
                  <span className='font-semibold text-primary'>
                    {lineTotal === null ? '--' : formatPrice(lineTotal)}
                  </span>
                </div>
                {selectedExtras.length > 0 ? (
                  <p className='mt-1 text-xs text-neutral-500'>
                    {selectedExtras.length} extra{selectedExtras.length === 1 ? '' : 's'} selected
                  </p>
                ) : null}
              </div>

              <Button
                className='mt-2 h-12 w-full gap-2'
                disabled={!data.isAvailable || !canOrder}
                onClick={() => void handleAddToCart()}
                type='button'
              >
                <ShoppingCart aria-hidden='true' className='size-4' />
                Add to cart
              </Button>
              {!canOrder ? (
                <p className='text-center text-xs text-neutral-400'>
                  {isBrowseOnly
                    ? 'Browse-only participation stays read-only until you join in an ordering mode.'
                    : 'You can only add to cart once your session role allows ordering.'}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
