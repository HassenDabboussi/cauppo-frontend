import { MessageSquareText, Search } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { formatCurrency } from '@/lib/currency'
import { useGetCustomerOrdersQuery } from '@/services/api/customer-api'

const historyFilters = [
  { key: 'all', label: 'All' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
] as const

function groupHistoryLabel(timestamp: string) {
  const date = new Date(timestamp)
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.floor((startOfToday.getTime() - startOfTarget.getTime()) / 86_400_000)

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return 'This Week'

  return date.toLocaleString(undefined, { month: 'long', year: 'numeric' })
}

export function CustomerProfileOrderHistoryPage() {
  const { data, isLoading, isError, error } = useGetCustomerOrdersQuery({
    tab: 'history',
    limit: 20,
  })
  const [activeFilter, setActiveFilter] = useState<(typeof historyFilters)[number]['key']>('all')
  const [searchValue, setSearchValue] = useState('')

  if (isLoading) {
    return <div className='text-sm text-neutral-500'>Loading order history...</div>
  }

  if (isError) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {typeof error === 'object' && error && 'message' in error
            ? String(error.message)
            : 'Order history could not be loaded.'}
        </AlertDescription>
      </Alert>
    )
  }

  if (!data || data.orders.length === 0) {
    return <div className='text-sm text-neutral-500'>No order history yet.</div>
  }

  const normalizedSearch = searchValue.trim().toLowerCase()

  const filteredOrders = data.orders.filter((order) => {
    if (activeFilter === 'completed' && !['SERVED', 'PAID'].includes(order.status)) {
      return false
    }

    if (activeFilter === 'cancelled' && order.status !== 'CANCELLED') {
      return false
    }

    if (!normalizedSearch) {
      return true
    }

    return (
      order.restaurantName.toLowerCase().includes(normalizedSearch) ||
      order.id.toLowerCase().includes(normalizedSearch) ||
      order.tableNumber.toLowerCase().includes(normalizedSearch)
    )
  })

  const groupedOrders = filteredOrders.reduce<Record<string, typeof filteredOrders>>(
    (groups, order) => {
      const key = groupHistoryLabel(order.createdAt)
      groups[key] = [...(groups[key] ?? []), order]
      return groups
    },
    {},
  )

  const counts = {
    all: data.orders.length,
    cancelled: data.orders.filter((order) => order.status === 'CANCELLED').length,
    completed: data.orders.filter((order) => ['SERVED', 'PAID'].includes(order.status)).length,
  }

  return (
    <div className='space-y-3'>
      <div className='flex gap-2 overflow-x-auto pb-1'>
        {historyFilters.map((filter) => (
          <Button
            className='rounded-full'
            key={filter.key}
            onClick={() => setActiveFilter(filter.key)}
            type='button'
            variant={activeFilter === filter.key ? 'default' : 'secondary'}
          >
            {filter.label} ({counts[filter.key]})
          </Button>
        ))}
      </div>

      <div className='relative'>
        <Search
          aria-hidden='true'
          className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400'
        />
        <Input
          className='pl-9'
          onChange={(event) => setSearchValue(event.target.value)}
          placeholder='Search orders...'
          value={searchValue}
        />
      </div>

      {filteredOrders.length === 0 ? (
        <div className='text-sm text-neutral-500'>No matching orders.</div>
      ) : null}

      {Object.entries(groupedOrders).map(([groupLabel, orders]) => (
        <section className='space-y-3' key={groupLabel}>
          <p className='px-1 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400'>
            {groupLabel}
          </p>
          {orders.map((order) => (
            <div className='space-y-2' key={order.id}>
              <NavLink className='block' to={`/profile/orders/${order.id}`}>
                <Card className='transition-shadow hover:shadow-md'>
                  <CardContent className='flex items-center justify-between gap-4 p-4'>
                    <div className='min-w-0 space-y-1'>
                      <p className='truncate text-sm font-semibold text-neutral-dark'>
                        {order.restaurantName}
                      </p>
                      <p className='text-xs text-neutral-500'>
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                      <p className='text-xs text-neutral-500'>
                        {order.itemCount} item{order.itemCount === 1 ? '' : 's'} ·{' '}
                        {formatCurrency(order.totalPrice)}
                      </p>
                    </div>
                    <Badge
                      className={`border-0 ${
                        order.status === 'CANCELLED'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {order.status === 'CANCELLED' ? 'Cancelled' : 'Completed'}
                    </Badge>
                  </CardContent>
                </Card>
              </NavLink>
              {order.status !== 'CANCELLED' && !order.feedbackSubmitted ? (
                <Button asChild className='w-full' type='button' variant='outline'>
                  <NavLink to={`/order/${order.id}/feedback`}>
                    <MessageSquareText aria-hidden='true' className='size-4' />
                    Leave feedback
                  </NavLink>
                </Button>
              ) : null}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
