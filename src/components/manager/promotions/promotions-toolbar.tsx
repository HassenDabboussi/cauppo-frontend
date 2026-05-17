import { Plus, Search, Sparkles, TicketPercent } from 'lucide-react'

import type {
  PromotionWorkspaceStatusTab,
  PromotionWorkspaceTypeFilter,
} from '@/components/manager/promotions/promotions-table'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

const statusTabs: ReadonlyArray<{ value: PromotionWorkspaceStatusTab; label: string }> = [
  { value: 'all', label: 'All promotions' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'expired', label: 'Expired' },
]

const typeFilters: ReadonlyArray<{ value: PromotionWorkspaceTypeFilter; label: string }> = [
  { value: 'all', label: 'All types' },
  { value: 'automatic', label: 'Automatic' },
  { value: 'code', label: 'Promo code' },
]

type PromotionsToolbarProps = {
  filteredCount: number
  onAddPromotion: () => void
  onSearchChange: (value: string) => void
  onStatusTabChange: (value: PromotionWorkspaceStatusTab) => void
  onTypeFilterChange: (value: PromotionWorkspaceTypeFilter) => void
  searchValue: string
  statusTab: PromotionWorkspaceStatusTab
  totalCount: number
  typeFilter: PromotionWorkspaceTypeFilter
}

export function PromotionsToolbar({
  filteredCount,
  onAddPromotion,
  onSearchChange,
  onStatusTabChange,
  onTypeFilterChange,
  searchValue,
  statusTab,
  totalCount,
  typeFilter,
}: PromotionsToolbarProps) {
  const searchInputId = 'manager-promotions-search'

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardContent className='space-y-5 p-6'>
        <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
          <div className='space-y-2'>
            <div className='flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500'>
              <Sparkles className='h-4 w-4 text-primary' />
              Promotions control lane
            </div>
            <p className='max-w-3xl text-sm leading-relaxed text-neutral-500'>
              Search existing campaigns, narrow by delivery type, and manage live promotion reads
              and write actions.
            </p>
          </div>

          <Button className='w-full sm:w-auto' onClick={onAddPromotion} type='button'>
            <Plus className='h-4 w-4' />
            Add promotion
          </Button>
        </div>

        <Tabs
          onValueChange={(value) => onStatusTabChange(value as PromotionWorkspaceStatusTab)}
          value={statusTab}
        >
          <TabsList className='flex h-auto w-full flex-wrap justify-start gap-2 rounded-2xl border border-neutral-200 bg-background p-2'>
            {statusTabs.map((tab) => (
              <TabsTrigger
                className='rounded-xl border border-transparent px-3 py-2 data-[state=active]:border-primary/30 data-[state=active]:bg-primary data-[state=active]:text-white'
                key={tab.value}
                value={tab.value}
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto]'>
          <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center'>
            <div className='relative block'>
              <label className='sr-only' htmlFor={searchInputId}>
                Search promotions
              </label>
              <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400' />
              <Input
                className='pl-9'
                id={searchInputId}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder='Search by promotion name, code, or target'
                value={searchValue}
              />
            </div>

            <div className='flex flex-wrap gap-2'>
              {typeFilters.map((filter) => (
                <Button
                  className={cn(
                    'rounded-full',
                    typeFilter === filter.value
                      ? 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/15'
                      : undefined,
                  )}
                  key={filter.value}
                  onClick={() => onTypeFilterChange(filter.value)}
                  type='button'
                  variant='outline'
                >
                  <TicketPercent className='h-4 w-4' />
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>

          <div className='rounded-2xl border border-neutral-200 bg-background px-4 py-3 text-sm text-neutral-500'>
            Showing <span className='font-semibold text-neutral-dark'>{filteredCount}</span> of{' '}
            <span className='font-semibold text-neutral-dark'>{totalCount}</span> promotions
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
