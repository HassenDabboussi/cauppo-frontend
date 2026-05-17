import { QrCode, Store } from 'lucide-react'
import { useEffect, useState } from 'react'

import { TableErrorState } from '@/components/manager/tables/table-error-state'
import { TableQrActions } from '@/components/manager/tables/table-qr-actions'
import type {
  TableDialogErrorState,
  TableQrDownloadFormat,
  TableQrDownloadSize,
  TableWorkspaceDraft,
  TableWorkspaceRecord,
} from '@/components/manager/tables/table-workspace-types'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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

type TableDialogProps = {
  errorState?: TableDialogErrorState | null
  onDownloadQr: (options: {
    format: TableQrDownloadFormat
    size: TableQrDownloadSize
    table: TableWorkspaceRecord
  }) => void
  onOpenChange: (open: boolean) => void
  onRequestRegenerate: (table: TableWorkspaceRecord) => void
  onSubmit: (values: TableWorkspaceDraft) => void
  open: boolean
  table: TableWorkspaceRecord | null
  validationMessage?: string | null
}

const defaultDraft: TableWorkspaceDraft = {
  number: '',
  capacity: 4,
  location: '',
  isActive: true,
}

export function TableDialog({
  errorState,
  onDownloadQr,
  onOpenChange,
  onRequestRegenerate,
  onSubmit,
  open,
  table,
  validationMessage,
}: TableDialogProps) {
  const [draft, setDraft] = useState<TableWorkspaceDraft>(defaultDraft)

  useEffect(() => {
    if (!open) {
      setDraft(defaultDraft)
      return
    }

    if (table) {
      setDraft({
        number: table.number,
        capacity: table.capacity,
        location: table.location ?? '',
        isActive: table.isActive,
      })
      return
    }

    setDraft(defaultDraft)
  }, [open, table])

  const isEditMode = Boolean(table)

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit({
      number: draft.number.trim(),
      capacity: draft.capacity,
      location: draft.location.trim(),
      isActive: draft.isActive,
    })
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='border-border bg-surface sm:max-w-2xl'>
        <DialogHeader className='space-y-3'>
          <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
            <Store className='h-6 w-6' aria-hidden='true' />
          </div>
          <div className='space-y-1'>
            <DialogTitle>{isEditMode ? `Edit ${table?.number}` : 'Add a new table'}</DialogTitle>
            <DialogDescription>
              Capture floor metadata now and keep activation and QR lifecycle messaging explicit.
              Cauppo saves metadata first, then applies a separate status toggle when the backend
              contract requires it.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form className='space-y-6' onSubmit={handleSubmit}>
          {errorState ? (
            <TableErrorState kind={errorState.kind} tableLabel={errorState.tableLabel} />
          ) : null}

          {validationMessage ? (
            <Alert variant='destructive'>
              <AlertTitle>Check the table details</AlertTitle>
              <AlertDescription>{validationMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='space-y-2 sm:col-span-2'>
              <Label htmlFor='manager-table-number'>Table number or name</Label>
              <Input
                id='manager-table-number'
                maxLength={50}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, number: event.target.value }))
                }
                placeholder='Table 16, Booth A, Terrace 3'
                value={draft.number}
              />
            </div>

            <div className='space-y-2'>
              <Label htmlFor='manager-table-capacity'>Seating capacity</Label>
              <Input
                id='manager-table-capacity'
                max={20}
                min={1}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    capacity: Number(event.target.value) || 0,
                  }))
                }
                type='number'
                value={draft.capacity}
              />
            </div>

            <div className='space-y-2'>
              <Label htmlFor='manager-table-location'>Location</Label>
              <Input
                id='manager-table-location'
                maxLength={100}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, location: event.target.value }))
                }
                placeholder='Main floor, Terrace, Window booths'
                value={draft.location}
              />
            </div>
          </div>

          <div className='space-y-3'>
            <Label>Status</Label>
            <RadioGroup
              className='grid gap-3 sm:grid-cols-2'
              onValueChange={(value) =>
                setDraft((current) => ({ ...current, isActive: value === 'active' }))
              }
              value={draft.isActive ? 'active' : 'inactive'}
            >
              <label
                className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                htmlFor='manager-table-active'
              >
                <RadioGroupItem id='manager-table-active' value='active' />
                <div>
                  <p className='font-medium text-neutral-dark'>Active</p>
                  <p className='text-sm leading-relaxed text-neutral-500'>
                    Accepts new orders when the backend guard is live.
                  </p>
                </div>
              </label>
              <label
                className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-4'
                htmlFor='manager-table-inactive'
              >
                <RadioGroupItem id='manager-table-inactive' value='inactive' />
                <div>
                  <p className='font-medium text-neutral-dark'>Inactive</p>
                  <p className='text-sm leading-relaxed text-neutral-500'>
                    Blocks new orders while preserving existing in-flight orders.
                  </p>
                </div>
              </label>
            </RadioGroup>
          </div>

          {table ? (
            <div className='space-y-4 rounded-3xl border border-neutral-200 bg-surface/95 p-5 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                  <QrCode className='h-5 w-5' aria-hidden='true' />
                </div>
                <div>
                  <p className='font-semibold text-neutral-dark'>Current QR preview</p>
                  <p className='text-sm text-neutral-500'>
                    {table.qrVersion === null
                      ? 'Version unavailable'
                      : `Version v${table.qrVersion}`}
                  </p>
                </div>
              </div>

              <TableQrActions
                onDownload={onDownloadQr}
                onRequestRegenerate={onRequestRegenerate}
                table={table}
              />
            </div>
          ) : (
            <Alert>
              <AlertTitle>QR generation happens after create</AlertTitle>
              <AlertDescription>
                Menu-service issues the current QR asset after the table is created. If you save
                this table as inactive, Cauppo performs the status change as a follow-up request
                instead of assuming create and toggle are one backend operation.
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button onClick={() => onOpenChange(false)} type='button' variant='outline'>
              Cancel
            </Button>
            <Button
              className='bg-primary text-primary-foreground hover:bg-primary/90'
              type='submit'
            >
              {isEditMode ? 'Save table' : 'Create table'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
