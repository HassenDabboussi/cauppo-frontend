import { CalendarRange, Clock3, Sparkles, TicketPercent } from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'

import {
  PromotionErrorState,
  type PromotionWarningState,
} from '@/components/manager/promotions/promotion-error-state'
import type {
  PromotionWorkspaceKind,
  PromotionWorkspaceRecord,
} from '@/components/manager/promotions/promotions-table'
import { PromotionSummaryCard } from '@/components/manager/promotions/promotion-summary-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

type PromotionDiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT' | 'FIXED_PRICE'
type PromotionScope = 'ITEM' | 'ORDER'
type PromotionWindowMode = 'always' | 'range'

export type PromotionDialogTargetItem = {
  id: string
  name: string
  categoryName?: string | null
  isAvailable?: boolean
}

export type PromotionDialogRecord = PromotionWorkspaceRecord & {
  analytics: {
    coverageLabel: string
    currentUses: number
    totalDiscountGivenLabel: string
    usesThisMonth: number
    usesThisWeek: number
  }
  dateWindow: {
    endDate?: string
    mode: PromotionWindowMode
    startDate?: string
  }
  description: string
  discountType: PromotionDiscountType
  discountValue: number
  scope: PromotionScope
  targetItems: ReadonlyArray<PromotionDialogTargetItem>
  usageConstraints: {
    maxUses?: number
    maxUsesPerCustomer?: number
    minOrderAmount?: string
  }
  dialogWarnings?: ReadonlyArray<PromotionWarningState>
}

export type PromotionDialogDraft = {
  description: string
  discountType: PromotionDiscountType
  discountValue: string
  endDate: string
  kind: PromotionWorkspaceKind
  maxUses: string
  maxUsesPerCustomer: string
  minOrderAmount: string
  name: string
  promoCode: string
  scope: PromotionScope
  startDate: string
  targetItemIds: string[]
  windowMode: PromotionWindowMode
}

type PromotionDialogProps = {
  existingPromoCodes: ReadonlyArray<string>
  isItemOptionsLoading?: boolean
  itemOptions: ReadonlyArray<PromotionDialogTargetItem>
  mode: 'create' | 'edit'
  onOpenChange: (open: boolean) => void
  onSubmit: (values: PromotionDialogDraft) => void
  open: boolean
  promotion: PromotionDialogRecord | null
}

const defaultDraft: PromotionDialogDraft = {
  description: '',
  discountType: 'PERCENTAGE',
  discountValue: '',
  endDate: '',
  kind: 'automatic',
  maxUses: '',
  maxUsesPerCustomer: '',
  minOrderAmount: '',
  name: '',
  promoCode: '',
  scope: 'ORDER',
  startDate: '',
  targetItemIds: [],
  windowMode: 'always',
}

function buildDraft(promotion: PromotionDialogRecord | null): PromotionDialogDraft {
  if (!promotion) {
    return defaultDraft
  }

  return {
    description: promotion.description,
    discountType: promotion.discountType,
    discountValue: promotion.discountValue.toString(),
    endDate: promotion.dateWindow.endDate ?? '',
    kind: promotion.kind,
    maxUses: promotion.usageConstraints.maxUses?.toString() ?? '',
    maxUsesPerCustomer: promotion.usageConstraints.maxUsesPerCustomer?.toString() ?? '',
    minOrderAmount: promotion.usageConstraints.minOrderAmount ?? '',
    name: promotion.name,
    promoCode: promotion.code ?? '',
    scope: promotion.scope,
    startDate: promotion.dateWindow.startDate ?? '',
    targetItemIds: promotion.targetItems.map((targetItem) => targetItem.id),
    windowMode: promotion.dateWindow.mode,
  }
}

function generatePromoCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(
    { length: 8 },
    () => alphabet[Math.floor(Math.random() * alphabet.length)],
  ).join('')
}

