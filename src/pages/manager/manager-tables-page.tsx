import { AlertCircle, LayoutGrid, QrCode, Store } from 'lucide-react'
import { useMemo, useState } from 'react'

import { RegenerateQrDialog } from '@/components/manager/tables/regenerate-qr-dialog'
import { TableDialog } from '@/components/manager/tables/table-dialog'
import { TablesEmptyState } from '@/components/manager/tables/tables-empty-state'
import { TableToolbar } from '@/components/manager/tables/table-toolbar'
import type {
  TableDialogErrorState,
  TableQrDownloadFormat,
  TableQrDownloadSize,
  TableWorkspaceDraft,
  TableWorkspaceRecord,
  TableWorkspaceStatusFilter,
} from '@/components/manager/tables/table-workspace-types'
import { TablesTable } from '@/components/manager/tables/tables-table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useManagerTablesWorkspace } from '@/features/manager/tables/use-manager-tables-workspace'

function getFilteredTables(
  tables: ReadonlyArray<TableWorkspaceRecord>,
  searchValue: string,
  statusFilter: TableWorkspaceStatusFilter,
) {
  const normalizedSearch = searchValue.trim().toLowerCase()

  return tables.filter((table) => {
    const matchesSearch =
      normalizedSearch.length === 0 ||
      `${table.number} ${table.location ?? ''}`.toLowerCase().includes(normalizedSearch)

    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'active'
          ? table.isActive && !table.currentOrderId
          : statusFilter === 'inactive'
            ? !table.isActive
            : statusFilter === 'occupied'
              ? Boolean(table.currentOrderId)
              : !table.qrCodeUrl || table.regenerateRequired

    return matchesSearch && matchesStatus
  })
}

