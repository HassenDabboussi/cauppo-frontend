import { Download, MoreHorizontal, Pencil, QrCode, RefreshCcw, Trash2 } from 'lucide-react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TableStatusBadge } from '@/components/manager/tables/table-status-badge'
import type { TableWorkspaceRecord } from '@/components/manager/tables/table-workspace-types'

type TablesTableProps = {
  onDeleteTable: (tableId: string) => void
  onDownloadQr: (table: TableWorkspaceRecord) => void
  onEditTable: (tableId: string) => void
  onRequestRegenerate: (table: TableWorkspaceRecord) => void
  tables: ReadonlyArray<TableWorkspaceRecord>
}

export function TablesTable({
  onDeleteTable,
  onDownloadQr,
  onEditTable,
  onRequestRegenerate,
  tables,
}: TablesTableProps) {
  return (
    <div className='overflow-hidden rounded-3xl border border-neutral-200 bg-surface shadow-sm'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Table</TableHead>
            <TableHead>Capacity</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>QR state</TableHead>
            <TableHead className='text-right'>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tables.map((table) => {
            const hasActiveOrder = Boolean(table.currentOrderId)
            const isQrMissing = !table.qrCodeUrl

            return (
              <TableRow key={table.id}>
                <TableCell>
                  <div className='space-y-1'>
                    <p className='font-semibold text-neutral-dark'>{table.number}</p>
                    <p className='text-xs text-neutral-500'>
                      {table.qrVersion === null
                        ? 'Version unavailable'
                        : `Version v${table.qrVersion}`}
                    </p>
                  </div>
                </TableCell>
                <TableCell>{table.capacity} seats</TableCell>
                <TableCell>{table.location ?? 'Unassigned'}</TableCell>
                <TableCell>
                  <div className='space-y-1'>
                    <TableStatusBadge table={table} />
                    {table.currentOrderLabel ? (
                      <p className='text-xs text-neutral-500'>{table.currentOrderLabel}</p>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <div className='space-y-1'>
                    {isQrMissing ? (
                      <Badge
                        className='border-amber-200 bg-amber-50 text-amber-900'
                        variant='outline'
                      >
                        Missing QR
                      </Badge>
                    ) : table.regenerateRequired ? (
                      <Badge
                        className='border-amber-200 bg-amber-50 text-amber-900'
                        variant='outline'
                      >
                        Replace printed QR
                      </Badge>
                    ) : (
                      <Badge
                        className='border-primary/20 bg-primary/10 text-primary'
                        variant='outline'
                      >
                        Current QR ready
                      </Badge>
                    )}
                    {table.lastQrRegeneratedAt ? (
                      <p className='text-xs text-neutral-500'>
                        Updated {new Date(table.lastQrRegeneratedAt).toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className='text-right'>
                  <div className='flex items-center justify-end gap-2'>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          aria-label={`Open QR actions for ${table.number}`}
                          size='icon'
                          type='button'
                          variant='outline'
                        >
                          <MoreHorizontal className='h-4 w-4' />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='end'>
                        <DropdownMenuLabel>QR actions</DropdownMenuLabel>
                        <DropdownMenuItem
                          disabled={isQrMissing}
                          onSelect={() => onDownloadQr(table)}
                        >
                          <Download className='h-4 w-4' />
                          Download current QR
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onRequestRegenerate(table)}>
                          <RefreshCcw className='h-4 w-4' />
                          Regenerate QR
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem disabled>
                          <QrCode className='h-4 w-4' />
                          Bulk QR ZIP remains a later slice
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                      className='gap-2'
                      onClick={() => onEditTable(table.id)}
                      type='button'
                      variant='outline'
                    >
                      <Pencil className='h-4 w-4' />
                      Edit
                    </Button>

                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          disabled={hasActiveOrder}
                          size='icon'
                          type='button'
                          variant='outline'
                        >
                          <Trash2 className='h-4 w-4' />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete {table.number}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This removes the table from manager reads. Cauppo keeps the delete
                            action explicit because table identity is embedded in the QR entry flow.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => onDeleteTable(table.id)}>
                            Delete table
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
