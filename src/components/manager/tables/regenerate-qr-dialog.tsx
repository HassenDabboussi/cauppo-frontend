import { AlertTriangle, QrCode } from 'lucide-react'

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
import type { TableWorkspaceRecord } from '@/components/manager/tables/table-workspace-types'

type RegenerateQrDialogProps = {
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
  open: boolean
  table: TableWorkspaceRecord | null
}

export function RegenerateQrDialog({
  onConfirm,
  onOpenChange,
  open,
  table,
}: RegenerateQrDialogProps) {
  if (!table) {
    return null
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='border-border bg-surface sm:max-w-lg'>
        <DialogHeader className='space-y-3'>
          <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-900'>
            <QrCode className='h-6 w-6' aria-hidden='true' />
          </div>
          <div className='space-y-1'>
            <DialogTitle>Regenerate QR for {table.number}?</DialogTitle>
            <DialogDescription>
              Regeneration invalidates the previous QR target. Cauppo must tell the manager to
              replace any physical print already on the floor.
            </DialogDescription>
          </div>
        </DialogHeader>

        <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
          <AlertTriangle className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Physical replacement required</AlertTitle>
          <AlertDescription>
            Once a new QR identity is issued, old printed codes should be treated as obsolete.
            Downloading the fresh asset is only part of the flow; the printed QR on the floor still
            has to be replaced deliberately.
          </AlertDescription>
        </Alert>

        <DialogFooter className='gap-2 sm:gap-0'>
          <Button onClick={() => onOpenChange(false)} type='button' variant='outline'>
            Cancel
          </Button>
          <Button
            className='bg-primary text-primary-foreground hover:bg-primary/90'
            onClick={onConfirm}
            type='button'
          >
            Regenerate QR
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
