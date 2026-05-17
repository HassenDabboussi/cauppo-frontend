import { Search, Sparkles, X } from 'lucide-react'
import { useDeferredValue, useEffect, useState } from 'react'

import { MenuItemSheet } from '@/components/customer/menu-item-sheet'
import type { DraftCartItem } from '@/components/customer/menu-item-sheet'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type {
  GetMenuSuccessResponse,
  MenuItemSummary,
  MenuSearchResult,
  RestaurantServiceMode,
  SessionParticipationMode,
} from '@/contracts/rest/menu.contract'
import { cn } from '@/lib/utils'
import { useGetMenuQuery, useSearchMenuQuery } from '@/services/api/table-api'

type MenuBrowseProps = {
  canOrder: boolean
  cartItemCount: number
  cartTotal: number
  menuId: string
  onAddToCart: (item: DraftCartItem) => Promise<void>
  onOpenCart: () => void
  participantRole?: 'ORGANIZER' | 'PARTICIPANT' | null
  restaurantName: string
  serviceMode: RestaurantServiceMode
  sessionMode: SessionParticipationMode | null
}

type DisplayItem = {
  categoryName?: string
  description: string
  hasPromotion: boolean
  id: string
  imageUrl: string | null
  isAvailable: boolean
  name: string
  price: number
  promotionalPrice?: number | null
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

function flattenMenu(menu: GetMenuSuccessResponse | undefined) {
  return (menu?.categories ?? []).flatMap((category) =>
    category.items.map((item) => ({
      ...item,
      categoryName: category.name,
    })),
  )
}

function toDisplayItem(item: MenuItemSummary & { categoryName?: string }): DisplayItem {
  return {
    categoryName: item.categoryName,
    description: item.description,
    hasPromotion: Boolean(item.hasPromotion || item.promotion),
    id: item.id,
    imageUrl: item.imageUrl ?? null,
    isAvailable: item.isAvailable,
    name: item.name,
    price: item.price,
    promotionalPrice: item.promotionalPrice ?? null,
  }
}

function mergeSearchResult(
  result: MenuSearchResult,
  itemsById: Record<string, MenuItemSummary & { categoryName?: string }>,
) {
  const source = itemsById[result.id]

  if (source) {
    return toDisplayItem(source)
  }

  return {
    categoryName: result.categoryName,
    description: result.description,
    hasPromotion: false,
    id: result.id,
    imageUrl: result.imageUrl,
    isAvailable: result.isAvailable,
    name: result.name,
    price: result.price,
    promotionalPrice: null,
  }
}

function serviceModeLabel(value: RestaurantServiceMode) {
  return value === 'SELF_SERVICE' ? 'Self service' : 'Waiter service'
}

function sessionModeLabel(value: SessionParticipationMode | null) {
  if (value === 'SHARED_ORDER') {
    return 'Shared table order'
  }

  if (value === 'BROWSE_ONLY') {
    return 'Browse only'
  }

  return 'Menu browse'
}

export function MenuBrowse({
  canOrder,
  cartItemCount,
  cartTotal,
  menuId,
  onAddToCart,
  onOpenCart,
  participantRole,
  restaurantName,
  serviceMode,
  sessionMode,
}: MenuBrowseProps) {
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const deferredSearch = useDeferredValue(search.trim())
  const searchIsActive = deferredSearch.length >= 2
  const hasConfiguredMenu = Boolean(menuId && menuId !== 'null')

  const {
    data: menu,
    error: menuError,
    isError: isMenuError,
    isFetching: isMenuFetching,
    isLoading: isMenuLoading,
    refetch: refetchMenu,
  } = useGetMenuQuery(
    { menuId },
    {
      skip: !hasConfiguredMenu,
    },
  )

  const {
    data: searchResults,
    error: searchError,
    isError: isSearchError,
    isFetching: isSearchFetching,
  } = useSearchMenuQuery(
    {
      available: undefined,
      category: activeCategory === 'all' ? undefined : activeCategory,
      menuId,
      q: deferredSearch,
    },
    {
      skip: !hasConfiguredMenu || !searchIsActive,
    },
  )

  useEffect(() => {
    if (!menu) {
      return
    }

    const categoryExists =
      activeCategory === 'all' || menu.categories.some((category) => category.id === activeCategory)

    if (!categoryExists) {
      setActiveCategory('all')
    }
  }, [activeCategory, menu])

  const allItems = flattenMenu(menu)
  const itemsById = Object.fromEntries(allItems.map((item) => [item.id, item]))
  const selectedCategoryName = menu?.categories.find(
    (category) => category.id === activeCategory,
  )?.name
  const visibleItems = searchIsActive
    ? (searchResults?.results ?? []).map((result) => mergeSearchResult(result, itemsById))
    : activeCategory === 'all'
      ? allItems.map(toDisplayItem)
      : (menu?.categories
          .find((category) => category.id === activeCategory)
          ?.items.map((item) => toDisplayItem({ ...item, categoryName: selectedCategoryName })) ??
        [])

  const isBrowseOnly = sessionMode === 'BROWSE_ONLY'
  const showLoadingState = isMenuLoading || (isMenuFetching && !menu)
  const isMenuUnavailable =
    !hasConfiguredMenu ||
    (typeof menuError === 'object' &&
      menuError !== null &&
      'status' in menuError &&
      menuError.status === 404)

  return (
    <div className='flex min-h-[calc(100vh-8rem)] flex-col bg-background'>
      <div className='sticky top-16 z-40 border-b border-neutral-100 bg-background'>
        <div className='px-4 pb-2 pt-3'>
          <div className='relative'>
            <Search
              aria-hidden='true'
              className={cn(
                'pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400',
                isSearchFetching && 'opacity-0',
              )}
            />
            {isSearchFetching ? (
              <Sparkles
                aria-hidden='true'
                className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary'
              />
            ) : null}
            <Input
              className='h-10 pl-9 pr-10'
              disabled={isMenuUnavailable}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={isMenuUnavailable ? 'Menu unavailable' : 'Search menu…'}
              value={search}
            />
            {search ? (
              <Button
                aria-label='Clear search'
                className='absolute right-1 top-1 h-8 px-2 text-neutral-400'
                onClick={() => setSearch('')}
                size='sm'
                type='button'
                variant='ghost'
              >
                <X aria-hidden='true' className='size-4' />
              </Button>
            ) : null}
          </div>
        </div>

        <Tabs onValueChange={setActiveCategory} value={activeCategory}>
          <ScrollArea className='w-full whitespace-nowrap'>
            <TabsList className='h-10 w-max gap-1 bg-transparent px-4'>
              <TabsTrigger
                className='rounded-full px-3 text-xs data-[state=active]:bg-primary data-[state=active]:text-white data-[state=inactive]:text-neutral-500 data-[state=inactive]:hover:text-neutral-dark'
                value='all'
              >
                All
              </TabsTrigger>
              {(menu?.categories ?? []).map((category) => (
                <TabsTrigger
                  className='rounded-full px-3 text-xs data-[state=active]:bg-primary data-[state=active]:text-white data-[state=inactive]:text-neutral-500 data-[state=inactive]:hover:text-neutral-dark'
                  key={category.id}
                  value={category.id}
                >
                  {category.name}
                </TabsTrigger>
              ))}
            </TabsList>
            <ScrollBar orientation='horizontal' />
          </ScrollArea>
        </Tabs>
      </div>

      <div className='space-y-3 py-3'>
        <div className='mx-4 rounded-2xl border border-neutral-200 bg-surface p-3 shadow-sm'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <p className='text-sm font-medium text-neutral-dark'>{restaurantName}</p>
              <p className='mt-1 text-xs text-neutral-500'>
                {serviceModeLabel(serviceMode)} · {sessionModeLabel(sessionMode)}
              </p>
            </div>
          </div>
        </div>

        {isBrowseOnly ? (
          <div className='mx-4'>
            <Alert className='border-accent/30 bg-accent/10'>
              <AlertDescription className='text-xs text-neutral-dark'>
                Browse only: you can read the menu without placing an order.
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {sessionMode === 'SHARED_ORDER' ? (
          <div className='mx-4'>
            <Alert>
              <AlertDescription className='text-xs text-neutral-500'>
                {participantRole === 'ORGANIZER'
                  ? 'Shared table order: add your items, then mark yourself ready when done.'
                  : 'Shared table order: add your items, then mark yourself ready when done.'}
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        <div aria-live='polite' className='px-4 text-xs text-neutral-500'>
          {searchIsActive
            ? `${searchResults?.total ?? 0} item${searchResults?.total === 1 ? '' : 's'} found`
            : `${visibleItems.length} item${visibleItems.length === 1 ? '' : 's'} in view`}
        </div>

        {showLoadingState ? (
          <div className='grid grid-cols-2 gap-3 px-4 pb-6'>
            {Array.from({ length: 6 }, (_, index) => `menu-skeleton-${index + 1}`).map((key) => (
              <div
                className='space-y-2 rounded-md border border-neutral-200 bg-surface p-2'
                key={key}
              >
                <Skeleton className='aspect-4/3 w-full rounded-md' />
                <Skeleton className='h-4 w-3/4' />
                <Skeleton className='h-4 w-1/2' />
              </div>
            ))}
          </div>
        ) : null}

        {isMenuUnavailable && !showLoadingState ? (
          <div className='px-4 pb-6'>
            <Card className='border border-dashed border-neutral-200 bg-surface shadow-none'>
              <CardContent className='space-y-2 p-6 text-center'>
                <p className='text-sm font-medium text-neutral-dark'>
                  This table does not have a menu yet
                </p>
                <p className='text-xs text-neutral-500'>
                  Ask the restaurant team to assign a menu before ordering can begin.
                </p>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {isMenuError && !isMenuUnavailable ? (
          <div className='px-4 pb-6'>
            <Alert variant='destructive'>
              <AlertDescription>
                {typeof menuError === 'object' && menuError && 'message' in menuError
                  ? String(menuError.message)
                  : 'The menu could not be loaded right now.'}
              </AlertDescription>
            </Alert>
            <Button className='mt-3 w-full' onClick={() => void refetchMenu()} type='button'>
              Retry
            </Button>
          </div>
        ) : null}

        {!isMenuError && !isMenuUnavailable && isSearchError ? (
          <div className='px-4'>
            <Alert>
              <AlertDescription className='text-xs text-neutral-500'>
                {typeof searchError === 'object' && searchError && 'message' in searchError
                  ? `${String(searchError.message)} Showing the menu instead.`
                  : 'Search is temporarily unavailable. Showing the current menu instead.'}
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {!isMenuError &&
        !isMenuUnavailable &&
        !showLoadingState &&
        searchIsActive &&
        visibleItems.length === 0 ? (
          <div className='px-4 pb-6'>
            <Card className='border border-dashed border-neutral-200 bg-surface shadow-none'>
              <CardContent className='space-y-3 p-6 text-center'>
                <div className='mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-neutral-500'>
                  <Search aria-hidden='true' className='size-5' />
                </div>
                <div>
                  <p className='text-sm font-medium text-neutral-dark'>
                    No items match your search
                  </p>
                  <p className='mt-1 text-xs text-neutral-500'>
                    Try a different keyword or clear the current search.
                  </p>
                </div>
                <Button onClick={() => setSearch('')} type='button' variant='outline'>
                  Clear search
                </Button>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {!isMenuError && !isMenuUnavailable && !showLoadingState && visibleItems.length > 0 ? (
          <div className='grid grid-cols-2 gap-3 px-4 pb-6'>
            {visibleItems.map((item) => (
              <Button
                aria-label={`View ${item.name}, ${formatPrice(item.promotionalPrice ?? item.price)}`}
                className={cn(
                  'h-auto flex-col items-start overflow-hidden rounded-md border border-neutral-200 bg-surface p-0 text-left shadow-sm motion-safe:transition-shadow motion-safe:duration-150 hover:shadow-md',
                  !item.isAvailable && 'opacity-65',
                )}
                key={item.id}
                onClick={() => setSelectedItemId(item.id)}
                type='button'
                variant='ghost'
              >
                <div className='aspect-4/3 w-full overflow-hidden bg-neutral-100'>
                  {item.imageUrl ? (
                    <img
                      alt=''
                      aria-hidden='true'
                      className='h-full w-full object-cover'
                      loading='lazy'
                      onError={(event) => {
                        event.currentTarget.style.display = 'none'
                      }}
                      src={item.imageUrl}
                    />
                  ) : (
                    <div className='flex h-full w-full items-center justify-center text-xs text-neutral-400'>
                      No image
                    </div>
                  )}
                </div>
                <div className='w-full space-y-1 p-2'>
                  <p className='line-clamp-2 text-xs font-medium leading-tight text-neutral-dark'>
                    {item.name}
                  </p>
                  {item.categoryName ? (
                    <p className='text-[10px] text-neutral-400'>{item.categoryName}</p>
                  ) : null}
                  <div className='flex items-center justify-between gap-2'>
                    <span className='text-xs font-semibold text-primary'>
                      {formatPrice(item.promotionalPrice ?? item.price)}
                    </span>
                    <div
                      aria-hidden='true'
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                        !canOrder
                          ? 'cursor-not-allowed bg-neutral-200 text-neutral-300'
                          : 'bg-primary text-white',
                      )}
                    >
                      +
                    </div>
                  </div>
                  <div className='flex flex-wrap items-center gap-1'>
                    {item.hasPromotion ? (
                      <Badge className='h-4 border-0 bg-accent/20 px-1 text-[9px] text-accent'>
                        Promo
                      </Badge>
                    ) : null}
                    {!item.isAvailable ? (
                      <Badge className='h-4 border-0 bg-neutral-100 px-1 text-[9px] text-neutral-500'>
                        Unavailable
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </Button>
            ))}
          </div>
        ) : null}
      </div>

      <MenuItemSheet
        canOrder={canOrder}
        menuId={menuId}
        onAddToCart={onAddToCart}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedItemId(null)
          }
        }}
        selectedItemId={selectedItemId}
        sessionMode={sessionMode}
      />

      {cartItemCount > 0 ? (
        <div className='pointer-events-none fixed inset-x-0 bottom-20 z-40 px-4'>
          <div className='mx-auto w-full max-w-md'>
            <Button
              className='pointer-events-auto h-14 w-full justify-between rounded-full px-5 shadow-lg'
              onClick={onOpenCart}
              type='button'
            >
              <span className='flex items-center gap-2'>
                <Badge className='border-0 bg-white/15 text-white'>{cartItemCount}</Badge>
                View cart
              </span>
              <span>{formatPrice(cartTotal)}</span>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
