import { Plus, RefreshCcw, SearchX, Table2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type TablesEmptyStateProps = {
  hasTables: boolean
  onAddTable: () => void
  onClearFilters: () => void
  onRefreshWorkspace: () => void
}

export function TablesEmptyState({
  hasTables,
  onAddTable,
  onClearFilters,
  onRefreshWorkspace,
}: TablesEmptyStateProps) {
  const title = hasTables ? 'No tables match these filters' : 'No tables yet'
  const description = hasTables
    ? 'Adjust the current search or status filter to return to the active table list.'
    : 'Add your first table to start mapping floor positions to QR-based ordering, or refresh the workspace if another manager has already created tables upstream.'

  return (
    <Card className='border-dashed border-neutral-300 bg-background/80 shadow-sm'>
      <CardContent className='flex min-h-72 flex-col items-center justify-center gap-5 p-8 text-center'>
        <div className='flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary'>
          {hasTables ? (
            <SearchX className='h-8 w-8' aria-hidden='true' />
          ) : (
            <Table2 className='h-8 w-8' aria-hidden='true' />
          )}
        </div>

        <div className='space-y-2'>
          <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
            Explicit empty state
          </Badge>
          <h2 className='text-xl font-semibold text-neutral-dark'>{title}</h2>
          <p className='max-w-xl text-sm leading-relaxed text-neutral-500'>{description}</p>
        </div>

        <div className='flex flex-col gap-3 sm:flex-row'>
          <Button
            className='gap-2 bg-primary text-primary-foreground hover:bg-primary/90'
            onClick={onAddTable}
            type='button'
          >
            <Plus className='h-4 w-4' />
            Add table
          </Button>
          {hasTables ? (
            <Button className='gap-2' onClick={onClearFilters} type='button' variant='outline'>
              <RefreshCcw className='h-4 w-4' />
              Clear filters
            </Button>
          ) : (
            <Button className='gap-2' onClick={onRefreshWorkspace} type='button' variant='outline'>
              <RefreshCcw className='h-4 w-4' />
              Refresh workspace
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
