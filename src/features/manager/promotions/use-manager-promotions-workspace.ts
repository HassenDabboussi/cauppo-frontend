import { useCallback, useMemo, useState } from 'react'

import type {
  ManagerPromotionApplicationType,
  ManagerPromotionDetail,
  ManagerPromotionDiscountType,
  ManagerPromotionScope,
} from '../../../../contracts/rest/manager-promotion.contract'
import type { ApiError } from '@/services/api/base-api'
import {
  useActivateManagerPromotionMutation,
  useAddManagerPromotionItemsMutation,
  useCreateManagerPromotionMutation,
  useDeactivateManagerPromotionMutation,
  useDeleteManagerPromotionMutation,
  useManagerMenuWorkspaceQuery,
  useManagerPromotionsWorkspaceQuery,
  useRemoveManagerPromotionItemMutation,
  useUpdateManagerPromotionMutation,
} from '@/services/api/menu-api'

import type {
  PromotionDialogDraft,
  PromotionDialogRecord,
  PromotionDialogTargetItem,
} from '../../../components/manager/promotions/promotion-dialog'
import type { PromotionWarningState } from '../../../components/manager/promotions/promotion-error-state'
import type {
  PromotionWorkspaceRecord,
  PromotionWorkspaceStatus,
} from '../../../components/manager/promotions/promotions-table'

export type PromotionWorkspaceNotice = {
  tone: 'destructive' | 'success' | 'warning'
  title: string
  description: string
} | null

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const toApiErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error === 'string' && error.length > 0) {
    return error
  }
  if (!isRecord(error)) {
    return fallback
  }
  if (typeof error.message === 'string' && error.message.length > 0) {
    return error.message
  }
  if (
    isRecord(error.data) &&
    typeof error.data.message === 'string' &&
    error.data.message.length > 0
  ) {
    return error.data.message
  }
  if (typeof error.error === 'string' && error.error.length > 0) {
    return error.error
  }
  return fallback
}

const evergreenEndDate = '2099-12-31'

const formatCurrency = (value: number) => {
  const formatter = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  })

  return `${formatter.format(value)} TND`
}

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
})

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