function validateDraft(draft: PromotionDialogDraft, options: { hasDuplicateCode: boolean }) {
  if (draft.name.trim().length === 0) {
    return 'Promotion name is required.'
  }

  if (draft.kind === 'code' && draft.promoCode.trim().length === 0) {
    return 'Promo code is required when the application type is CODE_REQUIRED.'
  }

  if (draft.scope === 'ITEM' && draft.targetItemIds.length === 0) {
    return 'Select at least one menu item when the promotion scope is ITEM.'
  }

  if (options.hasDuplicateCode) {
    return 'Promo codes must remain unique within the current restaurant workspace.'
  }

  const discountValue = Number(draft.discountValue)
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return 'Discount value must be greater than zero.'
  }

  if (draft.discountType === 'PERCENTAGE' && discountValue > 100) {
    return 'Percentage discounts must stay between 1 and 100.'
  }

  if (draft.windowMode === 'range') {
    if (!draft.startDate || !draft.endDate) {
      return 'Both start and end dates are required when the promotion uses a date range.'
    }

    if (new Date(draft.endDate).getTime() <= new Date(draft.startDate).getTime()) {
      return 'End date must be later than start date.'
    }
  }

  if (draft.minOrderAmount.length > 0 && Number(draft.minOrderAmount) <= 0) {
    return 'Minimum order amount must be greater than zero when provided.'
  }

  if (draft.maxUses.length > 0 && Number(draft.maxUses) <= 0) {
    return 'Global usage cap must be greater than zero when provided.'
  }

  if (draft.maxUsesPerCustomer.length > 0 && Number(draft.maxUsesPerCustomer) <= 0) {
    return 'Per-customer usage cap must be greater than zero when provided.'
  }

  if (
    draft.maxUses.length > 0 &&
    draft.maxUsesPerCustomer.length > 0 &&
    Number(draft.maxUsesPerCustomer) > Number(draft.maxUses)
  ) {
    return 'Per-customer usage cap cannot exceed the global usage cap.'
  }

  return null
}

function getDialogCopy(mode: 'create' | 'edit', promotion: PromotionDialogRecord | null) {
  if (mode === 'create') {
    return {
      description:
        'Define the promotion behavior, usage caps, date window, and item targeting from the live manager workspace.',
      title: 'Create promotion',
    }
  }

  return {
    description:
      promotion?.description ??
      'Review and refine the current promotion settings and item targeting.',
    title: promotion ? `Edit ${promotion.name}` : 'Edit promotion',
  }
}

function getDiscountSuffix(discountType: PromotionDiscountType) {
  if (discountType === 'PERCENTAGE') {
    return '%'
  }

  return 'TND'
}

