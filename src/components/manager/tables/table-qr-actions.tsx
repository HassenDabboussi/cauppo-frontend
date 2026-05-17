import { Download, QrCode, RefreshCcw } from 'lucide-react'
import { useState } from 'react'

import { TableErrorState } from '@/components/manager/tables/table-error-state'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type {
  TableQrDownloadFormat,
  TableQrDownloadSize,
  TableWorkspaceRecord,
} from '@/components/manager/tables/table-workspace-types'

type TableQrActionsProps = {
  onDownload: (options: {
    format: TableQrDownloadFormat
    size: TableQrDownloadSize
    table: TableWorkspaceRecord
  }) => void
  onRequestRegenerate: (table: TableWorkspaceRecord) => void
  table: TableWorkspaceRecord
}

export function TableQrActions({ onDownload, onRequestRegenerate, table }: TableQrActionsProps) {
  const [format, setFormat] = useState<TableQrDownloadFormat>('png')
  const [size, setSize] = useState<TableQrDownloadSize>('medium')
  const isMissingQr = !table.qrCodeUrl

  return (
    <div className='space-y-4 rounded-2xl border border-dashed border-neutral-300 bg-background/80 p-4'>
      <div className='flex items-start justify-between gap-4'>
        <div className='space-y-1'>
          <p className='text-sm font-semibold text-neutral-dark'>QR lifecycle</p>
          <p className='text-xs leading-relaxed text-neutral-500'>
            Choose the printable export parameters explicitly, then download the current QR or
            regenerate a new identity when the physical print must be replaced.
          </p>
        </div>
        <div className='flex h-14 w-14 items-center justify-center rounded-2xl border border-neutral-200 bg-surface text-primary'>
          <QrCode className='h-6 w-6' aria-hidden='true' />
        </div>
      </div>

      {isMissingQr ? <TableErrorState kind='missing-qr' tableLabel={table.number} /> : null}
      {table.regenerateRequired ? (
        <TableErrorState kind='regenerate-required' tableLabel={table.number} />
      ) : null}

      <div className='grid gap-4 sm:grid-cols-2'>
        <div className='space-y-2'>
          <Label htmlFor='table-qr-format'>Format</Label>
          <Select
            onValueChange={(value) => setFormat(value as TableQrDownloadFormat)}
            value={format}
          >
            <SelectTrigger className='h-11' id='table-qr-format'>
              <SelectValue placeholder='Select a format' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='png'>PNG</SelectItem>
              <SelectItem value='svg'>SVG</SelectItem>
              <SelectItem value='pdf'>PDF</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className='space-y-2'>
          <Label htmlFor='table-qr-size'>Print size</Label>
          <Select onValueChange={(value) => setSize(value as TableQrDownloadSize)} value={size}>
            <SelectTrigger className='h-11' id='table-qr-size'>
              <SelectValue placeholder='Select a size' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='small'>Small</SelectItem>
              <SelectItem value='medium'>Medium</SelectItem>
              <SelectItem value='large'>Large</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className='flex flex-col gap-3 sm:flex-row'>
        <Button
          className='gap-2'
          disabled={isMissingQr}
          onClick={() => onDownload({ table, format, size })}
          type='button'
          variant='outline'
        >
          <Download className='h-4 w-4' />
          Download current QR
        </Button>
        <Button className='gap-2' onClick={() => onRequestRegenerate(table)} type='button'>
          <RefreshCcw className='h-4 w-4' />
          Regenerate QR
        </Button>
      </div>
    </div>
  )
}