const parseIsoDate = (value: string | null | undefined) => {
  if (!value) {
    return null
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const toDateInputValue = (value: string | null | undefined) => (value ? value.slice(0, 10) : '')

const isEvergreenWindow = (endDate: string | null | undefined) => {
  if (!endDate) {
    return false
  }

  return endDate.slice(0, 10) >= evergreenEndDate
}

const isExpiredPromotion = (endDate: string | null | undefined) => {
  const parsedDate = parseIsoDate(endDate)
  if (!parsedDate) {
    return false
  }

  return parsedDate.getTime() < Date.now()
}

const toStartOfDayIso = (value: string) => `${value}T00:00:00.000Z`
const toEndOfDayIso = (value: string) => `${value}T23:59:59.000Z`

const formatValidityLabel = (startDate: string, endDate: string) => {
  if (isEvergreenWindow(endDate)) {
    return 'Always active'
  }

  const parsedStartDate = parseIsoDate(startDate)
  const parsedEndDate = parseIsoDate(endDate)
  if (!parsedStartDate || !parsedEndDate) {
    return 'Date window unavailable'
  }

  return `${shortDateFormatter.format(parsedStartDate)} - ${shortDateFormatter.format(parsedEndDate)}`
}

const formatRelativeTimeLabel = (value: string | null | undefined) => {
  const parsedDate = parseIsoDate(value)
  if (!parsedDate) {
    return 'just now'
  }

  const deltaMilliseconds = parsedDate.getTime() - Date.now()
  const deltaMinutes = Math.round(deltaMilliseconds / 60000)

  if (Math.abs(deltaMinutes) < 60) {
    return relativeTimeFormatter.format(deltaMinutes, 'minute')
  }

  const deltaHours = Math.round(deltaMinutes / 60)
  if (Math.abs(deltaHours) < 48) {
    return relativeTimeFormatter.format(deltaHours, 'hour')
  }

  const deltaDays = Math.round(deltaHours / 24)
  return relativeTimeFormatter.format(deltaDays, 'day')
}

const formatDiscountLabel = (
  discountType: ManagerPromotionDiscountType,
  discountValue: number,
  scope: ManagerPromotionScope,
) => {
  const scopeLabel = scope === 'ITEM' ? 'item' : 'order'

  if (discountType === 'PERCENTAGE') {
    return `${discountValue}% off ${scopeLabel}`
  }

  if (discountType === 'FIXED_PRICE') {
    return `${formatCurrency(discountValue)} fixed ${scopeLabel} price`
  }

  return `${formatCurrency(discountValue)} off ${scopeLabel}`
}

const resolveWorkspaceStatus = (
  promotion: Pick<ManagerPromotionDetail, 'endDate' | 'isActive'> & { status?: string },
): PromotionWorkspaceStatus => {
  if (promotion.status === 'expired' || isExpiredPromotion(promotion.endDate)) {
    return 'expired'
  }

  return promotion.isActive ? 'active' : 'inactive'
}

const resolveCoverageLabel = (
  scope: ManagerPromotionScope,
  minOrderAmount: number | null,
  targetItems: ReadonlyArray<PromotionDialogTargetItem>,
) => {
  if (scope === 'ORDER') {
    return minOrderAmount !== null
      ? `Order-wide promotion with a ${formatCurrency(minOrderAmount)} qualifying threshold.`
      : 'Order-wide promotion with no minimum spend threshold.'
  }

  if (targetItems.length === 0) {
    return 'Item-scoped promotion with no active item targets yet.'
  }

  return `${targetItems.length} menu item target${targetItems.length === 1 ? '' : 's'} aligned to the live manager menu workspace.`
}

const buildTargetLabel = (
  scope: ManagerPromotionScope,
  detail: ManagerPromotionDetail,
  targetItems: ReadonlyArray<PromotionDialogTargetItem>,
) => {
  if (scope === 'ORDER') {
    return detail.minOrderAmount !== null
      ? `Applies to orders above ${formatCurrency(detail.minOrderAmount)}`
      : 'Applies to qualifying order totals'
  }

  if (targetItems.length === 0) {
    return 'No item targets assigned yet'
  }

  if (targetItems.length <= 2) {
    return targetItems.map((item) => item.name).join(', ')
  }

  return `${targetItems[0]?.name ?? 'Unknown item'}, ${targetItems[1]?.name ?? 'Unknown item'} +${targetItems.length - 2} more`
}

const buildDialogRecord = (
  promotion: ManagerPromotionDetail,
  itemLookup: ReadonlyMap<string, PromotionDialogTargetItem>,
  duplicatePromoCodes: ReadonlySet<string>,
): PromotionDialogRecord => {
  const targetItems = promotion.items.map(
    (item) => itemLookup.get(item.id) ?? { id: item.id, name: item.name },
  )
  const status = resolveWorkspaceStatus(promotion)
  const warningStates: PromotionWarningState[] = []

  if (status === 'expired') {
    warningStates.push('expired')
  }
  if (promotion.promoCode && duplicatePromoCodes.has(promotion.promoCode.toUpperCase())) {
    warningStates.push('duplicate-code')
  }
  if (parseIsoDate(promotion.startDate)?.getTime() === parseIsoDate(promotion.endDate)?.getTime()) {
    warningStates.push('invalid-range')
  }

  return {
    id: promotion.id,
    name: promotion.name,
    kind: promotion.applicationType === 'AUTOMATIC' ? 'automatic' : 'code',
    code: promotion.promoCode ?? undefined,
    discountLabel: formatDiscountLabel(
      promotion.discountType,
      promotion.discountValue,
      promotion.scope,
    ),
    validityLabel: formatValidityLabel(promotion.startDate, promotion.endDate),
    status,
    scopeLabel: promotion.scope === 'ITEM' ? 'Item-targeted' : 'Order-wide',
    targetLabel: buildTargetLabel(promotion.scope, promotion, targetItems),
    usageLabel:
      promotion.currentUses > 0 ? `${promotion.currentUses} total uses` : 'No redemptions yet',
    lastUpdatedLabel: formatRelativeTimeLabel(promotion.updatedAt ?? promotion.createdAt),
    rowWarnings: warningStates.length > 0 ? warningStates : undefined,
    analytics: {
      coverageLabel: resolveCoverageLabel(promotion.scope, promotion.minOrderAmount, targetItems),
      currentUses: promotion.stats.totalUses || promotion.currentUses,
      totalDiscountGivenLabel: formatCurrency(promotion.stats.totalDiscountGiven),
      usesThisMonth: promotion.stats.usesThisMonth,
      usesThisWeek: promotion.stats.usesThisWeek,
    },
    dateWindow: {
      mode: isEvergreenWindow(promotion.endDate) ? 'always' : 'range',
      startDate: toDateInputValue(promotion.startDate) || undefined,
      endDate: isEvergreenWindow(promotion.endDate)
        ? undefined
        : toDateInputValue(promotion.endDate) || undefined,
    },
    description: promotion.description,
    discountType: promotion.discountType,
    discountValue: promotion.discountValue,
    scope: promotion.scope,
    targetItems,
    usageConstraints: {
      maxUses: promotion.maxUses ?? undefined,
      maxUsesPerCustomer: promotion.maxUsesPerCustomer ?? undefined,
      minOrderAmount:
        promotion.minOrderAmount !== null ? String(promotion.minOrderAmount) : undefined,
    },
    dialogWarnings: warningStates.length > 0 ? warningStates : undefined,
  }
}

const buildCreateBody = (draft: PromotionDialogDraft) => {
  const startDate =
    draft.windowMode === 'range'
      ? toStartOfDayIso(draft.startDate)
      : toStartOfDayIso(new Date().toISOString().slice(0, 10))
  const endDate =
    draft.windowMode === 'range' ? toEndOfDayIso(draft.endDate) : toEndOfDayIso(evergreenEndDate)

  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    discountType: draft.discountType as ManagerPromotionDiscountType,
    discountValue: Number(draft.discountValue),
    startDate,
    endDate,
    promoCode: draft.kind === 'code' ? draft.promoCode.trim().toUpperCase() : null,
    applicationType: (draft.kind === 'code'
      ? 'CODE_REQUIRED'
      : 'AUTOMATIC') as ManagerPromotionApplicationType,
    scope: draft.scope as ManagerPromotionScope,
    maxUses: draft.maxUses.length > 0 ? Number(draft.maxUses) : null,
    maxUsesPerCustomer:
      draft.maxUsesPerCustomer.length > 0 ? Number(draft.maxUsesPerCustomer) : null,
    minOrderAmount:
      draft.scope === 'ORDER' && draft.minOrderAmount.length > 0
        ? Number(draft.minOrderAmount)
        : null,
    menuItemIds: draft.scope === 'ITEM' ? draft.targetItemIds : undefined,
  }
}

const buildUpdateBody = (draft: PromotionDialogDraft) => ({
  name: draft.name.trim(),
  description: draft.description.trim(),
  discountValue: Number(draft.discountValue),
  startDate:
    draft.windowMode === 'range'
      ? toStartOfDayIso(draft.startDate)
      : toStartOfDayIso(new Date().toISOString().slice(0, 10)),
  endDate:
    draft.windowMode === 'range' ? toEndOfDayIso(draft.endDate) : toEndOfDayIso(evergreenEndDate),
  promoCode: draft.kind === 'code' ? draft.promoCode.trim().toUpperCase() : null,
  maxUses: draft.maxUses.length > 0 ? Number(draft.maxUses) : null,
  maxUsesPerCustomer: draft.maxUsesPerCustomer.length > 0 ? Number(draft.maxUsesPerCustomer) : null,
  minOrderAmount:
    draft.scope === 'ORDER' && draft.minOrderAmount.length > 0
      ? Number(draft.minOrderAmount)
      : null,
})

export function useManagerPromotionsWorkspace() {
  const [notice, setNotice] = useState<PromotionWorkspaceNotice>(null)

  const { data, error, isFetching, isLoading, refetch } = useManagerPromotionsWorkspaceQuery()
  const {
    data: menuData,
    isFetching: isMenuFetching,
    isLoading: isMenuLoading,
    refetch: refetchMenu,
  } = useManagerMenuWorkspaceQuery()
  const [createPromotion, createPromotionState] = useCreateManagerPromotionMutation()
  const [updatePromotion, updatePromotionState] = useUpdateManagerPromotionMutation()
  const [deletePromotion, deletePromotionState] = useDeleteManagerPromotionMutation()
  const [activatePromotion, activatePromotionState] = useActivateManagerPromotionMutation()
  const [deactivatePromotion, deactivatePromotionState] = useDeactivateManagerPromotionMutation()
  const [addPromotionItems, addPromotionItemsState] = useAddManagerPromotionItemsMutation()
  const [removePromotionItem, removePromotionItemState] = useRemoveManagerPromotionItemMutation()

  const menuItemOptions = useMemo<ReadonlyArray<PromotionDialogTargetItem>>(
    () =>
      (menuData?.items ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        categoryName: item.categoryName,
        isAvailable: item.isAvailable,
      })),
    [menuData?.items],
  )

  const menuItemLookup = useMemo(
    () => new Map(menuItemOptions.map((item) => [item.id, item])),
    [menuItemOptions],
  )

  const duplicatePromoCodes = useMemo(() => {
    const counts = new Map<string, number>()
    for (const promotion of data?.promotions ?? []) {
      if (!promotion.promoCode) {
        continue
      }
      const normalizedCode = promotion.promoCode.toUpperCase()
      counts.set(normalizedCode, (counts.get(normalizedCode) ?? 0) + 1)
    }

    return new Set(
      Array.from(counts.entries())
        .filter(([, count]) => count > 1)
        .map(([code]) => code),
    )
  }, [data?.promotions])

  const promotions = useMemo<ReadonlyArray<PromotionDialogRecord>>(
    () =>
      (data?.details ?? []).map((promotion) =>
        buildDialogRecord(promotion, menuItemLookup, duplicatePromoCodes),
      ),
    [data?.details, duplicatePromoCodes, menuItemLookup],
  )

  const promotionLookup = useMemo(
    () => new Map(promotions.map((promotion) => [promotion.id, promotion])),
    [promotions],
  )

  const summary = useMemo(() => {
    const expiringSoon = promotions.filter((promotion) => {
      if (
        promotion.status === 'expired' ||
        promotion.dateWindow.mode !== 'range' ||
        !promotion.dateWindow.endDate
      ) {
        return false
      }

      const endDate = parseIsoDate(`${promotion.dateWindow.endDate}T23:59:59.000Z`)
      if (!endDate) {
        return false
      }

      const daysUntilEnd = (endDate.getTime() - Date.now()) / 86400000
      return daysUntilEnd >= 0 && daysUntilEnd <= 7
    }).length

    return {
      total: promotions.length,
      active:
        data?.summary.activeCount ??
        promotions.filter((promotion) => promotion.status === 'active').length,
      codeRequired: promotions.filter((promotion) => promotion.kind === 'code').length,
      expiringSoon,
    }
  }, [data?.summary.activeCount, promotions])

  const existingPromoCodes = useMemo(
    () =>
      promotions
        .map((promotion) => promotion.code?.toUpperCase())
        .filter((promotionCode): promotionCode is string => Boolean(promotionCode)),
    [promotions],
  )

  const isMutating =
    createPromotionState.isLoading ||
    updatePromotionState.isLoading ||
    deletePromotionState.isLoading ||
    activatePromotionState.isLoading ||
    deactivatePromotionState.isLoading ||
    addPromotionItemsState.isLoading ||
    removePromotionItemState.isLoading

  const errorMessage = useMemo(() => {
    if (!error) {
      return null
    }

    return toApiErrorMessage(
      error as ApiError,
      'The manager promotions workspace could not be loaded.',
    )
  }, [error])

  const clearNotice = useCallback(() => {
    setNotice(null)
  }, [])

  const refreshWorkspace = useCallback(async () => {
    const [promotionRefresh, menuRefresh] = await Promise.all([refetch(), refetchMenu()])

    if ('error' in promotionRefresh && promotionRefresh.error) {
      setNotice({
        tone: 'destructive',
        title: 'Workspace refresh failed',
        description: toApiErrorMessage(
          promotionRefresh.error,
          'The promotions workspace could not be refreshed from menu-service.',
        ),
      })
      return false
    }

    if ('error' in menuRefresh && menuRefresh.error) {
      setNotice({
        tone: 'warning',
        title: 'Promotion data refreshed with menu fallback warning',
        description: toApiErrorMessage(
          menuRefresh.error,
          'Promotion data refreshed, but the menu workspace could not be refreshed for item-target labels.',
        ),
      })
      return false
    }

    return true
  }, [refetch, refetchMenu])

  const savePromotion = useCallback(
    async (draft: PromotionDialogDraft, currentPromotion: PromotionDialogRecord | null) => {
      try {
        if (!currentPromotion) {
          await createPromotion(buildCreateBody(draft)).unwrap()
          await refreshWorkspace()
          setNotice({
            tone: 'success',
            title: 'Promotion created',
            description: `${draft.name.trim()} was created and is now available in the manager promotions workspace.`,
          })
          return true
        }

        await updatePromotion({
          promotionId: currentPromotion.id,
          body: buildUpdateBody(draft),
        }).unwrap()

        if (currentPromotion.scope === 'ITEM') {
          const currentItemIds = new Set(currentPromotion.targetItems.map((item) => item.id))
          const nextItemIds = new Set(draft.targetItemIds)

          const menuItemIdsToAdd = Array.from(nextItemIds).filter(
            (itemId) => !currentItemIds.has(itemId),
          )
          const menuItemIdsToRemove = Array.from(currentItemIds).filter(
            (itemId) => !nextItemIds.has(itemId),
          )

          if (menuItemIdsToAdd.length > 0) {
            await addPromotionItems({
              promotionId: currentPromotion.id,
              body: { menuItemIds: menuItemIdsToAdd },
            }).unwrap()
          }

          if (menuItemIdsToRemove.length > 0) {
            await Promise.all(
              menuItemIdsToRemove.map((itemId) =>
                removePromotionItem({ itemId, promotionId: currentPromotion.id }).unwrap(),
              ),
            )
          }
        }

        await refreshWorkspace()
        setNotice({
          tone: 'success',
          title: 'Promotion updated',
          description: `${draft.name.trim()} was updated and item-target associations were synchronized with the live menu data.`,
        })
        return true
      } catch (saveError) {
        setNotice({
          tone: 'destructive',
          title: 'Promotion save failed',
          description: toApiErrorMessage(saveError, 'The promotion could not be saved.'),
        })
        return false
      }
    },
    [addPromotionItems, createPromotion, refreshWorkspace, removePromotionItem, updatePromotion],
  )

  const togglePromotion = useCallback(
    async (promotion: PromotionWorkspaceRecord) => {
      try {
        if (promotion.status === 'active') {
          await deactivatePromotion({ promotionId: promotion.id }).unwrap()
        } else {
          await activatePromotion({ promotionId: promotion.id }).unwrap()
        }

        await refreshWorkspace()
        setNotice({
          tone: 'success',
          title: promotion.status === 'active' ? 'Promotion deactivated' : 'Promotion activated',
          description:
            promotion.status === 'active'
              ? `${promotion.name} will no longer affect future order pricing calculations.`
              : `${promotion.name} is now active for future order pricing calculations.`,
        })
        return true
      } catch (toggleError) {
        setNotice({
          tone: 'destructive',
          title:
            promotion.status === 'active'
              ? 'Promotion deactivation failed'
              : 'Promotion activation failed',
          description: toApiErrorMessage(toggleError, 'The promotion status could not be updated.'),
        })
        return false
      }
    },
    [activatePromotion, deactivatePromotion, refreshWorkspace],
  )

  const removePromotion = useCallback(
    async (promotion: PromotionWorkspaceRecord) => {
      try {
        await deletePromotion({ promotionId: promotion.id }).unwrap()
        await refreshWorkspace()
        setNotice({
          tone: 'warning',
          title: 'Promotion deleted',
          description: `${promotion.name} was removed from the active manager promotions list.`,
        })
        return true
      } catch (deleteError) {
        setNotice({
          tone: 'destructive',
          title: 'Promotion delete failed',
          description: toApiErrorMessage(deleteError, 'The promotion could not be deleted.'),
        })
        return false
      }
    },
    [deletePromotion, refreshWorkspace],
  )

  return {
    clearNotice,
    errorMessage,
    existingPromoCodes,
    getPromotionById: (promotionId: string) => promotionLookup.get(promotionId) ?? null,
    isFetching: isFetching || isMenuFetching,
    isItemOptionsLoading: isMenuLoading || isMenuFetching,
    isLoading: isLoading || isMenuLoading,
    isMutating,
    menuItemOptions,
    notice,
    promotions,
    removePromotion,
    savePromotion,
    summary,
    togglePromotion,
  }
}
