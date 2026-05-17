import { Loader2, Minus, Plus, ShoppingBag, TicketPercent, Trash2 } from 'lucide-react'
import { useState } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import type {
  CustomerSharedCartLineSummary,
  CustomerSharedCartParticipantSection,
} from '@/contracts/rest/customer-session.contract'
import type { CustomerActiveOrderHelper } from '@/services/api/customer-api'

type CustomerCartPanelProps = {
  activeOrder: CustomerActiveOrderHelper['order']
  canEditCart: boolean
  canPlaceOrder: boolean
  isApplyingPromo: boolean
  isMutatingCart: boolean
  isPlacingOrder: boolean
  onApplyPromo: () => Promise<void>
  onBrowseMenu: () => void
  onChangeQuantity: (line: CustomerSharedCartLineSummary, quantity: number) => Promise<void>
  onClearCart: () => Promise<void>
  onPlaceOrder: () => Promise<void>
  onPromoCodeChange: (value: string) => void
  onRemoveItem: (line: CustomerSharedCartLineSummary) => Promise<void>
  onRemovePromo: () => void
  onTrackOrder: () => void
  orderingMessage?: string | null
  placeOrderMessage?: string | null
  pricing: {
    discount: number
    extrasTotal: number
    itemCount: number
    subtotal: number
    total: number
  }
  promoAlert?: {
    description: string
    title: string
    variant?: 'default' | 'destructive'
  } | null
  promoCode: string
  restaurantName: string
  sessionLabel: string
  sharedCartSections: ReadonlyArray<CustomerSharedCartParticipantSection>
  tableNumber: string
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

export function CustomerCartPanel({
  activeOrder,
  canEditCart,
  canPlaceOrder,
  isApplyingPromo,
  isMutatingCart,
  isPlacingOrder,
  onApplyPromo,
  onBrowseMenu,
  onChangeQuantity,
  onClearCart,
  onPlaceOrder,
  onPromoCodeChange,
  onRemoveItem,
  onRemovePromo,
  onTrackOrder,
  orderingMessage,
  placeOrderMessage,
  pricing,
  promoAlert,
  promoCode,
  restaurantName,
  sessionLabel,
  sharedCartSections,
  tableNumber,
}: CustomerCartPanelProps) {
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false)
  const hasItems = sharedCartSections.some((section) => section.lines.length > 0)
  const editableLineCount = sharedCartSections.reduce(
    (count, section) => count + section.lines.filter((line) => line.canRemove).length,
    0,
  )
  const isBusy = isPlacingOrder || isMutatingCart

  return (
    <div className='space-y-4 px-4 py-4 pb-24'>
      <Card className='border border-neutral-200 bg-surface shadow-sm'>
        <CardContent className='flex items-start justify-between gap-3 p-4'>
          <div>
            <p className='text-sm font-medium text-neutral-dark'>{restaurantName}</p>
            <p className='mt-1 text-xs text-neutral-500'>
              Table {tableNumber} · {sessionLabel}
            </p>
          </div>
          <Badge className='border-0 bg-primary/10 text-primary'>Cart</Badge>
        </CardContent>
      </Card>

      {activeOrder ? (
        <Alert>
          <AlertTitle>Active order in progress</AlertTitle>
          <AlertDescription>
            You already have order #{activeOrder.id.slice(-6).toUpperCase()} at this table. Track it
            before starting another one.
          </AlertDescription>
        </Alert>
      ) : null}

      {!activeOrder && orderingMessage ? (
        <Alert>
          <AlertTitle>Ordering is read-only right now</AlertTitle>
          <AlertDescription>{orderingMessage}</AlertDescription>
        </Alert>
      ) : null}

      {promoAlert ? (
        <Alert variant={promoAlert.variant}>
          <AlertTitle>{promoAlert.title}</AlertTitle>
          <AlertDescription>{promoAlert.description}</AlertDescription>
        </Alert>
      ) : null}

      {placeOrderMessage ? (
        <Alert variant='destructive'>
          <AlertDescription>{placeOrderMessage}</AlertDescription>
        </Alert>
      ) : null}

      {!hasItems ? (
        <Card className='border border-dashed border-neutral-200 bg-surface shadow-none'>
          <CardContent className='space-y-4 p-6 text-center'>
            <div className='mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <ShoppingBag aria-hidden='true' className='size-5' />
            </div>
            <div>
              <p className='text-base font-semibold text-neutral-dark'>Your cart is empty</p>
              <p className='mt-1 text-sm text-neutral-500'>
                Build your shared table order from the menu and come back here when you&apos;re
                ready.
              </p>
            </div>
            <Button className='w-full' onClick={onBrowseMenu} type='button'>
              Browse Menu
            </Button>
            {activeOrder ? (
              <Button className='w-full' onClick={onTrackOrder} type='button' variant='outline'>
                Track Order
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className='flex items-center justify-between gap-3'>
            <div>
              <p className='text-xs font-medium uppercase tracking-[0.16em] text-neutral-500'>
                Shared cart
              </p>
              <p className='mt-1 text-sm text-neutral-500'>
                {pricing.itemCount} item{pricing.itemCount === 1 ? '' : 's'} across the table
              </p>
            </div>
            {canEditCart && editableLineCount > 0 ? (
              <Button onClick={() => setIsClearDialogOpen(true)} type='button' variant='ghost'>
                Clear yours
              </Button>
            ) : null}
          </div>

          <div className='space-y-3'>
            {sharedCartSections.map((section) => (
              <Card
                className='border border-neutral-200 bg-surface shadow-sm'
                key={section.participantId}
              >
                <CardHeader className='space-y-1 pb-2'>
                  <div className='flex items-center justify-between gap-3'>
                    <CardTitle className='text-sm'>{section.displayName}</CardTitle>
                    <Badge className='border-0 bg-neutral-100 text-neutral-500'>
                      {section.ready ? 'Ready' : 'Not ready'}
                    </Badge>
                  </div>
                  <p className='text-xs text-neutral-500'>
                    {section.role === 'ORGANIZER' ? 'Organizer' : 'Participant'} · Subtotal{' '}
                    {formatPrice(section.subtotal)}
                  </p>
                </CardHeader>
                <CardContent className='space-y-3 pt-0'>
                  {section.lines.length === 0 ? (
                    <p className='rounded-2xl border border-dashed border-neutral-200 p-3 text-xs text-neutral-500'>
                      No items added yet.
                    </p>
                  ) : null}
                  {section.lines.map((line) => {
                    const lineName = line.menuItemName ?? line.menuItemId
                    const canMutateLine = canEditCart && line.canEdit

                    return (
                      <div className='rounded-2xl border border-neutral-100 p-3' key={line.id}>
                        <div className='flex items-start justify-between gap-3'>
                          <div className='min-w-0'>
                            <p className='truncate text-sm font-semibold text-neutral-dark'>
                              {lineName}
                            </p>
                            <p className='mt-1 text-xs text-neutral-500'>
                              Quantity {line.quantity}
                            </p>
                          </div>
                          <p className='shrink-0 text-sm font-semibold text-primary'>
                            {formatPrice(line.lineTotal)}
                          </p>
                        </div>

                        {line.selectedExtras && line.selectedExtras.length > 0 ? (
                          <p className='mt-2 text-xs text-neutral-500'>
                            Extras: {line.selectedExtras.join(', ')}
                          </p>
                        ) : null}

                        {line.notes ? (
                          <p className='mt-2 text-xs italic text-neutral-500'>Note: {line.notes}</p>
                        ) : null}

                        <div className='mt-3 flex items-center justify-between gap-3'>
                          <div className='flex items-center gap-2'>
                            <Button
                              aria-label={
                                line.quantity === 1 ? `Remove ${lineName}` : `Decrease ${lineName}`
                              }
                              className='size-9 rounded-full'
                              disabled={!canMutateLine || isBusy}
                              onClick={() => {
                                if (line.quantity === 1) {
                                  void onRemoveItem(line)
                                  return
                                }

                                void onChangeQuantity(line, line.quantity - 1)
                              }}
                              size='icon'
                              type='button'
                              variant='outline'
                            >
                              {line.quantity === 1 ? (
                                <Trash2 aria-hidden='true' className='size-4' />
                              ) : (
                                <Minus aria-hidden='true' className='size-4' />
                              )}
                            </Button>
                            <span className='w-6 text-center text-sm font-semibold text-neutral-dark'>
                              {line.quantity}
                            </span>
                            <Button
                              aria-label={`Increase ${lineName}`}
                              className='size-9 rounded-full'
                              disabled={!canMutateLine || isBusy || line.quantity >= 10}
                              onClick={() => void onChangeQuantity(line, line.quantity + 1)}
                              size='icon'
                              type='button'
                              variant='outline'
                            >
                              <Plus aria-hidden='true' className='size-4' />
                            </Button>
                          </div>
                          <Button
                            className='text-neutral-500 hover:text-neutral-dark'
                            disabled={!canEditCart || !line.canRemove || isBusy}
                            onClick={() => void onRemoveItem(line)}
                            type='button'
                            variant='ghost'
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className='border border-neutral-200 bg-surface shadow-sm'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2 text-base'>
                <TicketPercent aria-hidden='true' className='size-4 text-primary' />
                Promo code
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-3'>
              <div className='flex gap-2'>
                <Input
                  className='uppercase'
                  disabled={isApplyingPromo || isBusy}
                  maxLength={32}
                  onChange={(event) => onPromoCodeChange(event.target.value.toUpperCase())}
                  placeholder='Enter promo code'
                  value={promoCode}
                />
                <Button
                  disabled={isApplyingPromo || isBusy || promoCode.trim().length < 4 || !hasItems}
                  onClick={() => void onApplyPromo()}
                  type='button'
                >
                  {isApplyingPromo ? (
                    <Loader2 aria-hidden='true' className='size-4 animate-spin' />
                  ) : null}
                  Apply
                </Button>
              </div>
              {promoCode.trim() ? (
                <Button
                  className='px-0 text-neutral-500 hover:text-neutral-dark'
                  disabled={isApplyingPromo || isBusy}
                  onClick={onRemovePromo}
                  type='button'
                  variant='ghost'
                >
                  Remove promo code
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card className='border border-neutral-200 bg-surface shadow-sm'>
            <CardHeader>
              <CardTitle className='text-base'>Order summary</CardTitle>
            </CardHeader>
            <CardContent className='space-y-3 text-sm'>
              <div className='flex items-center justify-between gap-3'>
                <span className='text-neutral-500'>Table subtotal</span>
                <span className='font-medium text-neutral-dark'>
                  {formatPrice(pricing.subtotal)}
                </span>
              </div>
              <div className='flex items-center justify-between gap-3'>
                <span className='text-neutral-500'>Discount</span>
                <span className='font-medium text-primary'>-{formatPrice(pricing.discount)}</span>
              </div>
              <div className='flex items-center justify-between gap-3 border-t border-neutral-100 pt-3 text-base'>
                <span className='font-semibold text-neutral-dark'>Total</span>
                <span className='font-semibold text-primary'>{formatPrice(pricing.total)}</span>
              </div>
            </CardContent>
          </Card>

          {activeOrder ? (
            <Button className='h-12 w-full' onClick={onTrackOrder} type='button'>
              Track Order
            </Button>
          ) : (
            <Button
              className='h-12 w-full'
              disabled={!canPlaceOrder || isBusy}
              onClick={() => void onPlaceOrder()}
              type='button'
            >
              {isPlacingOrder ? (
                <Loader2 aria-hidden='true' className='size-4 animate-spin' />
              ) : null}
              Ready to order · {formatPrice(pricing.total)}
            </Button>
          )}

          <Button className='w-full' onClick={onBrowseMenu} type='button' variant='outline'>
            Back to Menu
          </Button>
        </>
      )}

      <AlertDialog onOpenChange={setIsClearDialogOpen} open={isClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear your cart?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes every editable item you added to the shared table order.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep cart</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                void onClearCart()
                setIsClearDialogOpen(false)
              }}
            >
              Clear your items
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
