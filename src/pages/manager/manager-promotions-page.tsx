import { CalendarRange, Clock3, Sparkles, TicketPercent } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { useManagerPromotionsWorkspace } from '@/features/manager/promotions/use-manager-promotions-workspace'
import {
  PromotionErrorState,
  type PromotionWarningState,
} from '@/components/manager/promotions/promotion-error-state'
import {
  PromotionDialog,
  type PromotionDialogRecord,
} from '@/components/manager/promotions/promotion-dialog'
import { PromotionStatusBadge } from '@/components/manager/promotions/promotion-status-badge'
import {
  PromotionsTable,
  type PromotionRowAction,
  type PromotionWorkspaceRecord,
  type PromotionWorkspaceStatusTab,
  type PromotionWorkspaceTypeFilter,
} from '@/components/manager/promotions/promotions-table'
import { PromotionsToolbar } from '@/components/manager/promotions/promotions-toolbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const PAGE_SIZE = 10

type DialogMode = 'create' | 'edit' | 'toggle' | 'delete'

type DialogState = {
  mode: DialogMode
  record: PromotionDialogRecord | null
}

function getActionWarningStates(state: DialogState | null): PromotionWarningState[] {
  if (!state?.record || state.mode !== 'toggle') {
    return []
  }

  if (state.record.status === 'active') {
    return ['deactivation']
  }

  if (state.record.status === 'expired') {
    return ['expired', 'activation']
  }

  return ['activation']
}

function getDialogCopy(state: DialogState | null) {
  if (!state) {
    return null
  }

  if (!state.record) {
    return null
  }

  if (state.mode === 'toggle') {
    return {
      title: `${state.record.status === 'active' ? 'Deactivate' : 'Activate'} ${state.record.name}`,
      description:
        state.record.status === 'active'
          ? 'This will stop the promotion from affecting future order calculations. Existing orders remain unchanged.'
          : 'This will make the promotion available for future order calculations if the campaign is still within its valid date window.',
      confirmLabel:
        state.record.status === 'active' ? 'Deactivate promotion' : 'Activate promotion',
    }
  }

  return {
    title: `Delete ${state.record.name}`,
    description:
      'Deleting a promotion removes it from future pricing calculations and hides it from the active manager promotions list.',
    confirmLabel: 'Delete promotion',
  }
}

