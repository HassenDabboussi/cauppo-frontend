import { useEffect, useMemo, useRef, useState } from 'react'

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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

import { deriveMenuItemImageLabel, menuItemImageAccept, validateMenuItemImage } from '@/lib/upload'

import type {
  MenuWorkspaceItemDraft,
  MenuWorkspaceCategorySummary,
  MenuWorkspaceExtraSummary,
  MenuWorkspaceItem,
} from './menu-types'

type MenuItemDialogProps = {
  open: boolean
  mode: 'create' | 'edit'
  item: MenuWorkspaceItem | null
  categories: ReadonlyArray<MenuWorkspaceCategorySummary>
  extras: ReadonlyArray<MenuWorkspaceExtraSummary>
  onOpenChange: (open: boolean) => void
  onSave: (draft: MenuWorkspaceItemDraft) => void
  onDelete: (() => void) | null
  defaultCategoryId: string
}

export function MenuItemDialog({
  open,
  mode,
  item,
  categories,
  defaultCategoryId,
  extras,
  onDelete,
  onOpenChange,
  onSave,
}: MenuItemDialogProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState(defaultCategoryId)
  const [price, setPrice] = useState('0')
  const [linkedExtraIds, setLinkedExtraIds] = useState<string[]>([])
  const [isAvailable, setIsAvailable] = useState(true)
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }

    setName(item?.name ?? '')
    setDescription(item?.description ?? '')
    setCategoryId(item?.categoryId ?? defaultCategoryId)
    setPrice(item ? String(item.price) : '0')
    setLinkedExtraIds(item?.linkedExtraIds ?? [])
    setIsAvailable(item?.isAvailable ?? true)
    setSelectedImageFile(null)
    setRemoveImage(false)
    setImageError(null)
  }, [defaultCategoryId, item, open])

  const availableCategories = useMemo(
    () => categories.filter((category) => category.isActive || category.id === categoryId),
    [categories, categoryId],
  )
  const trimmedName = name.trim()
  const parsedPrice = Number.parseFloat(price)
  const hasImage = Boolean(selectedImageFile) || (!removeImage && (item?.hasImage ?? false))
  const imageLabel = selectedImageFile
    ? deriveMenuItemImageLabel(selectedImageFile, `${trimmedName || 'Menu item'} image`)
    : !removeImage && item?.hasImage
      ? item.imageLabel
      : 'No image selected'
  const isSaveDisabled =
    trimmedName.length === 0 || !categoryId || !Number.isFinite(parsedPrice) || parsedPrice < 0

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      {open ? (
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {mode === 'create' ? 'Add item' : `Edit ${item?.name ?? 'item'}`}
            </DialogTitle>
            <DialogDescription>
              Pricing, category placement, extras, availability, and image actions now sync through
              menu-service without assuming immediate publish propagation.
            </DialogDescription>
          </DialogHeader>

          <Alert className='border-primary/15 bg-background'>
            <AlertTitle>Live item editor</AlertTitle>
            <AlertDescription>
              Saving writes the item to menu-service, applies availability and image follow-up
              actions when needed, and keeps publish-state cues visible until you refresh.
            </AlertDescription>
          </Alert>

          <div className='space-y-5'>
            <div className='rounded-3xl border border-dashed border-neutral-300 bg-background p-4'>
              <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
                <div>
                  <p className='text-sm font-semibold text-neutral-dark'>Image</p>
                  <p className='mt-1 text-xs leading-relaxed text-neutral-500'>
                    Upload, replace, and remove actions call the menu item image endpoint after the
                    item save completes.
                  </p>
                </div>
                <div className='flex flex-wrap gap-2'>
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    type='button'
                    variant='outline'
                  >
                    {hasImage ? 'Replace image' : 'Upload image'}
                  </Button>
                  <Button
                    disabled={!hasImage}
                    onClick={() => {
                      setSelectedImageFile(null)
                      setRemoveImage(true)
                      setImageError(null)
                    }}
                    type='button'
                    variant='outline'
                  >
                    Remove image
                  </Button>
                </div>
              </div>
              <input
                accept={menuItemImageAccept}
                className='hidden'
                onChange={(event) => {
                  const file = event.target.files?.[0]

                  if (!file) {
                    return
                  }

                  const validation = validateMenuItemImage(file)

                  if (!validation.ok) {
                    setImageError(validation.message)
                    event.target.value = ''
                    return
                  }

                  setSelectedImageFile(file)
                  setRemoveImage(false)
                  setImageError(null)
                  event.target.value = ''
                }}
                ref={fileInputRef}
                type='file'
              />
              <div className='mt-4 flex h-28 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,rgba(107,123,60,0.12),rgba(201,162,39,0.08),rgba(255,255,255,0.96))]'>
                <Badge
                  className='border-surface/70 bg-surface/90 text-neutral-dark'
                  variant='outline'
                >
                  {hasImage ? imageLabel || 'Image ready' : 'No image selected'}
                </Badge>
              </div>
              {imageError ? <p className='mt-3 text-xs text-red-700'>{imageError}</p> : null}
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2 sm:col-span-2'>
                <Label htmlFor='manager-item-name'>Item name</Label>
                <Input
                  id='manager-item-name'
                  onChange={(event) => setName(event.target.value)}
                  placeholder='House mezze board'
                  value={name}
                />
              </div>

              <div className='space-y-2 sm:col-span-2'>
                <Label htmlFor='manager-item-description'>Description</Label>
                <Textarea
                  id='manager-item-description'
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder='Describe what guests need to know before ordering this item.'
                  value={description}
                />
              </div>

              <div className='space-y-2'>
                <Label htmlFor='manager-item-category'>Category</Label>
                <Select onValueChange={setCategoryId} value={categoryId}>
                  <SelectTrigger id='manager-item-category'>
                    <SelectValue placeholder='Select a category' />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='manager-item-price'>Price</Label>
                <Input
                  id='manager-item-price'
                  min='0'
                  onChange={(event) => setPrice(event.target.value)}
                  step='0.01'
                  type='number'
                  value={price}
                />
              </div>
            </div>

            <div className='rounded-3xl border border-neutral-200 bg-background p-4'>
              <div className='flex items-start justify-between gap-4'>
                <div>
                  <p className='text-sm font-semibold text-neutral-dark'>Available extras</p>
                  <p className='mt-1 text-xs leading-relaxed text-neutral-500'>
                    These checkboxes write linked extra IDs through the live item mutation.
                  </p>
                </div>
                <Badge
                  className='border-neutral-200 bg-surface text-neutral-dark'
                  variant='outline'
                >
                  {linkedExtraIds.length} linked
                </Badge>
              </div>
              <div className='mt-4 grid gap-3 sm:grid-cols-2'>
                {extras.map((extra) => {
                  const checked = linkedExtraIds.includes(extra.id)
                  const checkboxId = `manager-item-extra-${extra.id}`

                  return (
                    <label
                      className='flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-surface px-3 py-3'
                      htmlFor={checkboxId}
                      key={extra.id}
                    >
                      <Checkbox
                        checked={checked}
                        id={checkboxId}
                        onCheckedChange={(value) => {
                          const isChecked = value === true

                          setLinkedExtraIds((currentValue) =>
                            isChecked
                              ? [...currentValue, extra.id]
                              : currentValue.filter((entry) => entry !== extra.id),
                          )
                        }}
                      />
                      <span className='min-w-0'>
                        <span className='block text-sm font-medium text-neutral-dark'>
                          {extra.name}
                        </span>
                        <span className='block text-xs text-neutral-500'>
                          {extra.linkedItemCount} linked item
                          {extra.linkedItemCount === 1 ? '' : 's'} · {extra.price.toFixed(2)}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className='flex items-center justify-between rounded-2xl border border-neutral-200 bg-background px-4 py-3'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>Visible to guests</p>
                <p className='text-xs text-neutral-500'>
                  Unavailable items stay visible to managers and render a clear held-from-ordering
                  state.
                </p>
              </div>
              <Switch checked={isAvailable} onCheckedChange={setIsAvailable} />
            </div>
          </div>

          <DialogFooter className='sm:justify-between'>
            {mode === 'edit' && onDelete ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type='button' variant='destructive'>
                    Delete item
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete {item?.name ?? 'item'}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This deletes the item from menu-service and invalidates cached menu reads
                      after the mutation completes.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep item</AlertDialogCancel>
                    <AlertDialogAction onClick={onDelete}>Delete item</AlertDialogAction>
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
                disabled={isSaveDisabled || imageError !== null}
                onClick={() =>
                  onSave({
                    categoryId,
                    description: description.trim(),
                    image: selectedImageFile
                      ? { kind: 'upload', file: selectedImageFile, label: imageLabel }
                      : removeImage
                        ? { kind: 'remove', label: 'No image' }
                        : { kind: 'keep', label: item?.imageLabel ?? 'No image' },
                    isAvailable,
                    linkedExtraIds,
                    name: trimmedName,
                    price: parsedPrice,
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
