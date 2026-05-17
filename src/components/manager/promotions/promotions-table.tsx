import { CalendarRange, PauseCircle, PencilLine, PlayCircle, Trash2 } from 'lucide-react'

import {
  PromotionErrorState,
  type PromotionWarningState,
} from '@/components/manager/promotions/promotion-error-state'
import {
  PromotionStatusBadge,
  type PromotionWorkspaceStatus,
} from '@/components/manager/promotions/promotion-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export type PromotionWorkspaceKind = 'automatic' | 'code'
export type PromotionWorkspaceStatusTab = 'all' | PromotionWorkspaceStatus
export type PromotionWorkspaceTypeFilter = 'all' | PromotionWorkspaceKind
export type { PromotionWorkspaceStatus }

export type PromotionWorkspaceRecord = {
  id: string
  name: string
  kind: PromotionWorkspaceKind
  discountLabel: string
  validityLabel: string
  status: PromotionWorkspaceStatus
  scopeLabel: string
  targetLabel: string
  usageLabel: string
  lastUpdatedLabel: string
  rowWarnings?: ReadonlyArray<PromotionWarningState>
  code?: string
}

export type PromotionRowAction = 'edit' | 'toggle' | 'delete'

type PromotionsTableProps = {
  records: ReadonlyArray<PromotionWorkspaceRecord>
  page: number
  pageCount: number
  totalCount: number
  onAction: (record: PromotionWorkspaceRecord, action: PromotionRowAction) => void
  onPageChange: (page: number) => void
}

function getKindBadgeClassName(kind: PromotionWorkspaceKind) {
  return kind === 'automatic'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : 'border-sky-200 bg-sky-50 text-sky-700'
}

export function PromotionsTable({
  records,
  page,
  pageCount,
  totalCount,
  onAction,
  onPageChange,
}: PromotionsTableProps) {
  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardContent className='p-0'>
        <div className='flex flex-col gap-3 border-b border-neutral-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between'>
          <div className='space-y-1'>
            <h2 className='text-lg font-semibold text-neutral-dark'>Promotions table</h2>
            <p className='text-sm text-neutral-500'>
              Review active campaigns, promo-code offers, and inactive drafts from the live manager
              promotions adapter.
            </p>
          </div>

          <Badge className='border-neutral-200 bg-background text-neutral-600' variant='outline'>
            {totalCount} visible promotions
          </Badge>
        </div>

        <Table>
          <TableHeader>
            <TableRow className='bg-background/70'>
              <TableHead>Promotion</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead className='hidden lg:table-cell'>Valid period</TableHead>
              <TableHead className='hidden xl:table-cell'>Usage</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className='text-right'>Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell className='py-10 text-center text-sm text-neutral-500' colSpan={7}>
                  No promotions match the current search and filter combination.
                </TableCell>
              </TableRow>
            ) : null}

            {records.map((record) => {
              const toggleLabel = record.status === 'active' ? 'Deactivate' : 'Activate'
              const toggleIcon = record.status === 'active' ? PauseCircle : PlayCircle
              const ToggleIcon = toggleIcon

              return (
                <TableRow className='hover:bg-background/80' key={record.id}>
                  <TableCell>
                    <div className='space-y-1.5'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <p className='font-medium text-neutral-dark'>{record.name}</p>
                        {record.code ? (
                          <span className='rounded-full bg-neutral-100 px-2.5 py-1 font-mono text-[11px] text-neutral-600'>
                            {record.code}
                          </span>
                        ) : null}
                      </div>
                      <p className='text-sm text-neutral-500'>{record.targetLabel}</p>
                      <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                        {record.scopeLabel} · Updated {record.lastUpdatedLabel}
                      </p>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className='flex flex-col gap-2'>
                      <Badge
                        className={cn('w-fit', getKindBadgeClassName(record.kind))}
                        variant='outline'
                      >
                        {record.kind === 'automatic' ? 'Auto' : 'Code'}
                      </Badge>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className='space-y-1'>
                      <p className='font-medium text-neutral-dark'>{record.discountLabel}</p>
                      <p className='text-xs uppercase tracking-[0.14em] text-neutral-400'>
                        Promo rule
                      </p>
                    </div>
                  </TableCell>

                  <TableCell className='hidden lg:table-cell'>
                    <div className='flex items-start gap-2 text-sm text-neutral-500'>
                      <CalendarRange className='mt-0.5 h-4 w-4 text-neutral-400' />
                      <span>{record.validityLabel}</span>
                    </div>
                  </TableCell>

                  <TableCell className='hidden xl:table-cell'>
                    <span className='text-sm text-neutral-500'>{record.usageLabel}</span>
                  </TableCell>

                  <TableCell>
                    <div className='space-y-2'>
                      <PromotionStatusBadge status={record.status} />
                      {record.rowWarnings?.map((warningState) => (
                        <PromotionErrorState
                          key={`${record.id}-${warningState}`}
                          presentation='inline'
                          state={warningState}
                        />
                      ))}
                    </div>
                  </TableCell>

                  <TableCell className='text-right'>
                    <div className='flex flex-wrap justify-end gap-2'>
                      <Button
                        aria-label={`Edit ${record.name}`}
                        onClick={() => onAction(record, 'edit')}
                        size='sm'
                        type='button'
                        variant='outline'
                      >
                        <PencilLine className='h-4 w-4' />
                        Edit
                      </Button>
                      <Button
                        aria-label={`${toggleLabel} ${record.name}`}
                        disabled={record.status === 'expired'}
                        onClick={() => onAction(record, 'toggle')}
                        size='sm'
                        type='button'
                        variant='outline'
                      >
                        <ToggleIcon className='h-4 w-4' />
                        {record.status === 'expired' ? 'Expired' : toggleLabel}
                      </Button>
                      <Button
                        aria-label={`Delete ${record.name}`}
                        onClick={() => onAction(record, 'delete')}
                        size='sm'
                        type='button'
                        variant='ghost'
                      >
                        <Trash2 className='h-4 w-4 text-red-500' />
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>

        <div className='flex flex-col gap-3 border-t border-neutral-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between'>
          <p className='text-sm text-neutral-500'>
            Page {page} of {pageCount}
          </p>

          <div className='flex flex-wrap items-center justify-end gap-2'>
            <Button
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              size='sm'
              type='button'
              variant='outline'
            >
              Previous
            </Button>
            {Array.from({ length: pageCount }, (_, index) => {
              const nextPage = index + 1

              return (
                <Button
                  className={
                    page === nextPage ? 'border-primary/30 bg-primary/10 text-primary' : undefined
                  }
                  key={nextPage}
                  onClick={() => onPageChange(nextPage)}
                  size='sm'
                  type='button'
                  variant='outline'
                >
                  {nextPage}
                </Button>
              )
            })}
            <Button
              disabled={page >= pageCount}
              onClick={() => onPageChange(page + 1)}
              size='sm'
              type='button'
              variant='outline'
            >
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
