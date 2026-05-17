import { Minus, Plus, Send, ShoppingCart, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { isApiError } from '@/components/auth/auth-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { DraftCartItem } from '@/components/customer/menu-item-sheet'
import { MenuItemSheet } from '@/components/customer/menu-item-sheet'
import { isCanonicalTableId } from '@/lib/customer-scanner'
import { useCreateWaiterOrderMutation } from '@/services/api/waiter-api'
import { useGetMenuQuery, useGetTableContextQuery } from '@/services/api/table-api'

function formatPrice(value: number) {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

type CartItem = DraftCartItem & { cartId: string }

function createCartConfigurationKey(item: DraftCartItem) {
  const normalizedNotes = item.notes?.trim() ?? ''
  const extraIds = [...item.selectedExtras]
    .map((extra) => extra.id.trim())
    .sort((left, right) => left.localeCompare(right))

  return [item.menuItemId.trim(), normalizedNotes, extraIds.join('|')].join('::')
}

function createCartId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `cart-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function getCreateOrderErrorMessage(error: unknown) {
  if (!isApiError(error)) {
    return 'Failed to place order. Please try again.'
  }

  switch (error.code) {
    case 'TABLE_NOT_FOUND':
      return 'That table could not be found. Scan the table QR code again before placing the order.'
    case 'MENU_ITEM_NOT_FOUND':
      return 'One of the selected menu items no longer exists. Refresh the menu and try again.'
    case 'ITEM_UNAVAILABLE':
      return 'One of the selected items is no longer available. Remove it from the cart and try again.'
    case 'INVALID_EXTRAS':
      return 'One of the selected extras is no longer valid for its menu item. Update the cart and try again.'
    case 'UNAUTHORIZED':
      return 'Your session expired. Sign in again before placing the order.'
    case 'FORBIDDEN':
      return 'You are not allowed to place an assisted order for this table.'
    default:
      return error.message || 'Failed to place order. Please try again.'
  }
}

export function WaiterAssistedOrderingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const tableId = searchParams.get('tableId')?.trim() ?? ''
  const hasValidTableId = isCanonicalTableId(tableId)

  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const [showCart, setShowCart] = useState(false)
  const [placeOrderMessage, setPlaceOrderMessage] = useState<string | null>(null)

  const {
    data: tableContext,
    error: tableContextError,
    isError: isTableContextError,
    isLoading: isTableContextLoading,
  } = useGetTableContextQuery({ tableId: tableId ?? '' }, { skip: !hasValidTableId })

  const menuId = tableContext?.menuId ?? ''

  const {
    data: menu,
    error: menuError,
    isError: isMenuError,
    isLoading: isMenuLoading,
  } = useGetMenuQuery({ menuId }, { skip: !menuId })

  const [createOrder, { error: placeOrderError, isLoading: isPlacingOrder }] =
    useCreateWaiterOrderMutation()

  const allItems = useMemo(
    () =>
      (menu?.categories ?? []).flatMap((category) =>
        category.items.map((item) => ({ ...item, categoryName: category.name })),
      ),
    [menu],
  )

  const visibleItems = useMemo(() => {
    const searchLower = search.trim().toLowerCase()
    let items = allItems
    if (activeCategory !== 'all') {
      items = items.filter((item) => {
        const category = menu?.categories.find((c) => c.id === activeCategory)
        return category?.items.some((i) => i.id === item.id)
      })
    }
    if (searchLower) {
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(searchLower) ||
          item.description.toLowerCase().includes(searchLower),
      )
    }
    return items
  }, [allItems, activeCategory, menu, search])

  const cartTotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum +
          item.itemPrice * item.quantity +
          item.selectedExtras.reduce((extraSum, extra) => extraSum + extra.price, 0) *
            item.quantity,
        0,
      ),
    [cart],
  )

  const cartItemCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart])

  useEffect(() => {
    if (!menu) return
    const exists = activeCategory === 'all' || menu.categories.some((c) => c.id === activeCategory)
    if (!exists) setActiveCategory('all')
  }, [activeCategory, menu])

  const handleAddToCart = useCallback(async (item: DraftCartItem) => {
    setPlaceOrderMessage(null)
    setCart((prev) => {
      const itemKey = createCartConfigurationKey(item)
      const existing = prev.find((cartItem) => createCartConfigurationKey(cartItem) === itemKey)
      if (existing) {
        return prev.map((c) =>
          c.cartId === existing.cartId ? { ...c, quantity: c.quantity + item.quantity } : c,
        )
      }
      return [...prev, { ...item, cartId: createCartId() }]
    })
  }, [])

  const updateQuantity = (cartId: string, delta: number) => {
    setPlaceOrderMessage(null)
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartId !== cartId) return item
          const next = Math.max(1, Math.min(10, item.quantity + delta))
          return { ...item, quantity: next }
        })
        .filter((item) => item.quantity > 0),
    )
  }

  const removeItem = (cartId: string) => {
    setPlaceOrderMessage(null)
    setCart((prev) => prev.filter((item) => item.cartId !== cartId))
  }

  const handlePlaceOrder = async () => {
    if (!hasValidTableId) {
      setPlaceOrderMessage(
        'This assisted-ordering link is missing a valid table. Scan the table QR code again.',
      )
      return
    }

    if (cart.length === 0) {
      setPlaceOrderMessage('Add at least one menu item before placing the order.')
      setShowCart(true)
      return
    }

    try {
      setPlaceOrderMessage(null)
      const result = await createOrder({
        tableId,
        items: cart.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          notes: item.notes,
          selectedExtras: item.selectedExtras.map((extra) => extra.id),
        })),
      }).unwrap()
      navigate(`/waiter/orders/${result.id}`)
    } catch (error) {
      setPlaceOrderMessage(getCreateOrderErrorMessage(error))
    }
  }

  if (!tableId) {
    return (
      <div className='mx-auto max-w-md py-12 text-center'>
        <Alert>
          <AlertDescription>No table selected. Scan a table QR code first.</AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!hasValidTableId) {
    return (
      <div className='mx-auto max-w-md py-12 text-center'>
        <Alert variant='destructive'>
          <AlertDescription>
            This assisted-ordering link does not contain a valid table ID. Scan the table QR code
            again.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (isTableContextLoading || isMenuLoading) {
    return (
      <div className='mx-auto max-w-md space-y-4 py-4'>
        <Skeleton className='h-8 w-1/2' />
        <div className='grid grid-cols-3 gap-2'>
          <Skeleton className='h-10' />
          <Skeleton className='h-10' />
          <Skeleton className='h-10' />
        </div>
        <div className='space-y-3'>
          <Skeleton className='h-24 rounded-2xl' />
          <Skeleton className='h-24 rounded-2xl' />
          <Skeleton className='h-24 rounded-2xl' />
          <Skeleton className='h-24 rounded-2xl' />
        </div>
      </div>
    )
  }

  if (isTableContextError || isMenuError || !tableContext || !menu) {
    const failedToLoadTable =
      isApiError(tableContextError) && tableContextError.code === 'TABLE_NOT_FOUND'
    const loadFailureMessage = failedToLoadTable
      ? 'That table could not be found. Scan the table QR code again or enter a different table ID.'
      : isApiError(menuError)
        ? menuError.message
        : isApiError(tableContextError)
          ? tableContextError.message
          : 'Failed to load menu for this table. Please try again.'

    return (
      <div className='mx-auto max-w-md py-12 text-center'>
        <Alert variant='destructive'>
          <AlertDescription>{loadFailureMessage}</AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-md space-y-4'>
      <div className='flex items-center justify-between'>
        <div>
          <h1 className='text-lg font-semibold text-neutral-dark'>Assisted Ordering</h1>
          <p className='text-xs text-neutral-500'>
            Table {tableContext.table.number} · {tableContext.restaurant.name}
          </p>
        </div>
        <Button
          className='relative gap-2'
          onClick={() => setShowCart((prev) => !prev)}
          variant='outline'
        >
          <ShoppingCart className='h-4 w-4' />
          Cart
          {cartItemCount > 0 && (
            <Badge className='absolute -right-2 -top-2 h-5 w-5 justify-center rounded-full p-0 text-[10px]'>
              {cartItemCount}
            </Badge>
          )}
        </Button>
      </div>

      {placeOrderMessage ? (
        <Alert variant='destructive'>
          <AlertDescription>{placeOrderMessage}</AlertDescription>
        </Alert>
      ) : null}

      {placeOrderError && !placeOrderMessage ? (
        <Alert variant='destructive'>
          <AlertDescription>{getCreateOrderErrorMessage(placeOrderError)}</AlertDescription>
        </Alert>
      ) : null}

      {showCart && (
        <Card className='border border-neutral-200'>
          <CardContent className='space-y-3 p-4'>
            <div className='flex items-center justify-between'>
              <h2 className='text-sm font-semibold text-neutral-dark'>Order Cart</h2>
              <Button onClick={() => setShowCart(false)} size='icon' variant='ghost'>
                <X className='h-4 w-4' />
              </Button>
            </div>
            {cart.length === 0 ? (
              <Alert>
                <AlertDescription>
                  Your cart is empty. Add menu items before placing the assisted order.
                </AlertDescription>
              </Alert>
            ) : (
              <div className='space-y-3'>
                {cart.map((item) => (
                  <div
                    className='flex items-center justify-between gap-3 rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2'
                    key={item.cartId}
                  >
                    <div className='min-w-0 flex-1'>
                      <p className='truncate text-sm font-medium text-neutral-dark'>{item.name}</p>
                      {item.selectedExtras.length > 0 && (
                        <p className='text-xs text-neutral-400'>
                          {item.selectedExtras.map((e) => e.name).join(', ')}
                        </p>
                      )}
                      {item.notes ? (
                        <p className='text-xs text-neutral-500'>Note: {item.notes}</p>
                      ) : null}
                    </div>
                    <div className='flex items-center gap-2'>
                      <Button
                        aria-label={`Decrease quantity for ${item.name}`}
                        className='h-7 w-7'
                        onClick={() => updateQuantity(item.cartId, -1)}
                        size='icon'
                        variant='outline'
                      >
                        <Minus className='h-3 w-3' />
                      </Button>
                      <span className='w-4 text-center text-sm font-medium'>{item.quantity}</span>
                      <Button
                        aria-label={`Increase quantity for ${item.name}`}
                        className='h-7 w-7'
                        onClick={() => updateQuantity(item.cartId, 1)}
                        size='icon'
                        variant='outline'
                      >
                        <Plus className='h-3 w-3' />
                      </Button>
                      <Button
                        aria-label={`Remove ${item.name} from cart`}
                        className='h-7 w-7 text-red-500'
                        onClick={() => removeItem(item.cartId)}
                        size='icon'
                        variant='ghost'
                      >
                        <Trash2 className='h-3 w-3' />
                      </Button>
                    </div>
                  </div>
                ))}
                <div className='flex items-center justify-between border-t border-neutral-200 pt-2'>
                  <span className='text-sm font-medium text-neutral-dark'>Total</span>
                  <span className='text-base font-bold text-primary'>{formatPrice(cartTotal)}</span>
                </div>
                <Button
                  className='w-full gap-2'
                  disabled={isPlacingOrder || cart.length === 0}
                  onClick={() => void handlePlaceOrder()}
                >
                  <Send className='h-4 w-4' />
                  {isPlacingOrder ? 'Placing order...' : 'Place Order'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Input
        onChange={(event) => setSearch(event.target.value)}
        placeholder='Search menu items...'
        type='text'
        value={search}
      />

      <Tabs onValueChange={setActiveCategory} value={activeCategory}>
        <TabsList className='w-full justify-start overflow-x-auto'>
          <TabsTrigger value='all'>All</TabsTrigger>
          {menu.categories.map((category) => (
            <TabsTrigger key={category.id} value={category.id}>
              {category.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className='space-y-3'>
        {visibleItems.map((item) => (
          <button
            className='w-full rounded-2xl border border-neutral-200 bg-white p-3 text-left transition-shadow hover:shadow-sm'
            key={item.id}
            onClick={() => setSelectedItemId(item.id)}
            type='button'
          >
            <div className='flex items-start gap-3'>
              <div className='h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-neutral-100'>
                {item.imageUrl ? (
                  <img alt={item.name} className='h-full w-full object-cover' src={item.imageUrl} />
                ) : (
                  <div className='flex h-full w-full items-center justify-center text-xs text-neutral-400'>
                    No image
                  </div>
                )}
              </div>
              <div className='min-w-0 flex-1'>
                <div className='flex items-start justify-between gap-2'>
                  <h3 className='text-sm font-semibold text-neutral-dark'>{item.name}</h3>
                  <span className='shrink-0 text-sm font-bold text-primary'>
                    {formatPrice(item.price)}
                  </span>
                </div>
                <p className='mt-0.5 line-clamp-2 text-xs text-neutral-500'>{item.description}</p>
                {!item.isAvailable && (
                  <Badge className='mt-1' variant='outline'>
                    Unavailable
                  </Badge>
                )}
              </div>
            </div>
          </button>
        ))}
        {visibleItems.length === 0 && (
          <p className='py-8 text-center text-sm text-neutral-400'>No items found</p>
        )}
      </div>

      <MenuItemSheet
        canOrder
        menuId={menuId}
        onAddToCart={handleAddToCart}
        onOpenChange={(open) => {
          if (!open) setSelectedItemId(null)
        }}
        selectedItemId={selectedItemId}
        sessionMode='SHARED_ORDER'
      />
    </div>
  )
}
