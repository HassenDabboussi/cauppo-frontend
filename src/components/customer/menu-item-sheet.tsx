import { Loader2, ShoppingCart } from 'lucide-react'

import type { SessionParticipationMode } from '@/contracts/rest/menu.contract'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useGetMenuItemQuery } from '@/services/api/table-api'

type MenuItemSheetProps = {
  menuId: string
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
  menuId,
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

  return (
    <Sheet onOpenChange={onOpenChange} open={Boolean(selectedItemId)}>
      <SheetContent className='overflow-y-auto p-0' side='bottom'>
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
                <img
                  alt={data.name}
                  className='h-full w-full object-cover'
                  src={data.imageUrl}
                />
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
                    <h2 className='text-base font-semibold text-neutral-dark'>
                      {data.name}
                    </h2>
                    {data.hasPromotion ? (
                      <Badge className='border-0 bg-accent/20 text-[10px] text-accent'>
                        Promo
                      </Badge>
                    ) : null}
                  </div>
                  <p className='mt-1 text-xs text-neutral-500'>{data.categoryName}</p>
                </div>
                <span className='shrink-0 text-base font-bold text-primary'>
                  {formatPrice(data.promotionalPrice ?? data.price)}
                </span>
              </div>

              {data.description ? (
                <p className='text-sm leading-relaxed text-neutral-500'>
                  {data.description}
                </p>
              ) : null}

              {!data.isAvailable ? (
                <Alert>
                  <AlertDescription className='text-xs text-neutral-500'>
                    This item is currently unavailable.
                  </AlertDescription>
                </Alert>
              ) : null}

              <Button className='mt-2 h-12 w-full gap-2' disabled type='button'>
                {isBrowseOnly ? (
                  <Loader2 aria-hidden='true' className='size-4' />
                ) : (
                  <ShoppingCart aria-hidden='true' className='size-4' />
                )}
                {isBrowseOnly ? 'Ordering Coming Soon' : 'Ordering Opens Next Sprint'}
              </Button>
              <p className='text-center text-xs text-neutral-400'>
                {isBrowseOnly
                  ? 'Order submission is not available in browse-only mode.'
                  : 'Sprint 8 keeps menu browsing read-only while checkout remains deferred.'}
              </p>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}