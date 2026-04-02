import { Building2 } from 'lucide-react'

import type { GetTableContextSuccessResponse } from '@/contracts/rest/menu.contract'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type TableContextHeaderProps = {
  context?: GetTableContextSuccessResponse
  isLoading?: boolean
}

const serviceModeLabel: Record<
  NonNullable<GetTableContextSuccessResponse['restaurant']>['serviceMode'],
  string
> = {
  SELF_SERVICE: 'Self service',
  WAITER: 'Waiter service',
}

export function TableContextHeader({ context, isLoading = false }: TableContextHeaderProps) {
  const restaurantName = context?.restaurant.name ?? 'Restaurant'

  return (
    <header className='fixed inset-x-0 top-0 z-50 h-16 border-b border-neutral-200 bg-surface/80 px-4 backdrop-blur-md'>
      <div className='mx-auto flex h-full w-full max-w-md items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2'>
          {context?.restaurant.logoImageUrl ? (
            <img
              alt={`${restaurantName} logo`}
              className={cn('size-8 shrink-0 rounded-full object-cover', isLoading && 'opacity-0')}
              loading='eager'
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
              src={context.restaurant.logoImageUrl}
            />
          ) : (
            <div className='flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <Building2 aria-hidden='true' className='size-4' />
            </div>
          )}
          <div className='min-w-0'>
            <p className='truncate text-sm font-semibold text-neutral-dark'>
              {restaurantName}
            </p>
            <p className='truncate text-[11px] text-neutral-500'>
              {context ? serviceModeLabel[context.restaurant.serviceMode] : 'Loading table context'}
            </p>
          </div>
        </div>
        <Badge className='border-0 bg-primary/10 text-xs font-medium text-primary'>
          Table {context?.table.number ?? '...'}
        </Badge>
      </div>
    </header>
  )
}