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
import { Textarea } from '@/components/ui/textarea'

import type { MenuWorkspaceCategoryDraft, MenuWorkspaceCategorySummary } from './menu-types'

type CategoryDialogProps = {
  open: boolean
  mode: 'create' | 'edit'
  category: MenuWorkspaceCategorySummary | null
  onOpenChange: (open: boolean) => void
  onSave: (draft: MenuWorkspaceCategoryDraft) => void
  onDelete: (() => void) | null
}

export function CategoryDialog({
  open,
  mode,
  category,
  onDelete,
  onOpenChange,
  onSave,
}: CategoryDialogProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [sortOrder, setSortOrder] = useState('1')

  useEffect(() => {
    if (!open) {
      return
    }

    setName(category?.name ?? '')
    setDescription(category?.description ?? '')
    setIsActive(category?.isActive ?? true)
    setSortOrder(String(category?.sortOrder ?? 1))
  }, [category, open])

  const trimmedName = name.trim()
  const parsedSortOrder = Number.parseInt(sortOrder, 10)
  const isDeleteBlocked = (category?.itemCount ?? 0) > 0
  const isSaveDisabled =
    trimmedName.length === 0 || !Number.isFinite(parsedSortOrder) || parsedSortOrder < 1

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      {open ? (
        <DialogContent className='max-w-xl'>
          <DialogHeader>
            <DialogTitle>
              {mode === 'create' ? 'Add category' : `Edit ${category?.name ?? 'category'}`}
            </DialogTitle>
            <DialogDescription>
              Category names and ordering save to menu-service. Description and guest-visibility
              cues stay visible here until the backend exposes those fields.
            </DialogDescription>
          </DialogHeader>

          <Alert className='border-amber-200 bg-amber-50 text-amber-900'>
            <AlertTitle>Mixed persistence</AlertTitle>
            <AlertDescription>
              Saving syncs category name and order to menu-service. Description and guest visibility
              remain explicit local cues until the backend contract supports them.
            </AlertDescription>
          </Alert>

          <div className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='manager-category-name'>Category name</Label>
              <Input
                id='manager-category-name'
                onChange={(event) => setName(event.target.value)}
                placeholder='Shared plates'
                value={name}
              />
            </div>

            <div className='space-y-2'>
              <Label htmlFor='manager-category-description'>Description</Label>
              <Textarea
                id='manager-category-description'
                onChange={(event) => setDescription(event.target.value)}
                placeholder='Explain when this category should appear in the menu structure.'
                value={description}
              />
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='manager-category-order'>Display position</Label>
                <Input
                  id='manager-category-order'
                  min='1'
                  onChange={(event) => setSortOrder(event.target.value)}
                  type='number'
                  value={sortOrder}
                />
              </div>

              <div className='flex items-center justify-between rounded-2xl border border-neutral-200 bg-background px-4 py-3'>
                <div>
                  <p className='text-sm font-medium text-neutral-dark'>Visible to guests</p>
                  <p className='text-xs text-neutral-500'>
                    Inactive categories remain in the manager shell but stay hidden from browse
                    previews.
                  </p>
                </div>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>
            </div>

            {mode === 'edit' && category ? (
              <Alert
                className={
                  isDeleteBlocked
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-neutral-200 bg-background'
                }
              >
                <AlertTitle>
                  {isDeleteBlocked ? 'Delete is currently blocked' : 'Delete stays explicit'}
                </AlertTitle>
                <AlertDescription>
                  {isDeleteBlocked
                    ? `${category.itemCount} linked item${category.itemCount === 1 ? '' : 's'} still depend on this category. Move them first so the menu hierarchy remains safe and readable.`
                    : 'Deleting here removes the category from menu-service and invalidates menu caches, while preserving the explicit manager-side confirmation flow.'}
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter className='sm:justify-between'>
            {mode === 'edit' && onDelete ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type='button' variant='destructive'>
                    Delete category
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {isDeleteBlocked
                        ? 'Category still has linked items'
                        : `Delete ${category?.name ?? 'category'}?`}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {isDeleteBlocked
                        ? 'Deletion stays blocked until every linked item has been moved or removed. This prevents accidental browse gaps.'
                        : 'This confirms a destructive action against menu-service. Cached menu reads will refresh after the delete completes.'}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>
                      {isDeleteBlocked ? 'Close' : 'Keep category'}
                    </AlertDialogCancel>
                    {!isDeleteBlocked ? (
                      <AlertDialogAction onClick={onDelete}>Delete category</AlertDialogAction>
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
                onClick={() =>
                  onSave({
                    name: trimmedName,
                    description: description.trim(),
                    isActive,
                    sortOrder: parsedSortOrder,
                  })
                }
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