export function ManagerTablesPage() {
  const [searchValue, setSearchValue] = useState('')
  const [statusFilter, setStatusFilter] = useState<TableWorkspaceStatusFilter>('all')
  const [isTableDialogOpen, setIsTableDialogOpen] = useState(false)
  const [editingTableId, setEditingTableId] = useState<string | null>(null)
  const [dialogErrorState, setDialogErrorState] = useState<TableDialogErrorState | null>(null)
  const [dialogValidationMessage, setDialogValidationMessage] = useState<string | null>(null)
  const [regenerateTableId, setRegenerateTableId] = useState<string | null>(null)
  const {
    downloadQr,
    errorMessage,
    hasOccupancyContextWarning,
    hasQrVersionGap,
    isError,
    isFetching,
    isLoading,
    mutationInFlight,
    notice,
    refreshWorkspace,
    regenerateQr,
    removeTable,
    saveTable,
    setNotice,
    summary,
    tables,
  } = useManagerTablesWorkspace()

  const filteredTables = useMemo(
    () => getFilteredTables(tables, searchValue, statusFilter),
    [searchValue, statusFilter, tables],
  )

  const editingTable = editingTableId
    ? (tables.find((table) => table.id === editingTableId) ?? null)
    : null
  const regeneratingTable = regenerateTableId
    ? (tables.find((table) => table.id === regenerateTableId) ?? null)
    : null

  const openCreateTableDialog = () => {
    setDialogErrorState(null)
    setDialogValidationMessage(null)
    setEditingTableId(null)
    setIsTableDialogOpen(true)
  }

  const openEditTableDialog = (tableId: string) => {
    setDialogErrorState(null)
    setDialogValidationMessage(null)
    setEditingTableId(tableId)
    setIsTableDialogOpen(true)
  }

  const clearFilters = () => {
    setSearchValue('')
    setStatusFilter('all')
  }

  const handleSaveTable = async (draft: TableWorkspaceDraft) => {
    const trimmedNumber = draft.number.trim()
    const trimmedLocation = draft.location.trim()

    if (trimmedNumber.length === 0) {
      setDialogErrorState(null)
      setDialogValidationMessage('Table number or name is required.')
      return
    }

    if (!Number.isInteger(draft.capacity) || draft.capacity < 1 || draft.capacity > 20) {
      setDialogErrorState(null)
      setDialogValidationMessage('Capacity must stay between 1 and 20 seats.')
      return
    }

    const duplicate = tables.find(
      (table) =>
        table.id !== editingTable?.id &&
        table.number.trim().toLowerCase() === trimmedNumber.toLowerCase(),
    )

    if (duplicate) {
      setDialogValidationMessage(null)
      setDialogErrorState({ kind: 'duplicate-number', tableLabel: trimmedNumber })
      return
    }

    if (editingTable?.currentOrderId && !draft.isActive) {
      setDialogValidationMessage(null)
      setDialogErrorState({ kind: 'active-order-block', tableLabel: editingTable.number })
      return
    }

    const result = await saveTable({
      draft: {
        ...draft,
        number: trimmedNumber,
        location: trimmedLocation,
      },
      table: editingTable,
    })

    if (result.status === 'dialog-error') {
      setDialogValidationMessage(null)
      setDialogErrorState(result.errorState)
      return
    }

    if (result.status === 'validation') {
      setDialogErrorState(null)
      setDialogValidationMessage(result.validationMessage)
      return
    }

    setDialogErrorState(null)
    setDialogValidationMessage(null)
    setIsTableDialogOpen(false)
    setEditingTableId(null)
  }

  const handleConfirmRegenerate = async () => {
    if (!regeneratingTable) {
      return
    }

    await regenerateQr(regeneratingTable)
    setRegenerateTableId(null)
  }

  const alertClassName =
    notice?.tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : notice?.tone === 'warning'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : undefined

  return (
    <div className='space-y-6'>
      <TableToolbar
        onAddTable={openCreateTableDialog}
        onDownloadAllQr={() => {
          setNotice({
            title: 'Bulk QR download remains explicit',
            description:
              'The canvas exposes a bulk download action, but this slice only wires per-table downloads. ZIP export remains a later backend and frontend follow-up.',
            tone: 'warning',
          })
        }}
        onRefreshWorkspace={() => void refreshWorkspace()}
        onSearchChange={setSearchValue}
        onStatusFilterChange={setStatusFilter}
        searchValue={searchValue}
        statusFilter={statusFilter}
      />

      {notice ? (
        <Alert
          className={alertClassName}
          variant={notice.tone === 'destructive' ? 'destructive' : 'default'}
        >
          <AlertCircle className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.description}</AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <Alert>
          <AlertCircle className='h-4 w-4 animate-pulse' aria-hidden='true' />
          <AlertTitle>Loading tables workspace</AlertTitle>
          <AlertDescription>
            Cauppo is fetching the live table list, status, and current QR metadata for this manager
            context.
          </AlertDescription>
        </Alert>
      ) : null}

      {isError ? (
        <Alert variant='destructive'>
          <AlertTitle>Tables workspace unavailable</AlertTitle>
          <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <span>{errorMessage}</span>
            <Button onClick={() => void refreshWorkspace()} type='button' variant='outline'>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {hasOccupancyContextWarning ? (
        <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
          <AlertTitle>Occupancy context is recoverable, not authoritative</AlertTitle>
          <AlertDescription>
            The current menu-service architecture may still serialize `currentOrderId` as null until
            the cross-service order-state contract is completed. Treat backend conflict responses as
            the authority for delete or deactivate blockers.
          </AlertDescription>
        </Alert>
      ) : null}

      {hasQrVersionGap ? (
        <Alert>
          <AlertTitle>QR version metadata is partially degraded</AlertTitle>
          <AlertDescription>
            Menu-service returns the current `qrCodeUrl`, but it does not guarantee a separate
            version field. This workspace shows replacement-required warnings after live
            regenerations and falls back to “Version unavailable” when the URL cannot be parsed
            safely.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
              <LayoutGrid className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Total tables</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.total}</p>
            </div>
          </CardContent>
        </Card>

        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700'>
              <Store className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Active</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.active}</p>
            </div>
          </CardContent>
        </Card>

        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700'>
              <Badge className='border-0 bg-transparent p-0 text-current hover:bg-transparent'>
                Live
              </Badge>
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Occupied</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.occupied}</p>
            </div>
          </CardContent>
        </Card>

        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-900'>
              <QrCode className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Needs attention</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.attention}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {filteredTables.length === 0 ? (
        <TablesEmptyState
          hasTables={tables.length > 0}
          onAddTable={openCreateTableDialog}
          onClearFilters={clearFilters}
          onRefreshWorkspace={() => void refreshWorkspace()}
        />
      ) : (
        <TablesTable
          onDeleteTable={(tableId) => {
            const table = tables.find((entry) => entry.id === tableId)
            if (!table) {
              return
            }

            void removeTable(table)
          }}
          onDownloadQr={(table) => {
            void downloadQr({ format: 'png', size: 'medium', table })
          }}
          onEditTable={openEditTableDialog}
          onRequestRegenerate={(table) => setRegenerateTableId(table.id)}
          tables={filteredTables}
        />
      )}

      <TableDialog
        errorState={dialogErrorState}
        onDownloadQr={({ format, size, table }) => {
          void downloadQr({ format, size, table })
        }}
        onOpenChange={(open) => {
          setIsTableDialogOpen(open)
          if (!open) {
            setDialogErrorState(null)
            setDialogValidationMessage(null)
            setEditingTableId(null)
          }
        }}
        onRequestRegenerate={(table) => setRegenerateTableId(table.id)}
        onSubmit={(values) => {
          void handleSaveTable(values)
        }}
        open={isTableDialogOpen}
        table={editingTable}
        validationMessage={dialogValidationMessage}
      />

      <RegenerateQrDialog
        onConfirm={handleConfirmRegenerate}
        onOpenChange={(open) => {
          if (!open) {
            setRegenerateTableId(null)
          }
        }}
        open={Boolean(regeneratingTable)}
        table={regeneratingTable}
      />

      {isFetching || mutationInFlight ? (
        <Alert>
          <AlertTitle>Syncing manager tables</AlertTitle>
          <AlertDescription>
            Cauppo is reconciling the latest table mutations and QR lifecycle state with
            menu-service.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
