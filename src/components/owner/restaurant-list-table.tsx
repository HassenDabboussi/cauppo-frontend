import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'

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
import type { OwnerRestaurantSummary } from '@/contracts/rest/owner.contract'

type RestaurantListTableProps = {
  restaurants: ReadonlyArray<OwnerRestaurantSummary>
  isLoading?: boolean
  isRestricted?: boolean
  onRequestDelete: (restaurant: OwnerRestaurantSummary) => void
  onEdit: (restaurant: OwnerRestaurantSummary) => void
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

export function RestaurantListTable({
  restaurants,
  isLoading = false,
  isRestricted = false,
  onRequestDelete,
  onEdit,
}: RestaurantListTableProps) {
  return (
    <Table>
      <TableCaption>Organization restaurants</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Address</TableHead>
          <TableHead>Timezone</TableHead>
          <TableHead>Service Mode</TableHead>
          <TableHead>Counts</TableHead>
          <TableHead className='text-right'>Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading
          ? [
              'restaurant-row-skeleton-1',
              'restaurant-row-skeleton-2',
              'restaurant-row-skeleton-3',
              'restaurant-row-skeleton-4',
              'restaurant-row-skeleton-5',
            ].map((skeletonKey) => (
              <TableRow key={skeletonKey}>
                <TableCell>
                  <Skeleton className='h-4 w-32' />
                </TableCell>
                <TableCell>
                  <Skeleton className='h-6 w-20 rounded-full' />
                </TableCell>
                <TableCell>
                  <Skeleton className='h-4 w-48' />
                </TableCell>
                <TableCell>
                  <Skeleton className='h-4 w-28' />
                </TableCell>
                <TableCell>
                  <Skeleton className='h-4 w-24' />
                </TableCell>
                <TableCell>
                  <Skeleton className='h-4 w-28' />
                </TableCell>
                <TableCell className='text-right'>
                  <Skeleton className='ml-auto h-9 w-28 rounded-md' />
                </TableCell>
              </TableRow>
            ))
          : restaurants.map((restaurant) => (
              <TableRow key={restaurant.id}>
                <TableCell>
                  <div className='space-y-1'>
                    <p className='font-medium text-neutral-dark'>{restaurant.name}</p>
                    <p className='text-xs text-neutral-500'>
                      {restaurant.phone || 'Phone not set'}
                    </p>
                  </div>
                </TableCell>
                <TableCell>{renderStatusBadge(restaurant.isActive)}</TableCell>
                <TableCell>{restaurant.address || 'Address not set yet'}</TableCell>
                <TableCell>{restaurant.timezone || 'Africa/Tunis'}</TableCell>
                <TableCell>
                  {restaurant.serviceMode === 'SELF_SERVICE' ? 'Self service' : 'Waiter service'}
                </TableCell>
                <TableCell>
                  {restaurant.managerCount} managers · {restaurant.staffCount} staff ·{' '}
                  {restaurant.tableCount} tables
                </TableCell>
                <TableCell className='text-right'>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        aria-label={`Open actions for ${restaurant.name}`}
                        disabled={isRestricted}
                        size='icon'
                        type='button'
                        variant='outline'
                      >
                        <MoreHorizontal className='h-4 w-4' />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align='end'>
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => onEdit(restaurant)}>
                        <Pencil className='h-4 w-4' />
                        Edit details
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className='text-red-700 focus:bg-red-50 focus:text-red-800'
                        disabled={!restaurant.isActive}
                        onSelect={() => onRequestDelete(restaurant)}
                      >
                        <Trash2 className='h-4 w-4' />
                        Deactivate restaurant
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
      </TableBody>
    </Table>
  )
}
