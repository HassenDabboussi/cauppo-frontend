import { Bell, CheckCircle2, ClipboardList, DollarSign, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  useGetWaiterStatsQuery,
  useGetWaiterOrdersQuery,
  useAcceptOrderMutation,
  useServeOrderMutation,
} from '@/services/api/waiter-api'
import { getWaiterHistorySince } from '../../../contracts/rest/waiter-history.contract'
import type { WaiterOrderSummary } from '@/contracts/rest/waiter-orders.contract'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/currency'
import { WaiterOrderCard } from '@/pages/waiter/waiter-order-card'

interface KPICardConfig {
  icon: LucideIcon
  label: string
  value: string | number
  color: string
}

function KPICardInner({ card }: { card: KPICardConfig }) {
  return (
    <>
      <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
        <CardTitle className='text-xs font-medium text-neutral-500'>{card.label}</CardTitle>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.color}`}>
          <card.icon className='h-4 w-4' />
        </div>
      </CardHeader>
      <CardContent>
        <div className='text-2xl font-bold text-neutral-dark tabular-nums'>{card.value}</div>
      </CardContent>
    </>
  )
}

const STATUS_SORT_ORDER: Record<string, number> = {
  READY: 0,
  PREPARING: 1,
  ACCEPTED: 2,
  PENDING: 3,
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  PENDING: { label: 'Pending', color: 'bg-amber-500', icon: Clock },
  ACCEPTED: { label: 'Accepted', color: 'bg-cyan-500', icon: CheckCircle2 },
  PREPARING: { label: 'Preparing', color: 'bg-blue-500', icon: Users },
  READY: { label: 'Ready', color: 'bg-emerald-500', icon: CheckCircle2 },
  SERVED: { label: 'Served', color: 'bg-green-600', icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelled', color: 'bg-red-400', icon: Clock },
}

import { Clock } from 'lucide-react'

export function WaiterDashboardPage() {
  const [dashboardTab, setDashboardTab] = useState<'active' | 'completed'>('active')
  const historySince = getWaiterHistorySince()

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useGetWaiterStatsQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  })

  const {
    data: ordersData,
    isLoading: ordersLoading,
    isError: ordersError,
  } = useGetWaiterOrdersQuery(
    dashboardTab === 'completed' ? { tab: 'completed', since: historySince } : { tab: 'active' },
    { refetchOnMountOrArgChange: true, refetchOnFocus: true },
  )

  const [acceptOrder, { isLoading: isAccepting }] = useAcceptOrderMutation()
  const [serveOrder, { isLoading: isServing }] = useServeOrderMutation()
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null)
  const [servingOrderId, setServingOrderId] = useState<string | null>(null)
  const [acceptError, setAcceptError] = useState<string | null>(null)
  const [serveError, setServeError] = useState<string | null>(null)
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)

  useEffect(() => {
    const interval = setInterval(() => {
      void refetchStats()
    }, 30_000)
    return () => clearInterval(interval)
  }, [refetchStats])

  const handleAccept = async (orderId: string) => {
    setAcceptingOrderId(orderId)
    setAcceptError(null)
    try {
      await acceptOrder(orderId).unwrap()
    } catch (err) {
      setAcceptError(
        (err as { data?: { error?: { message?: string } } })?.data?.error?.message ??
          'Failed to accept order.',
      )
      setTimeout(() => setAcceptError(null), 5000)
    } finally {
      setAcceptingOrderId(null)
    }
  }

  const handleServe = async (orderId: string) => {
    setServingOrderId(orderId)
    setServeError(null)
    try {
      await serveOrder(orderId).unwrap()
    } catch (err) {
      setServeError(
        (err as { data?: { error?: { message?: string } } })?.data?.error?.message ??
          'Failed to serve order.',
      )
      setTimeout(() => setServeError(null), 5000)
    } finally {
      setServingOrderId(null)
    }
  }

  const toggleExpand = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId))
  }

  if (statsLoading || ordersLoading) {
    return <DashboardSkeleton />
  }

  if (statsError || !stats) {
    return (
      <div className='flex min-h-[40vh] flex-col items-center justify-center text-center'>
        <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100'>
          <ClipboardList className='h-8 w-8 text-red-500' />
        </div>
        <h2 className='mt-3 text-lg font-semibold text-neutral-dark'>Could not load dashboard</h2>
        <p className='mt-1 text-sm text-neutral-500'>Please check your connection and try again.</p>
      </div>
    )
  }

  const kpiCards: KPICardConfig[] = [
    {
      icon: ClipboardList,
      label: 'Active Orders',
      value: stats.activeOrders,
      color: 'bg-primary/10 text-primary',
    },
    {
      icon: CheckCircle2,
      label: 'Completed Today',
      value: stats.completedToday,
      color: 'bg-amber-100 text-amber-700',
    },
    {
      icon: Users,
      label: 'Occupied Tables',
      value: stats.occupiedTables,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      icon: DollarSign,
      label: 'Today Revenue',
      value: formatCurrency(stats.todayRevenue),
      color: 'bg-emerald-50 text-emerald-600',
    },
  ]

  const serviceModeBadge =
    stats.serviceMode === 'SELF_SERVICE' ? 'bg-red-100 text-red-700' : 'bg-primary/10 text-primary'

  const orders = ordersData?.orders ?? []
  const sortedOrders = [...orders].sort(
    (a, b) => (STATUS_SORT_ORDER[a.status] ?? 99) - (STATUS_SORT_ORDER[b.status] ?? 99),
  )

  const groupedOrders = sortedOrders.reduce(
    (acc, order) => {
      if (!acc[order.status]) acc[order.status] = []
      acc[order.status].push(order)
      return acc
    },
    {} as Record<string, WaiterOrderSummary[]>,
  )

  const statusOrder =
    dashboardTab === 'active'
      ? ['READY', 'PENDING', 'ACCEPTED', 'PREPARING'].filter((s) => groupedOrders[s]?.length)
      : ['SERVED', 'CANCELLED'].filter((s) => groupedOrders[s]?.length)

  return (
    <div className='fade-up space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight text-neutral-dark'>Dashboard</h1>
          <p className='mt-1 text-sm text-neutral-500'>Your restaurant overview at a glance</p>
        </div>
        <div className='flex items-center gap-3'>
          <span className={`rounded-full ${serviceModeBadge} px-3 py-1 text-xs font-semibold`}>
            {stats.serviceMode === 'SELF_SERVICE' ? 'Self-Service Active' : 'Waiter Service'}
          </span>
          <button
            aria-label='Notifications'
            className='relative flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-dark'
            type='button'
          >
            <Bell className='h-4 w-4' />
            {stats.activeOrders > 0 ? (
              <span className='absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white'>
                {stats.activeOrders}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      <div className='grid grid-cols-2 gap-3 md:grid-cols-4'>
        {kpiCards.map((card) => (
          <Card className='border-border/60 bg-surface' key={card.label}>
            <KPICardInner card={card} />
          </Card>
        ))}
      </div>

      {acceptError ? (
        <div className='rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800'>
          {acceptError}
        </div>
      ) : null}
      {serveError ? (
        <div className='rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800'>
          {serveError}
        </div>
      ) : null}

      <div className='flex gap-2'>
        <button
          className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
            dashboardTab === 'active'
              ? 'bg-primary text-white'
              : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-100'
          }`}
          onClick={() => setDashboardTab('active')}
          type='button'
        >
          Active ({stats.activeOrders})
        </button>
        <button
          className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
            dashboardTab === 'completed'
              ? 'bg-primary text-white'
              : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-100'
          }`}
          onClick={() => setDashboardTab('completed')}
          type='button'
        >
          Completed ({stats.completedToday})
        </button>
      </div>

      {orders.length === 0 ? (
        <div className='flex min-h-[20vh] flex-col items-center justify-center text-center'>
          <ClipboardList className='mb-2 h-8 w-8 text-neutral-300' />
          <p className='text-sm text-neutral-400'>
            {dashboardTab === 'active'
              ? 'All caught up! New orders will appear here.'
              : 'No completed orders yet.'}
          </p>
        </div>
      ) : (
        <div className='space-y-6'>
          {statusOrder.map((status) => {
            const config = STATUS_CONFIG[status] ?? {
              label: status,
              color: 'bg-neutral-500',
              icon: Clock,
            }
            return (
              <div key={status}>
                <div className='mb-3 flex items-center gap-2'>
                  <div className={`h-3 w-3 rounded-full ${config.color}`} />
                  <h3 className='text-sm font-semibold uppercase tracking-wider text-neutral-500'>
                    {config.label}
                  </h3>
                  <span className='rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-500'>
                    {groupedOrders[status].length}
                  </span>
                </div>
                <div className='space-y-2'>
                  {groupedOrders[status].map((order) => (
                    <WaiterOrderCard
                      acceptingOrderId={acceptingOrderId}
                      expandedOrderId={expandedOrderId}
                      isAccepting={isAccepting}
                      isServing={isServing}
                      key={order.id}
                      onAccept={handleAccept}
                      onServe={handleServe}
                      onToggleExpand={toggleExpand}
                      order={order}
                      servingOrderId={servingOrderId}
                    />
                  ))}
                </div>
              </div>
            )
          })}
          <Link
            className='block text-center text-sm font-medium text-primary hover:underline'
            to='/waiter/orders'
          >
            View all orders in detail →
          </Link>
        </div>
      )}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className='fade-up space-y-6'>
      <div className='flex items-center justify-between'>
        <div className='space-y-2'>
          <div className='h-7 w-32 animate-pulse rounded bg-neutral-200' />
          <div className='h-4 w-48 animate-pulse rounded bg-neutral-100' />
        </div>
        <div className='h-9 w-9 animate-pulse rounded-full bg-neutral-200' />
      </div>
      <div className='grid grid-cols-2 gap-3 md:grid-cols-4'>
        {['waiter-kpi-1', 'waiter-kpi-2', 'waiter-kpi-3', 'waiter-kpi-4'].map((skeletonId) => (
          <Card className='border-border/60 bg-surface' key={skeletonId}>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <div className='h-4 w-20 animate-pulse rounded bg-neutral-200' />
              <div className='h-8 w-8 animate-pulse rounded-lg bg-neutral-200' />
            </CardHeader>
            <CardContent>
              <div className='h-8 w-16 animate-pulse rounded bg-neutral-200' />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className='flex gap-2'>
        <div className='h-9 w-24 animate-pulse rounded-full bg-neutral-200' />
        <div className='h-9 w-28 animate-pulse rounded-full bg-neutral-200' />
      </div>
      {['waiter-card-skeleton-1', 'waiter-card-skeleton-2'].map((skeletonId) => (
        <Card className='border-border/60 bg-surface' key={skeletonId}>
          <div className='flex items-center gap-4 px-4 py-3'>
            <div className='w-1.5 self-stretch animate-pulse rounded-lg bg-neutral-200' />
            <div className='flex-1 space-y-2'>
              <div className='h-6 w-16 animate-pulse rounded bg-neutral-200' />
              <div className='h-4 w-32 animate-pulse rounded bg-neutral-100' />
            </div>
            <div className='h-9 w-20 animate-pulse rounded-full bg-neutral-200' />
          </div>
        </Card>
      ))}
    </div>
  )
}
