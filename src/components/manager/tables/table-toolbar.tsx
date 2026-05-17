import { Plus, QrCode, Search } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { TableWorkspaceStatusFilter } from '@/components/manager/tables/table-workspace-types'

type TableToolbarProps = {
  onAddTable: () => void
  onDownloadAllQr: () => void
  onRefreshWorkspace: () => void
  onSearchChange: (value: string) => void
  onStatusFilterChange: (value: TableWorkspaceStatusFilter) => void
  searchValue: string
  statusFilter: TableWorkspaceStatusFilter
}

export function TableToolbar({
  onAddTable,
  onDownloadAllQr,
  onRefreshWorkspace,
  onSearchChange,
  onStatusFilterChange,
  searchValue,
  statusFilter,
}: TableToolbarProps) {
  return (
    <div className='space-y-4'>
      <div className='flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between'>
        <div className='space-y-2'>
          <div className='flex flex-wrap items-center gap-2'>
            <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
              Live table workspace
            </Badge>
            <Badge className='border-amber-200 bg-amber-50 text-amber-900' variant='outline'>
              QR lifecycle explicit
            </Badge>
          </div>
          <div>
            <h1 className='text-2xl font-semibold text-neutral-dark'>Tables</h1>
            <p className='mt-1 max-w-3xl text-sm leading-relaxed text-neutral-500'>
              Manage floor-facing table metadata, activation state, and QR lifecycle messaging
              against the live manager tables contract while keeping recoverable backend gaps
              visible.
            </p>
          </div>
        </div>

        <div className='flex flex-col gap-3 sm:flex-row'>
          <Button className='gap-2' onClick={onRefreshWorkspace} type='button' variant='outline'>
            <QrCode className='h-4 w-4' />
            Refresh tables
          </Button>
          <Button className='gap-2' onClick={onDownloadAllQr} type='button' variant='outline'>
            <QrCode className='h-4 w-4' />
            Download all QR
          </Button>
          <Button
            className='gap-2 bg-primary text-primary-foreground hover:bg-primary/90'
            onClick={onAddTable}
            type='button'
          >
            <Plus className='h-4 w-4' />
            Add table
          </Button>
        </div>
      </div>

      <div className='flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-surface p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between'>
        <div className='relative min-w-0 lg:w-80'>
          <Search className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
          <Input
            className='h-11 pl-9'
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder='Search table number or location'
            value={searchValue}
          />
        </div>

        <Select
          onValueChange={(value) => onStatusFilterChange(value as TableWorkspaceStatusFilter)}
          value={statusFilter}
        >
          <SelectTrigger className='h-11 w-full lg:w-56'>
            <SelectValue placeholder='Filter tables' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All tables</SelectItem>
            <SelectItem value='active'>Active</SelectItem>
            <SelectItem value='occupied'>Occupied</SelectItem>
            <SelectItem value='inactive'>Inactive</SelectItem>
            <SelectItem value='attention'>Needs attention</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