export function PromotionDialog({
  existingPromoCodes,
  isItemOptionsLoading = false,
  itemOptions,
  mode,
  onOpenChange,
  onSubmit,
  open,
  promotion,
}: PromotionDialogProps) {
  const [draft, setDraft] = useState<PromotionDialogDraft>(defaultDraft)
  const [validationMessage, setValidationMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setDraft(defaultDraft)
      setValidationMessage(null)
      return
    }

    setDraft(buildDraft(promotion))
    setValidationMessage(null)
  }, [open, promotion])

  const dialogCopy = getDialogCopy(mode, promotion)
  const showCodeField = draft.kind === 'code'
  const showDateRange = draft.windowMode === 'range'
  const isItemScope = draft.scope === 'ITEM'
  const immutableFieldsLocked = mode === 'edit'
  const normalizedPromoCode = draft.promoCode.trim().toUpperCase()
  const availableItemOptions = useMemo(
    () =>
      [...itemOptions].sort((leftValue, rightValue) =>
        leftValue.name.localeCompare(rightValue.name),
      ),
    [itemOptions],
  )
  const promotionItemLookup = useMemo(
    () => new Map((promotion?.targetItems ?? []).map((targetItem) => [targetItem.id, targetItem])),
    [promotion?.targetItems],
  )
  const itemOptionLookup = useMemo(
    () => new Map(availableItemOptions.map((itemOption) => [itemOption.id, itemOption])),
    [availableItemOptions],
  )
  const selectedTargetItems = useMemo(
    () =>
      draft.targetItemIds.map(
        (targetItemId) =>
          itemOptionLookup.get(targetItemId) ??
          promotionItemLookup.get(targetItemId) ?? { id: targetItemId, name: 'Unknown menu item' },
      ),
    [draft.targetItemIds, itemOptionLookup, promotionItemLookup],
  )

  const hasDuplicateCode = useMemo(() => {
    if (draft.kind !== 'code' || normalizedPromoCode.length === 0) {
      return false
    }

    return existingPromoCodes.some((promoCode) => {
      if (promoCode !== normalizedPromoCode) {
        return false
      }

      return promotion?.code?.toUpperCase() !== normalizedPromoCode
    })
  }, [draft.kind, existingPromoCodes, normalizedPromoCode, promotion?.code])

  const warningStates = useMemo(() => {
    const nextStates = new Set<PromotionWarningState>(promotion?.dialogWarnings ?? [])

    if (immutableFieldsLocked) {
      nextStates.add('immutable-field')
    }

    if (hasDuplicateCode) {
      nextStates.add('duplicate-code')
    }

    if (
      draft.windowMode === 'range' &&
      draft.startDate.length > 0 &&
      draft.endDate.length > 0 &&
      new Date(draft.endDate).getTime() <= new Date(draft.startDate).getTime()
    ) {
      nextStates.add('invalid-range')
    }

    if (promotion?.status === 'expired') {
      nextStates.add('expired')
    }

    return Array.from(nextStates)
  }, [
    draft.endDate,
    draft.startDate,
    draft.windowMode,
    hasDuplicateCode,
    immutableFieldsLocked,
    promotion,
  ])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextValidationMessage = validateDraft(draft, { hasDuplicateCode })
    setValidationMessage(nextValidationMessage)

    if (nextValidationMessage) {
      return
    }

    onSubmit({
      ...draft,
      promoCode: draft.promoCode.trim().toUpperCase(),
    })
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='max-h-[calc(100vh-2rem)] overflow-y-auto border-border bg-surface p-0 sm:max-w-5xl'>
        <DialogHeader className='border-b border-neutral-200 bg-white/80 px-6 py-5'>
          <div className='flex items-start gap-4'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
              <TicketPercent aria-hidden='true' className='h-6 w-6' />
            </div>
            <div className='space-y-1'>
              <DialogTitle>{dialogCopy.title}</DialogTitle>
              <DialogDescription className='max-w-3xl text-sm leading-relaxed text-neutral-600'>
                {dialogCopy.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className='grid lg:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.95fr)]'>
            <div className='space-y-6 px-6 py-6'>
              <Alert>
                <AlertTitle>UI-only promotion modal</AlertTitle>
                <AlertDescription>
                  This slice implements the manager-facing modal, scope wording, usage-cap fields,
                  and detail summary presentation. Live CRUD wiring is intentionally deferred.
                </AlertDescription>
              </Alert>

              {validationMessage ? (
                <Alert variant='destructive'>
                  <AlertTitle>Check the promotion details</AlertTitle>
                  <AlertDescription>{validationMessage}</AlertDescription>
                </Alert>
              ) : null}

              {warningStates.map((warningState) => (
                <PromotionErrorState key={warningState} state={warningState} />
              ))}

              <section className='space-y-4'>
                <div className='flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  <Sparkles className='h-4 w-4 text-primary' />
                  Promotion identity
                </div>

                <div className='grid gap-4'>
                  <div className='space-y-2'>
                    <Label htmlFor='manager-promotion-name'>Promotion name</Label>
                    <Input
                      id='manager-promotion-name'
                      maxLength={100}
                      onChange={(event) =>
                        setDraft((current) => ({ ...current, name: event.target.value }))
                      }
                      placeholder='Summer Sale, LUNCH15, Coffee Club'
                      value={draft.name}
                    />
                  </div>

                  <div className='space-y-2'>
                    <Label htmlFor='manager-promotion-description'>Description</Label>
                    <Textarea
                      id='manager-promotion-description'
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                      placeholder='Explain the business intent, service window, or operational note for this campaign.'
                      rows={3}
                      value={draft.description}
                    />
                  </div>
                </div>
              </section>

              <section className='space-y-4'>
                <div className='flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  <TicketPercent className='h-4 w-4 text-primary' />
                  Application type
                </div>

                <RadioGroup
                  className='grid gap-3 sm:grid-cols-2'
                  disabled={immutableFieldsLocked}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      kind: value as PromotionWorkspaceKind,
                      promoCode: value === 'automatic' ? '' : current.promoCode,
                    }))
                  }
                  value={draft.kind}
                >
                  <label
                    className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                    htmlFor='manager-promotion-automatic'
                  >
                    <RadioGroupItem
                      aria-label='Automatic'
                      id='manager-promotion-automatic'
                      value='automatic'
                    />
                    <div>
                      <p className='font-medium text-neutral-dark'>AUTOMATIC</p>
                      <p className='text-sm leading-relaxed text-neutral-500'>
                        Applied without guest input once the order qualifies.
                      </p>
                    </div>
                  </label>

                  <label
                    className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                    htmlFor='manager-promotion-code-required'
                  >
                    <RadioGroupItem
                      aria-label='Code required'
                      id='manager-promotion-code-required'
                      value='code'
                    />
                    <div>
                      <p className='font-medium text-neutral-dark'>CODE_REQUIRED</p>
                      <p className='text-sm leading-relaxed text-neutral-500'>
                        Guests must enter a promo code before the discount is evaluated.
                      </p>
                    </div>
                  </label>
                </RadioGroup>

                {showCodeField ? (
                  <div className='grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end'>
                    <div className='space-y-2'>
                      <Label htmlFor='manager-promotion-code'>Promo code</Label>
                      <Input
                        id='manager-promotion-code'
                        maxLength={50}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            promoCode: event.target.value.toUpperCase(),
                          }))
                        }
                        placeholder='SUMMER2026'
                        value={draft.promoCode}
                      />
                    </div>

                    <Button
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          promoCode: generatePromoCode(),
                        }))
                      }
                      type='button'
                      variant='outline'
                    >
                      Generate code
                    </Button>
                  </div>
                ) : null}
              </section>

              <section className='space-y-4'>
                <div className='flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  <Sparkles className='h-4 w-4 text-primary' />
                  Discount and scope
                </div>

                <div className='grid gap-4 md:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label htmlFor='manager-promotion-discount-type'>Discount type</Label>
                    <Select
                      disabled={immutableFieldsLocked}
                      onValueChange={(value) =>
                        setDraft((current) => ({
                          ...current,
                          discountType: value as PromotionDiscountType,
                        }))
                      }
                      value={draft.discountType}
                    >
                      <SelectTrigger id='manager-promotion-discount-type'>
                        <SelectValue placeholder='Select a discount type' />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='PERCENTAGE'>Percentage</SelectItem>
                        <SelectItem value='FIXED_AMOUNT'>Fixed amount</SelectItem>
                        <SelectItem value='FIXED_PRICE'>Fixed price</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className='space-y-2'>
                    <Label htmlFor='manager-promotion-discount-value'>Discount value</Label>
                    <div className='relative'>
                      <Input
                        id='manager-promotion-discount-value'
                        min={0}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            discountValue: event.target.value,
                          }))
                        }
                        placeholder='15'
                        step='0.01'
                        type='number'
                        value={draft.discountValue}
                      />
                      <span className='pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-neutral-500'>
                        {getDiscountSuffix(draft.discountType)}
                      </span>
                    </div>
                  </div>

                  <div className='space-y-3 md:col-span-2'>
                    <Label>Promotion scope</Label>
                    <RadioGroup
                      className='grid gap-3 sm:grid-cols-2'
                      disabled={immutableFieldsLocked}
                      onValueChange={(value) =>
                        setDraft((current) => ({
                          ...current,
                          scope: value as PromotionScope,
                          targetItemIds: value === 'ORDER' ? [] : current.targetItemIds,
                        }))
                      }
                      value={draft.scope}
                    >
                      <label
                        className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                        htmlFor='manager-promotion-scope-item'
                      >
                        <RadioGroupItem
                          aria-label='Item'
                          id='manager-promotion-scope-item'
                          value='ITEM'
                        />
                        <div>
                          <p className='font-medium text-neutral-dark'>ITEM</p>
                          <p className='text-sm leading-relaxed text-neutral-500'>
                            Discount only the targeted dishes or add-ons.
                          </p>
                        </div>
                      </label>

                      <label
                        className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                        htmlFor='manager-promotion-scope-order'
                      >
                        <RadioGroupItem
                          aria-label='Order'
                          id='manager-promotion-scope-order'
                          value='ORDER'
                        />
                        <div>
                          <p className='font-medium text-neutral-dark'>ORDER</p>
                          <p className='text-sm leading-relaxed text-neutral-500'>
                            Discount the qualifying order total instead of a specific item list.
                          </p>
                        </div>
                      </label>
                    </RadioGroup>
                  </div>

                  <div className='space-y-2 md:col-span-2'>
                    <Label htmlFor='manager-promotion-min-order'>Minimum order amount</Label>
                    <Input
                      disabled={draft.scope === 'ITEM'}
                      id='manager-promotion-min-order'
                      min={0}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          minOrderAmount: event.target.value,
                        }))
                      }
                      placeholder='40.00'
                      step='0.01'
                      type='number'
                      value={draft.minOrderAmount}
                    />
                    <p className='text-sm leading-relaxed text-neutral-500'>
                      Keep this empty when the promotion should activate without a basket threshold.
                    </p>
                  </div>
                </div>

                <div className='rounded-2xl border border-neutral-200 bg-background/80 p-4'>
                  <div className='flex items-center gap-2 text-sm font-semibold text-neutral-dark'>
                    <Clock3 className='h-4 w-4 text-primary' />
                    Item targeting
                  </div>

                  {isItemScope ? (
                    isItemOptionsLoading ? (
                      <p className='mt-3 text-sm leading-relaxed text-neutral-500'>
                        Loading the live menu items for item-target selection.
                      </p>
                    ) : availableItemOptions.length === 0 ? (
                      <p className='mt-3 text-sm leading-relaxed text-neutral-500'>
                        No menu items are currently available for item-target association.
                      </p>
                    ) : (
                      <div className='mt-3 space-y-3'>
                        <div className='grid max-h-52 gap-2 overflow-y-auto rounded-2xl border border-neutral-200 bg-white/80 p-3'>
                          {availableItemOptions.map((targetItem) => {
                            const checked = draft.targetItemIds.includes(targetItem.id)
                            const targetItemCheckboxId = `manager-promotion-target-item-${targetItem.id}`

                            return (
                              <label
                                className='flex cursor-pointer items-start gap-3 rounded-xl border border-neutral-200 bg-background/70 px-3 py-2'
                                htmlFor={targetItemCheckboxId}
                                key={targetItem.id}
                              >
                                <Checkbox
                                  checked={checked}
                                  id={targetItemCheckboxId}
                                  onCheckedChange={(nextValue) => {
                                    const isChecked = nextValue === true

                                    setDraft((current) => ({
                                      ...current,
                                      targetItemIds: isChecked
                                        ? [...new Set([...current.targetItemIds, targetItem.id])]
                                        : current.targetItemIds.filter(
                                            (itemId) => itemId !== targetItem.id,
                                          ),
                                    }))
                                  }}
                                />
                                <div className='space-y-1'>
                                  <p className='font-medium text-neutral-dark'>{targetItem.name}</p>
                                  <p className='text-xs text-neutral-500'>
                                    {targetItem.categoryName ?? 'Uncategorized'}
                                    {targetItem.isAvailable === false
                                      ? ' · currently unavailable'
                                      : ''}
                                  </p>
                                </div>
                              </label>
                            )
                          })}
                        </div>

                        {selectedTargetItems.length > 0 ? (
                          <p className='text-sm leading-relaxed text-neutral-500'>
                            {selectedTargetItems.length} item target
                            {selectedTargetItems.length === 1 ? '' : 's'} selected. Review the
                            summary panel to confirm the final display labels.
                          </p>
                        ) : (
                          <p className='text-sm leading-relaxed text-neutral-500'>
                            Select one or more live menu items to keep the promotion scope aligned
                            to the Task 9 menu workspace.
                          </p>
                        )}
                      </div>
                    )
                  ) : (
                    <p className='mt-3 text-sm leading-relaxed text-neutral-500'>
                      ORDER scope ignores item targeting because the discount applies to the
                      qualifying order total.
                    </p>
                  )}
                </div>
              </section>

              <section className='space-y-4'>
                <div className='flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  <CalendarRange className='h-4 w-4 text-primary' />
                  Date window and usage constraints
                </div>

                <div className='space-y-3'>
                  <Label>Valid period</Label>
                  <RadioGroup
                    className='grid gap-3 sm:grid-cols-2'
                    onValueChange={(value) =>
                      setDraft((current) => ({
                        ...current,
                        windowMode: value as PromotionWindowMode,
                      }))
                    }
                    value={draft.windowMode}
                  >
                    <label
                      className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                      htmlFor='manager-promotion-window-always'
                    >
                      <RadioGroupItem
                        aria-label='Always active'
                        id='manager-promotion-window-always'
                        value='always'
                      />
                      <div>
                        <p className='font-medium text-neutral-dark'>Always active</p>
                        <p className='text-sm leading-relaxed text-neutral-500'>
                          Useful for evergreen campaigns with no fixed end date.
                        </p>
                      </div>
                    </label>

                    <label
                      className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                      htmlFor='manager-promotion-window-range'
                    >
                      <RadioGroupItem
                        aria-label='Date range'
                        id='manager-promotion-window-range'
                        value='range'
                      />
                      <div>
                        <p className='font-medium text-neutral-dark'>Date range</p>
                        <p className='text-sm leading-relaxed text-neutral-500'>
                          Use a start and end date to control the campaign window.
                        </p>
                      </div>
                    </label>
                  </RadioGroup>
                </div>

                {showDateRange ? (
                  <div className='grid gap-4 md:grid-cols-2'>
                    <div className='space-y-2'>
                      <Label htmlFor='manager-promotion-start-date'>Start date</Label>
                      <Input
                        id='manager-promotion-start-date'
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            startDate: event.target.value,
                          }))
                        }
                        type='date'
                        value={draft.startDate}
                      />
                    </div>

                    <div className='space-y-2'>
                      <Label htmlFor='manager-promotion-end-date'>End date</Label>
                      <Input
                        id='manager-promotion-end-date'
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            endDate: event.target.value,
                          }))
                        }
                        type='date'
                        value={draft.endDate}
                      />
                    </div>
                  </div>
                ) : null}

                <div className='grid gap-4 md:grid-cols-3'>
                  <div className='space-y-2'>
                    <Label htmlFor='manager-promotion-max-uses'>Global usage cap</Label>
                    <Input
                      id='manager-promotion-max-uses'
                      min={0}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          maxUses: event.target.value,
                        }))
                      }
                      placeholder='300'
                      type='number'
                      value={draft.maxUses}
                    />
                  </div>

                  <div className='space-y-2'>
                    <Label htmlFor='manager-promotion-max-uses-customer'>Per-customer cap</Label>
                    <Input
                      id='manager-promotion-max-uses-customer'
                      min={0}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          maxUsesPerCustomer: event.target.value,
                        }))
                      }
                      placeholder='2'
                      type='number'
                      value={draft.maxUsesPerCustomer}
                    />
                  </div>

                  <div className='rounded-2xl border border-neutral-200 bg-background/80 p-4'>
                    <p className='text-sm font-medium text-neutral-dark'>Constraint guidance</p>
                    <p className='mt-2 text-sm leading-relaxed text-neutral-500'>
                      Use global caps for campaign budget control and per-customer caps to prevent
                      repeat stacking.
                    </p>
                  </div>
                </div>
              </section>
            </div>

            <div className='border-t border-neutral-200 bg-background/70 p-6 lg:border-l lg:border-t-0'>
              <PromotionSummaryCard
                analytics={promotion?.analytics ?? null}
                applicationKind={draft.kind}
                maxUses={draft.maxUses}
                maxUsesPerCustomer={draft.maxUsesPerCustomer}
                minOrderAmount={draft.minOrderAmount}
                promoCode={draft.promoCode}
                scope={draft.scope}
                targetItems={selectedTargetItems.map((targetItem) => targetItem.name)}
              />
            </div>
          </div>

          <DialogFooter className='border-t border-neutral-200 bg-white/90 px-6 py-4'>
            <Button onClick={() => onOpenChange(false)} type='button' variant='outline'>
              Cancel
            </Button>
            <Button
              className='bg-primary text-primary-foreground hover:bg-primary/90'
              type='submit'
            >
              {mode === 'create' ? 'Save promotion' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
