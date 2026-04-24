import { Building2, Clock3, MapPin, MoreHorizontal, Pencil, Store, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import type { OwnerRestaurantSummary } from '@/contracts/rest/owner.contract'

type RestaurantListGridProps = {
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

export function RestaurantListGrid({
  restaurants,
  isLoading = false,
  isRestricted = false,
  onRequestDelete,
  onEdit,
}: RestaurantListGridProps) {
  if (isLoading) {
    return (
      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {Array.from({ length: 6 }, (_, index) => index).map((item) => (
          <Card className='border-neutral-200 bg-surface shadow-sm' key={`restaurant-grid-${item}`}>
            <CardHeader className='space-y-3'>
              <div className='flex items-center justify-between gap-3'>
                <Skeleton className='h-6 w-32' />
                <Skeleton className='h-6 w-20 rounded-full' />
              </div>
              <Skeleton className='h-4 w-48' />
            </CardHeader>
            <CardContent className='space-y-3'>
              <Skeleton className='h-4 w-36' />
              <Skeleton className='h-4 w-28' />
              <Skeleton className='h-16 w-full rounded-xl' />
            </CardContent>
            <CardFooter>
              <Skeleton className='h-10 w-full rounded-md' />
            </CardFooter>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
      {restaurants.map((restaurant) => (
        <Card className='border-neutral-200 bg-surface shadow-sm' key={restaurant.id}>
          <CardHeader className='space-y-3'>
            <div className='flex items-start justify-between gap-3'>
              <div className='space-y-1'>
                <CardTitle className='text-lg'>{restaurant.name}</CardTitle>
                <p className='text-sm text-neutral-500'>
                  Created {restaurant.createdAt.slice(0, 10)}
                </p>
              </div>
              {renderStatusBadge(restaurant.isActive)}
            </div>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='space-y-2 text-sm text-neutral-600'>
              <div className='flex items-start gap-2'>
                <MapPin className='mt-0.5 h-4 w-4 shrink-0 text-neutral-500' />
                <span>{restaurant.address || 'Address not set yet'}</span>
              </div>
              <div className='flex items-center gap-2'>
                <Clock3 className='h-4 w-4 shrink-0 text-neutral-500' />
                <span>{restaurant.timezone || 'Africa/Tunis'}</span>
              </div>
              <div className='flex items-center gap-2'>
                <Store className='h-4 w-4 shrink-0 text-neutral-500' />
                <span>
                  {restaurant.serviceMode === 'SELF_SERVICE' ? 'Self service' : 'Waiter service'}
                </span>
              </div>
            </div>

            <div className='grid grid-cols-3 gap-3 rounded-2xl border border-neutral-200 bg-background/70 p-3 text-center'>
              <div>
                <p className='text-xs uppercase tracking-[0.12em] text-neutral-500'>Managers</p>
                <p className='mt-1 text-lg font-semibold text-neutral-dark'>
                  {restaurant.managerCount}
                </p>
              </div>
              <div>
                <p className='text-xs uppercase tracking-[0.12em] text-neutral-500'>Staff</p>
                <p className='mt-1 text-lg font-semibold text-neutral-dark'>
                  {restaurant.staffCount}
                </p>
              </div>
              <div>
                <p className='text-xs uppercase tracking-[0.12em] text-neutral-500'>Tables</p>
                <p className='mt-1 text-lg font-semibold text-neutral-dark'>
                  {restaurant.tableCount}
                </p>
              </div>
            </div>
          </CardContent>
          <CardFooter className='gap-2'>
            <Button
              className='flex-1'
              disabled={isRestricted}
              onClick={() => onEdit(restaurant)}
              type='button'
              variant='outline'
            >
              <Pencil className='h-4 w-4' />
              Edit Details
            </Button>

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
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}