export function ManagerPromotionsPage() {
  const promotionsWorkspace = useManagerPromotionsWorkspace()
  const [searchValue, setSearchValue] = useState('')
  const [statusTab, setStatusTab] = useState<PromotionWorkspaceStatusTab>('all')
  const [typeFilter, setTypeFilter] = useState<PromotionWorkspaceTypeFilter>('all')
  const [page, setPage] = useState(1)
  const [dialogState, setDialogState] = useState<DialogState | null>(null)

  const filteredPromotions = useMemo(() => {
    const normalizedSearch = searchValue.trim().toLowerCase()

    return promotionsWorkspace.promotions.filter((promotion) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        `${promotion.name} ${promotion.code ?? ''} ${promotion.targetLabel}`
          .toLowerCase()
          .includes(normalizedSearch)

      const matchesStatus = statusTab === 'all' ? true : promotion.status === statusTab
      const matchesType = typeFilter === 'all' ? true : promotion.kind === typeFilter

      return matchesSearch && matchesStatus && matchesType
    })
  }, [searchValue, statusTab, typeFilter, promotionsWorkspace.promotions])

  useEffect(() => {
    const filterResetKey = `${searchValue}:${statusTab}:${typeFilter}`

    setPage(filterResetKey ? 1 : 1)
  }, [searchValue, statusTab, typeFilter])

  const paginatedPromotions = useMemo(() => {
    const startIndex = (page - 1) * PAGE_SIZE
    return filteredPromotions.slice(startIndex, startIndex + PAGE_SIZE)
  }, [filteredPromotions, page])

  const pageCount = Math.max(1, Math.ceil(filteredPromotions.length / PAGE_SIZE))

  useEffect(() => {
    if (page > pageCount) {
      setPage(pageCount)
    }
  }, [page, pageCount])

  const dialogCopy = getDialogCopy(dialogState)
  const actionWarningStates = getActionWarningStates(dialogState)

  const handleTableAction = (record: PromotionWorkspaceRecord, action: PromotionRowAction) => {
    promotionsWorkspace.clearNotice()

    const dialogRecord = promotionsWorkspace.getPromotionById(record.id)

    setDialogState({
      mode: action,
      record: dialogRecord,
    })
  }

  return (
    <>
      <div className='space-y-6'>
        <Card className='overflow-hidden border-primary/15 bg-[linear-gradient(135deg,rgba(138,155,92,0.12),rgba(201,162,39,0.10),rgba(255,255,255,0.96))] shadow-sm'>
          <CardContent className='flex flex-col gap-5 p-6 lg:flex-row lg:items-start lg:justify-between'>
            <div className='space-y-3'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  Manager promotions workspace
                </Badge>
                <Badge
                  className='border-neutral-200 bg-surface text-neutral-dark'
                  variant='outline'
                >
                  Live adapters connected
                </Badge>
              </div>
              <div className='space-y-2'>
                <h1 className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                  Promotions
                </h1>
                <p className='max-w-3xl text-sm leading-relaxed text-neutral-600'>
                  Shape campaign visibility, promo-code readiness, activation, and detail analytics
                  from one route with live promotion and menu adapters.
                </p>
              </div>
            </div>

            <div className='grid gap-3 sm:grid-cols-3 xl:grid-cols-4'>
              <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
                <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  Promotions
                </p>
                <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                  {promotionsWorkspace.summary.total}
                </p>
                <p className='mt-1 text-sm text-neutral-500'>
                  Live records spanning order and item scopes.
                </p>
              </div>
              <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
                <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  Active now
                </p>
                <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                  {promotionsWorkspace.summary.active}
                </p>
                <p className='mt-1 text-sm text-neutral-500'>
                  Campaigns currently affecting future pricing calculations.
                </p>
              </div>
              <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
                <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  Code required
                </p>
                <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                  {promotionsWorkspace.summary.codeRequired}
                </p>
                <p className='mt-1 text-sm text-neutral-500'>
                  Promo-code campaigns with live uniqueness checks.
                </p>
              </div>
              <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
                <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  Ending soon
                </p>
                <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                  {promotionsWorkspace.summary.expiringSoon}
                </p>
                <p className='mt-1 text-sm text-neutral-500'>
                  Campaigns with a closing window in the next 7 days.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {promotionsWorkspace.notice ? (
          <Card
            className={
              promotionsWorkspace.notice.tone === 'destructive'
                ? 'border-red-200 bg-red-50 shadow-sm'
                : promotionsWorkspace.notice.tone === 'warning'
                  ? 'border-amber-200 bg-amber-50 shadow-sm'
                  : 'border-primary/15 bg-primary/5 shadow-sm'
            }
          >
            <CardContent className='flex items-start gap-3 p-4 text-sm text-neutral-700'>
              <Sparkles className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
              <div className='space-y-1'>
                <p className='font-medium text-neutral-dark'>{promotionsWorkspace.notice.title}</p>
                <p>{promotionsWorkspace.notice.description}</p>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {promotionsWorkspace.errorMessage ? (
          <Card className='border-red-200 bg-red-50 shadow-sm'>
            <CardContent className='p-4'>
              <p className='text-sm font-medium text-red-800'>Promotions workspace load failed</p>
              <p className='mt-1 text-sm text-red-700'>{promotionsWorkspace.errorMessage}</p>
            </CardContent>
          </Card>
        ) : null}

        <PromotionsToolbar
          filteredCount={filteredPromotions.length}
          onAddPromotion={() => {
            promotionsWorkspace.clearNotice()
            setDialogState({ mode: 'create', record: null })
          }}
          onSearchChange={setSearchValue}
          onStatusTabChange={setStatusTab}
          onTypeFilterChange={setTypeFilter}
          searchValue={searchValue}
          statusTab={statusTab}
          totalCount={promotionsWorkspace.promotions.length}
          typeFilter={typeFilter}
        />

        <div className='grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]'>
          <PromotionsTable
            onAction={handleTableAction}
            onPageChange={setPage}
            page={page}
            pageCount={pageCount}
            records={paginatedPromotions}
            totalCount={filteredPromotions.length}
          />

          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardContent className='space-y-5 p-6'>
              <div className='space-y-2'>
                <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  Shell guidance
                </p>
                <h2 className='text-xl font-semibold text-neutral-dark'>
                  Keep the next promotions slices focused
                </h2>
              </div>

              <div className='space-y-4 text-sm leading-relaxed text-neutral-600'>
                <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                  <div className='flex items-start gap-3'>
                    <TicketPercent className='mt-0.5 h-4 w-4 text-primary' />
                    <div>
                      <p className='font-medium text-neutral-dark'>
                        Automatic versus code-required
                      </p>
                      <p>
                        The modal now saves either AUTOMATIC or CODE_REQUIRED promotions directly
                        through the manager promotions adapter.
                      </p>
                    </div>
                  </div>
                </div>

                <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                  <div className='flex items-start gap-3'>
                    <CalendarRange className='mt-0.5 h-4 w-4 text-primary' />
                    <div>
                      <p className='font-medium text-neutral-dark'>
                        ITEM versus ORDER stays explicit
                      </p>
                      <p>
                        Item-scoped promotions synchronize against the live Task 9 menu data, while
                        order-scoped promotions work against the qualifying basket total.
                      </p>
                    </div>
                  </div>
                </div>

                <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                  <div className='flex items-start gap-3'>
                    <Clock3 className='mt-0.5 h-4 w-4 text-primary' />
                    <div>
                      <p className='font-medium text-neutral-dark'>
                        Detail analytics summary is visible
                      </p>
                      <p>
                        Edit mode now shows the existing detail stats contract, including
                        `current_uses`, weekly usage, monthly usage, and total discount given.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <PromotionDialog
        existingPromoCodes={promotionsWorkspace.existingPromoCodes}
        isItemOptionsLoading={promotionsWorkspace.isItemOptionsLoading}
        itemOptions={promotionsWorkspace.menuItemOptions}
        mode={dialogState?.mode === 'edit' ? 'edit' : 'create'}
        onOpenChange={(open) => {
          if (!open) {
            setDialogState(null)
          }
        }}
        onSubmit={async (draft) => {
          const saved = await promotionsWorkspace.savePromotion(
            draft,
            dialogState?.mode === 'edit' ? dialogState.record : null,
          )
          if (saved) {
            setDialogState(null)
          }
        }}
        open={dialogState?.mode === 'create' || dialogState?.mode === 'edit'}
        promotion={dialogState?.mode === 'edit' ? dialogState.record : null}
      />

      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            setDialogState(null)
          }
        }}
        open={dialogState?.mode === 'toggle' || dialogState?.mode === 'delete'}
      >
        <DialogContent className='max-w-xl'>
          <DialogHeader>
            <DialogTitle>{dialogCopy?.title}</DialogTitle>
            <DialogDescription>{dialogCopy?.description}</DialogDescription>
          </DialogHeader>

          {dialogState?.record ? (
            <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  {dialogState.record.kind === 'automatic' ? 'Automatic' : 'Promo code'}
                </Badge>
                <PromotionStatusBadge status={dialogState.record.status} />
              </div>

              <div className='mt-4 space-y-3'>
                {actionWarningStates.map((warningState) => (
                  <PromotionErrorState key={warningState} state={warningState} />
                ))}
                {dialogState.record.rowWarnings?.map((warningState) => (
                  <PromotionErrorState key={`row-${warningState}`} state={warningState} />
                ))}
              </div>

              <div className='mt-4 space-y-2 text-sm text-neutral-600'>
                <p className='font-medium text-neutral-dark'>{dialogState.record.name}</p>
                <p>{dialogState.record.discountLabel}</p>
                <p>{dialogState.record.validityLabel}</p>
                <p>{dialogState.record.targetLabel}</p>
              </div>
            </div>
          ) : (
            <div className='rounded-2xl border border-dashed border-neutral-300 bg-background px-4 py-5 text-sm text-neutral-500'>
              The dialog scaffold is intentionally lightweight for 12.1. Promotion form fields,
              analytics summary cards, and validation rules arrive in the next designer slice.
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setDialogState(null)} type='button' variant='outline'>
              Close
            </Button>
            <Button
              disabled={promotionsWorkspace.isMutating}
              onClick={async () => {
                if (!dialogState?.record) {
                  setDialogState(null)
                  return
                }

                const succeeded =
                  dialogState.mode === 'toggle'
                    ? await promotionsWorkspace.togglePromotion(dialogState.record)
                    : await promotionsWorkspace.removePromotion(dialogState.record)

                if (succeeded) {
                  setDialogState(null)
                }
              }}
              type='button'
            >
              {dialogCopy?.confirmLabel ?? 'Close scaffold'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
