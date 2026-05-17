import { useEffect, useState } from 'react'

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
import { Switch } from '@/components/ui/switch'

import type { MenuWorkspaceExtraDraft, MenuWorkspaceExtraSummary } from './menu-types'

type ExtraDialogProps = {
  open: boolean
  mode: 'create' | 'edit'
  extra: MenuWorkspaceExtraSummary | null
  onOpenChange: (open: boolean) => void
  onSave: (draft: MenuWorkspaceExtraDraft) => void
  onDelete: (() => void) | null
}

export function ExtraDialog({
  open,
  mode,
  extra,
  onDelete,
  onOpenChange,
  onSave,
}: ExtraDialogProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('0')
  const [isAvailable, setIsAvailable] = useState(true)

  useEffect(() => {
    if (!open) {
      return
    }

    setName(extra?.name ?? '')
    setPrice(extra ? String(extra.price) : '0')
    setIsAvailable(extra?.isAvailable ?? true)
  }, [extra, open])

  const isDeleteBlocked = (extra?.linkedItemCount ?? 0) > 0
  const trimmedName = name.trim()
  const parsedPrice = Number.parseFloat(price)
  const isSaveDisabled =
    trimmedName.length === 0 || !Number.isFinite(parsedPrice) || parsedPrice < 0

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      {open ? (
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle>
              {mode === 'create' ? 'Add extra' : `Edit ${extra?.name ?? 'extra'}`}
            </DialogTitle>
            <DialogDescription>
              Keep linked counts and destructive warnings visible so extras never disappear without
              clear dependency context.
            </DialogDescription>
          </DialogHeader>

          <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
            <AlertTitle>Visibility remains local-only</AlertTitle>
            <AlertDescription>
              Name and price save to menu-service. The guest-visibility toggle stays explicit in the
              manager UI until the backend exposes an extra-availability field.
            </AlertDescription>
          </Alert>

          <div className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='manager-extra-name'>Extra name</Label>
              <Input
                id='manager-extra-name'
                onChange={(event) => setName(event.target.value)}
                placeholder='Warm focaccia'
                value={name}
              />
            </div>

            <div className='space-y-2'>
              <Label htmlFor='manager-extra-price'>Price</Label>
              <Input
                id='manager-extra-price'
                min='0'
                onChange={(event) => setPrice(event.target.value)}
                step='0.01'
                type='number'
                value={price}
              />
            </div>

            <div className='flex items-center justify-between rounded-2xl border border-neutral-200 bg-background px-4 py-3'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>Visible to guests</p>
                <p className='text-xs text-neutral-500'>
                  Unavailable extras remain editable for managers but stay out of ordering flows.
                </p>
              </div>
              <Switch checked={isAvailable} onCheckedChange={setIsAvailable} />
            </div>

            {mode === 'edit' && extra ? (
              <Alert
                className={
                  isDeleteBlocked
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-neutral-200 bg-background'
                }
              >
                <AlertTitle>
                  {isDeleteBlocked ? 'Delete is blocked' : 'Delete stays explicit'}
                </AlertTitle>
                <AlertDescription>
                  {isDeleteBlocked
                    ? `${extra.linkedItemCount} item${extra.linkedItemCount === 1 ? '' : 's'} still reference this extra. Unlink it first so managers do not lose pricing context silently.`
                    : 'Deleting this extra removes it from menu-service and invalidates cached menu reads after confirmation.'}
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter className='sm:justify-between'>
            {mode === 'edit' && onDelete ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type='button' variant='destructive'>
                    Delete extra
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {isDeleteBlocked
                        ? 'Extra still has linked items'
                        : `Delete ${extra?.name ?? 'extra'}?`}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {isDeleteBlocked
                        ? 'Deletion stays blocked until linked items have been updated to remove this extra.'
                        : 'This confirms a destructive delete against menu-service. Related cached menu reads will refresh after completion.'}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>
                      {isDeleteBlocked ? 'Close' : 'Keep extra'}
                    </AlertDialogCancel>
                    {!isDeleteBlocked ? (
                      <AlertDialogAction onClick={onDelete}>Delete extra</AlertDialogAction>
                    ) : null}
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <span />
            )}
            <div className='flex flex-col-reverse gap-2 sm:flex-row'>
              <Button onClick={() => onOpenChange(false)} type='button' variant='outline'>
                Cancel
              </Button>
              <Button
                disabled={isSaveDisabled}
                onClick={() => onSave({ isAvailable, name: trimmedName, price: parsedPrice })}
                type='button'
              >
                Save changes
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}
