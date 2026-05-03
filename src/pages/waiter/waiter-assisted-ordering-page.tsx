import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Coffee,
  Minus,
  Plus,
  QrCode,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { useGetWaiterStatsQuery } from '@/services/api/waiter-api'
import type {
  GetTableContextSuccessResponse,
  GetMenuSuccessResponse,
  MenuCategory,
  MenuItemSummary,
  MenuExtra,
} from '@/contracts/rest/menu.contract'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

type FlowStep = 'table' | 'menu' | 'cart'

interface CartItem {
  item: MenuItemSummary
  quantity: number
  notes: string
  selectedExtras: MenuExtra[]
}

export function WaiterAssistedOrderingPage() {
  const { accessToken, activeRole } = useAuthSession()
  const { data: stats } = useGetWaiterStatsQuery()

  const [step, setStep] = useState<FlowStep>('table')
  const [tableIdInput, setTableIdInput] = useState('')
  const [tableError, setTableError] = useState<string | null>(null)
  const [isLoadingTable, setIsLoadingTable] = useState(false)

  const [tableContext, setTableContext] = useState<GetTableContextSuccessResponse | null>(null)
  const [menu, setMenu] = useState<GetMenuSuccessResponse | null>(null)
  const [isLoadingMenu, setIsLoadingMenu] = useState(false)

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const [isPlacingOrder, setIsPlacingOrder] = useState(false)
  const [orderError, setOrderError] = useState<string | null>(null)
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null)

  const handleFetchTableContext = useCallback(async () => {
    const trimmed = tableIdInput.trim()
    if (!trimmed) {
      setTableError('Please enter a table ID')
      return
    }

    setTableError(null)
    setIsLoadingTable(true)

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`
      }

      const ctxResponse = await fetch(`/v1/tables/${encodeURIComponent(trimmed)}/context`, { headers })
      if (!ctxResponse.ok) {
        const errBody = await ctxResponse.json().catch(() => ({})) as { error?: { message?: string } }
        setTableError(errBody.error?.message ?? 'Table not found or inaccessible')
        return
      }

      const ctxData = (await ctxResponse.json()) as GetTableContextSuccessResponse

      if (ctxData.restaurant.serviceMode === 'SELF_SERVICE') {
        setTableError('This table is in self-service mode. Assisted ordering is not available.')
        return
      }

      setTableContext(ctxData)

      setIsLoadingMenu(true)
      const menuResponse = await fetch(`/v1/menus/${encodeURIComponent(ctxData.menuId)}`, { headers })
      if (!menuResponse.ok) {
        setTableError('Could not load menu. Please try again.')
        setTableContext(null)
        return
      }

      const menuData = (await menuResponse.json()) as GetMenuSuccessResponse
      setMenu(menuData)
      setSelectedCategory(menuData.categories[0]?.id ?? null)
      setStep('menu')
    } catch {
      setTableError('Failed to load table context. Please check the table ID.')
    } finally {
      setIsLoadingTable(false)
      setIsLoadingMenu(false)
    }
  }, [tableIdInput, accessToken])

  const addToCart = useCallback((item: MenuItemSummary) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id)
      if (existing) {
        return prev.map((c) =>
          c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c,
        )
      }
      return [...prev, { item, quantity: 1, notes: '', selectedExtras: [] }]
    })
  }, [])

  const updateCartQuantity = useCallback((itemId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((c) => c.item.id !== itemId))
      return
    }
    setCart((prev) => prev.map((c) => (c.item.id === itemId ? { ...c, quantity } : c)))
  }, [])

  const removeFromCart = useCallback((itemId: string) => {
    setCart((prev) => prev.filter((c) => c.item.id !== itemId))
  }, [])

  const toggleExtra = useCallback((itemId: string, extra: MenuExtra) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.item.id !== itemId) return c
        const hasExtra = c.selectedExtras.some((e) => e.id === extra.id)
        return {
          ...c,
          selectedExtras: hasExtra
            ? c.selectedExtras.filter((e) => e.id !== extra.id)
            : [...c.selectedExtras, extra],
        }
      }),
    )
  }, [])

  const cartTotal = useMemo(
    () =>
      cart.reduce(
        (sum, c) =>
          sum +
          c.quantity * (c.item.price + c.selectedExtras.reduce((s, e) => s + e.price, 0)),
        0,
      ),
    [cart],
  )

  const cartItemCount = useMemo(() => cart.reduce((s, c) => s + c.quantity, 0), [cart])

  const handlePlaceOrder = useCallback(async () => {
    if (cart.length === 0 || !tableContext) return

    setIsPlacingOrder(true)
    setOrderError(null)

    try {
      const orderItems = cart.map((c) => ({
        menuItemId: c.item.id,
        quantity: c.quantity,
        notes: c.notes || undefined,
        selectedExtras: c.selectedExtras.map((e) => e.id),
      }))

      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`
      }

      const response = await fetch('/v1/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tableId: tableContext.table.id,
          tableSessionId: tableContext.activeSession?.id ?? undefined,
          participationMode: 'SHARED_ORDER',
          items: orderItems,
        }),
      })

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({})) as { error?: { message?: string } }
        setOrderError(errBody.error?.message ?? 'Failed to place order. Please try again.')
        return
      }

      const orderData = (await response.json()) as { id?: string }
      setPlacedOrderId(orderData.id ?? 'unknown')
    } catch {
      setOrderError('Failed to place order. Please try again.')
    } finally {
      setIsPlacingOrder(false)
    }
  }, [cart, tableContext, accessToken])

  if (placedOrderId) {
    return (
      <div className='flex min-h-[50vh] flex-col items-center justify-center text-center'>
        <div className='mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100'>
          <CheckCircle2 className='h-10 w-10 text-emerald-600' />
        </div>
        <h2 className='mt-4 text-xl font-bold text-neutral-dark'>Order Placed!</h2>
        <p className='mt-1 text-sm text-neutral-500'>
          Order #{placedOrderId.slice(0, 8)} has been placed for Table{' '}
          {tableContext?.table.number ?? '—'}.
        </p>
        <div className='mt-6 flex gap-3'>
          <Link
            className='rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white'
            to='/waiter/orders'
          >
            View orders
          </Link>
          <Button
            onClick={() => {
              setPlacedOrderId(null)
              setStep('table')
              setTableContext(null)
              setMenu(null)
              setCart([])
              setTableIdInput('')
            }}
            variant='outline'
          >
            New order
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className='fade-up space-y-6'>
      <div className='flex items-center gap-3'>
        {step !== 'table' ? (
          <button
            className='flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:bg-neutral-100'
            onClick={() => setStep(step === 'cart' ? 'menu' : 'table')}
            type='button'
          >
            <ArrowLeft className='h-4 w-4' />
          </button>
        ) : null}
        <h1 className='text-2xl font-bold tracking-tight text-neutral-dark'>
          {step === 'table' ? 'Assisted Ordering' : step === 'menu' ? 'Browse Menu' : 'Review Cart'}
        </h1>
      </div>

      {tableContext ? (
        <div className='flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3'>
          <Coffee className='h-5 w-5 flex-shrink-0 text-amber-600' />
          <p className='text-sm font-medium text-amber-800'>
            Assisted Ordering — Table {tableContext.table.number} at{' '}
            {tableContext.restaurant.name}
          </p>
        </div>
      ) : null}

      {orderError ? (
        <div className='rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800'>
          {orderError}
        </div>
      ) : null}

      {step === 'table' ? (
        <Card className='border-border/60 bg-surface'>
          <CardHeader>
            <CardTitle className='text-lg font-semibold text-neutral-dark'>
              Select Table
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex flex-col items-center gap-4 py-6'>
              <div className='flex h-16 w-16 items-center justify-center rounded-full bg-neutral-100'>
                <QrCode className='h-8 w-8 text-neutral-400' />
              </div>
              <p className='text-sm text-neutral-500'>
                Enter the table ID to begin assisted ordering.
              </p>
            </div>

            <div className='space-y-2'>
              <label className='text-xs font-medium text-neutral-500' htmlFor='table-id-input'>
                Table ID
              </label>
              <input
                className='w-full rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-dark placeholder:text-neutral-400 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary'
                id='table-id-input'
                onChange={(e) => {
                  setTableIdInput(e.target.value)
                  setTableError(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleFetchTableContext()
                }}
                placeholder='e.g. 550e8400-e29b-41d4-a716-446655440000'
                value={tableIdInput}
              />
              {tableError ? (
                <p className='text-xs text-red-500'>{tableError}</p>
              ) : null}
            </div>

            <Button
              className='w-full'
              disabled={isLoadingTable || !tableIdInput.trim()}
              onClick={() => void handleFetchTableContext()}
            >
              {isLoadingTable ? (
                <span className='flex items-center gap-2'>
                  <span className='h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent' />
                  Loading...
                </span>
              ) : (
                'Continue'
              )}
            </Button>
          </CardContent>
        </Card>
      ) : step === 'menu' && menu ? (
        <>
          {menu.categories.length > 0 ? (
            <div className='flex gap-3 overflow-x-auto pb-2'>
              {menu.categories.map((cat) => (
                <button
                  className={`flex-shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-primary text-white'
                      : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                  }`}
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  type='button'
                >
                  {cat.name} ({cat.items.length})
                </button>
              ))}
            </div>
          ) : null}

          {selectedCategory
            ? (() => {
                const category = menu.categories.find((c) => c.id === selectedCategory)
                if (!category) return null

                return (
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                    {category.items.map((item) => (
                      <MenuItemCard
                        addToCart={addToCart}
                        cart={cart}
                        item={item}
                        key={item.id}
                        removeFromCart={removeFromCart}
                        toggleExtra={toggleExtra}
                        updateCartQuantity={updateCartQuantity}
                      />
                    ))}
                  </div>
                )
              })()
            : null}

          {cartItemCount > 0 ? (
            <div className='fixed bottom-20 left-0 right-0 z-30 flex justify-center px-4 md:bottom-0 md:static md:px-0'>
              <Button
                className='w-full max-w-md shadow-lg md:shadow-none'
                onClick={() => setStep('cart')}
              >
                <ShoppingCartIcon /> View Cart ({cartItemCount}) — ${cartTotal.toFixed(2)}
              </Button>
            </div>
          ) : null}
        </>
      ) : step === 'cart' ? (
        <div className='space-y-4'>
          {cart.length === 0 ? (
            <Card className='border-border/60 bg-surface'>
              <CardContent className='flex flex-col items-center gap-3 py-8 text-center'>
                <ClipboardList className='h-10 w-10 text-neutral-300' />
                <p className='text-sm text-neutral-500'>Your cart is empty.</p>
                <Button onClick={() => setStep('menu')} variant='outline'>
                  Back to menu
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {cart.map((cartItem) => (
                <CartItemCard
                  item={cartItem}
                  key={cartItem.item.id}
                  removeFromCart={removeFromCart}
                  toggleExtra={toggleExtra}
                  updateCartQuantity={updateCartQuantity}
                />
              ))}

              <Card className='border-border/60 bg-surface'>
                <CardContent className='space-y-2 py-4'>
                  <div className='flex justify-between text-sm'>
                    <span className='text-neutral-500'>Subtotal</span>
                    <span className='font-medium text-neutral-dark'>
                      ${cartTotal.toFixed(2)}
                    </span>
                  </div>
                  <div className='flex justify-between text-base font-bold'>
                    <span className='text-neutral-dark'>Total</span>
                    <span className='text-primary'>${cartTotal.toFixed(2)}</span>
                  </div>
                </CardContent>
              </Card>

              <Button
                className='w-full'
                disabled={isPlacingOrder}
                onClick={() => void handlePlaceOrder()}
              >
                {isPlacingOrder ? (
                  <span className='flex items-center gap-2'>
                    <span className='h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent' />
                    Placing Order...
                  </span>
                ) : (
                  `Place Order • $${cartTotal.toFixed(2)}`
                )}
              </Button>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}

function ShoppingCartIcon() {
  return (
    <svg
      className='mr-2 h-4 w-4'
      fill='none'
      stroke='currentColor'
      strokeWidth={2}
      viewBox='0 0 24 24'
    >
      <path d='M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0' />
    </svg>
  )
}

interface MenuItemCardProps {
  item: MenuItemSummary
  cart: CartItem[]
  addToCart: (item: MenuItemSummary) => void
  updateCartQuantity: (itemId: string, quantity: number) => void
  removeFromCart: (itemId: string) => void
  toggleExtra: (itemId: string, extra: MenuExtra) => void
}

function MenuItemCard({
  item,
  cart,
  addToCart,
  updateCartQuantity,
  removeFromCart,
  toggleExtra,
}: MenuItemCardProps) {
  const [expanded, setExpanded] = useState(false)
  const cartItem = cart.find((c) => c.item.id === item.id)
  const inCart = cartItem != null

  return (
    <Card className={`border-border/60 bg-surface transition-shadow ${expanded ? 'ring-1 ring-primary/30' : 'hover:shadow-md'}`}>
      <button
        className='w-full px-4 py-3 text-left'
        onClick={() => setExpanded(!expanded)}
        type='button'
      >
        <div className='flex items-start justify-between gap-2'>
          <div className='min-w-0 flex-1'>
            <p className='font-semibold text-neutral-dark'>{item.name}</p>
            {item.description ? (
              <p className='mt-0.5 line-clamp-2 text-xs text-neutral-500'>
                {item.description}
              </p>
            ) : null}
            <p className='mt-1 text-sm font-bold text-primary'>
              ${item.price.toFixed(2)}
              {item.promotionalPrice ? (
                <span className='ml-2 text-xs text-red-500 line-through'>
                  ${item.promotionalPrice.toFixed(2)}
                </span>
              ) : null}
            </p>
          </div>

          <div className='flex flex-shrink-0 items-center gap-2'>
            {inCart ? (
              <div className='flex items-center gap-1'>
                <button
                  className='flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:bg-neutral-100'
                  onClick={(e) => {
                    e.stopPropagation()
                    updateCartQuantity(item.id, (cartItem?.quantity ?? 1) - 1)
                  }}
                  type='button'
                >
                  <Minus className='h-3 w-3' />
                </button>
                <span className='w-6 text-center text-sm font-semibold tabular-nums text-neutral-dark'>
                  {cartItem.quantity}
                </span>
                <button
                  className='flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white hover:bg-primary/90'
                  onClick={(e) => {
                    e.stopPropagation()
                    addToCart(item)
                  }}
                  type='button'
                >
                  <Plus className='h-3 w-3' />
                </button>
              </div>
            ) : (
              <button
                className='flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white hover:bg-primary/90'
                onClick={(e) => {
                  e.stopPropagation()
                  addToCart(item)
                }}
                type='button'
              >
                <Plus className='h-4 w-4' />
              </button>
            )}
          </div>
        </div>
      </button>

      {expanded && item.extras.length > 0 ? (
        <div className='border-t border-neutral-100 px-4 py-3'>
          <p className='mb-2 text-xs font-medium text-neutral-500'>Extras</p>
          <div className='space-y-1'>
            {item.extras.map((extra) => {
              const selected = cartItem?.selectedExtras.some((e) => e.id === extra.id)
              return (
                <button
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    selected
                      ? 'bg-primary/5 text-primary'
                      : 'text-neutral-600 hover:bg-neutral-50'
                  }`}
                  key={extra.id}
                  onClick={() => toggleExtra(item.id, extra)}
                  type='button'
                >
                  <span>{extra.name}</span>
                  <span className='font-medium'>
                    +${extra.price.toFixed(2)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </Card>
  )
}

interface CartItemCardProps {
  item: CartItem
  updateCartQuantity: (itemId: string, quantity: number) => void
  removeFromCart: (itemId: string) => void
  toggleExtra: (itemId: string, extra: MenuExtra) => void
}

function CartItemCard({
  item: cartItem,
  updateCartQuantity,
  removeFromCart,
  toggleExtra,
}: CartItemCardProps) {
  const extraTotal = cartItem.selectedExtras.reduce((s, e) => s + e.price, 0)
  const lineTotal = cartItem.quantity * (cartItem.item.price + extraTotal)

  return (
    <Card className='border-border/60 bg-surface'>
      <CardContent className='flex items-start justify-between gap-3 py-3'>
        <div className='min-w-0 flex-1'>
          <p className='font-semibold text-neutral-dark'>{cartItem.item.name}</p>
          {cartItem.selectedExtras.length > 0 ? (
            <p className='mt-0.5 text-xs text-amber-600'>
              {cartItem.selectedExtras.map((e) => e.name).join(', ')}
            </p>
          ) : null}
          <p className='mt-1 text-sm font-medium text-neutral-500'>
            ${lineTotal.toFixed(2)}
          </p>
        </div>

        <div className='flex flex-shrink-0 items-center gap-2'>
          <div className='flex items-center gap-1'>
            <button
              className='flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:bg-neutral-100'
              onClick={() => updateCartQuantity(cartItem.item.id, cartItem.quantity - 1)}
              type='button'
            >
              <Minus className='h-3 w-3' />
            </button>
            <span className='w-6 text-center text-sm font-semibold tabular-nums text-neutral-dark'>
              {cartItem.quantity}
            </span>
            <button
              className='flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white hover:bg-primary/90'
              onClick={() => updateCartQuantity(cartItem.item.id, cartItem.quantity + 1)}
              type='button'
            >
              <Plus className='h-3 w-3' />
            </button>
          </div>
          <button
            className='flex h-7 w-7 items-center justify-center rounded-full text-red-400 hover:bg-red-50 hover:text-red-500'
            onClick={() => removeFromCart(cartItem.item.id)}
            type='button'
          >
            <Trash2 className='h-3.5 w-3.5' />
          </button>
        </div>
      </CardContent>
    </Card>
  )
}
