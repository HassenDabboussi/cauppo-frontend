import { Loader2, MoreHorizontal, Users } from 'lucide-react'

import { ContentEmptyState } from '@/components/state/read-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { OwnerRestaurantManager } from '@/contracts/rest/owner.contract'

type ManagerRosterTableProps = {
  actionState?: {
    kind: 'activate' | 'deactivate' | 'remove'
    managerId: string
  } | null
  confirmingRemovalManagerId?: string | null
  emptyDescription: string
  emptyTitle: string
  isLoading?: boolean
  isWriteRestricted?: boolean
  onActivate: (manager: OwnerRestaurantManager) => void
  onCancelRemove: () => void
  onConfirmRemove: (manager: OwnerRestaurantManager) => void
  onDeactivate: (manager: OwnerRestaurantManager) => void
  onInvite?: () => void
  onRequestRemove: (manager: OwnerRestaurantManager) => void
  rows: ReadonlyArray<OwnerRestaurantManager>
  title: string
}

const renderStatusBadge = (isActive: boolean) => (
  <Badge
    className={
      isActive
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-amber-200 bg-amber-50 text-amber-800'
    }
    variant='outline'
  >
    {isActive ? 'Active' : 'Inactive'}
  </Badge>
)

export function ManagerRosterTable({
  actionState = null,
  confirmingRemovalManagerId = null,
  emptyDescription,
  emptyTitle,
  isLoading = false,
  isWriteRestricted = false,
  onActivate,
  onCancelRemove,
  onConfirmRemove,
  onDeactivate,
  onInvite,
  onRequestRemove,
  rows,
  title,
}: ManagerRosterTableProps) {
  if (!isLoading && rows.length === 0) {
    return (
      <ContentEmptyState
        action={
          isWriteRestricted || !onInvite
            ? undefined
            : { label: 'Invite a manager', onClick: onInvite }
        }
        description={emptyDescription}
        icon={Users}
        title={emptyTitle}
      />
    )
  }

  return (
    <div className='space-y-3'>
      <div className='overflow-x-auto'>
        <Table>
          <TableCaption>{title}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className='text-right'>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? [
                  'manager-roster-skeleton-1',
                  'manager-roster-skeleton-2',
                  'manager-roster-skeleton-3',
                  'manager-roster-skeleton-4',
                ].map((skeletonKey) => (
                  <TableRow key={skeletonKey}>
                    <TableCell>
                      <Skeleton className='h-5 w-40 rounded-lg' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-5 w-52 rounded-lg' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-6 w-20 rounded-full' />
                    </TableCell>
                    <TableCell className='text-right'>
                      <Skeleton className='ml-auto h-9 w-24 rounded-lg' />
                    </TableCell>
                  </TableRow>
                ))
              : rows.map((manager) => {
                  const isBusy = actionState?.managerId === manager.id
                  const isConfirmingRemove = confirmingRemovalManagerId === manager.id

                  return (
                    <TableRow key={manager.id}>
                      <TableCell>
                        <div className='space-y-1'>
                          <p className='font-medium text-neutral-dark'>{manager.name}</p>
                          <p className='text-xs text-neutral-500'>
                            Role assignment ID: {manager.roleId ?? manager.id}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>{manager.email}</TableCell>
                      <TableCell>{renderStatusBadge(manager.isActive)}</TableCell>
                      <TableCell className='text-right'>
                        {isConfirmingRemove ? (
                          <div className='flex justify-end gap-2'>
                            <Button
                              disabled={Boolean(isBusy)}
                              onClick={() => onConfirmRemove(manager)}
                              size='sm'
                              type='button'
                              variant='destructive'
                            >
                              {isBusy && actionState?.kind === 'remove' ? (
                                <Loader2 className='h-4 w-4 animate-spin' />
                              ) : null}
                              Confirm
                            </Button>
                            <Button
                              onClick={onCancelRemove}
                              size='sm'
                              type='button'
                              variant='ghost'
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                disabled={isWriteRestricted || Boolean(isBusy)}
                                size='icon'
                                type='button'
                                variant='outline'
                              >
                                {isBusy ? (
                                  <Loader2 className='h-4 w-4 animate-spin' />
                                ) : (
                                  <MoreHorizontal className='h-4 w-4' />
                                )}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align='end'>
                              {manager.isActive ? (
                                <DropdownMenuItem
                                  onSelect={(event) => {
                                    event.preventDefault()
                                    onDeactivate(manager)
                                  }}
                                >
                                  Deactivate
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onSelect={(event) => {
                                    event.preventDefault()
                                    onActivate(manager)
                                  }}
                                >
                                  Activate
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                className='text-red-700 focus:bg-red-50 focus:text-red-800'
                                onSelect={(event) => {
                                  event.preventDefault()
                                  onRequestRemove(manager)
                                }}
                              >
                                Remove Manager
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
          </TableBody>
        </Table>
      </div>

      <p className='text-xs text-neutral-500 sm:hidden'>
        Swipe horizontally to review every manager column.
      </p>
    </div>
  )
}
