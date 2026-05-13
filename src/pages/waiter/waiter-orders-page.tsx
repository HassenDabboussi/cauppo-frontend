import {
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Loader2,
  ShoppingBag,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  useGetWaiterOrdersQuery,
  useAcceptOrderMutation,
  useServeOrderMutation,
  useGetWaiterStatsQuery,
} from '@/services/api/waiter-api'
import { getWaiterHistorySince } from '../../../contracts/rest/waiter-history.contract'
import type {
  StaffTableOrderParticipantSection,
  WaiterOrderSummary,
} from '@/contracts/rest/waiter-orders.contract'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  formatCurrency,
  formatOrderGroupLabel,
  formatParticipantCount,
} from '@/lib/order-grouping-display'

const STATUS_SORT_ORDER: Record<string, number> = {
  READY: 0,
  PREPARING: 1,
  ACCEPTED: 2,
  PENDING: 3,
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  PENDING: { label: 'Pending', color: 'bg-amber-500', icon: Clock },
  ACCEPTED: { label: 'Accepted', color: 'bg-cyan-500', icon: CheckCircle2 },
  PREPARING: { label: 'Preparing', color: 'bg-blue-500', icon: Utensils },
  READY: { label: 'Ready', color: 'bg-emerald-500', icon: ShoppingBag },
  SERVED: { label: 'Served', color: 'bg-green-600', icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelled', color: 'bg-red-400', icon: Clock },
}

export function WaiterOrdersPage() {
  const [tab, setTab] = useState<'active' | 'completed'>('active')
  const historySince = getWaiterHistorySince()

  const {
    data: ordersData,
    isLoading,
    isError,
  } = useGetWaiterOrdersQuery(
    tab === 'completed'
      ? { tab: 'completed', since: historySince }
      : { tab: 'active' },
    { refetchOnMountOrArgChange: true, refetchOnFocus: true },
  )

  const [acceptOrder, { isLoading: isAccepting }] = useAcceptOrderMutation()
  const [serveOrder, { isLoading: isServing }] = useServeOrderMutation()
  const {
    data: stats,
    isError: statsError,
    isLoading: statsLoading,
  } = useGetWaiterStatsQuery(undefined, {
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  })

  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null)
  const [servingOrderId, setServingOrderId] = useState<string | null>(null)
  const [acceptError, setAcceptError] = useState<string | null>(null)
  const [serveError, setServeError] = useState<string | null>(null)
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)

  const waiterActionsEnabled = stats?.serviceMode === 'WAITER'
  const waiterActionLabel = statsLoading
    ? 'Checking mode'
    : stats?.serviceMode === 'SELF_SERVICE'
      ? 'Self-service'
      : 'Mode unavailable'

  const handleAccept = async (orderId: string) => {
    setAcceptingOrderId(orderId)
    setAcceptError(null)
    try {
      await acceptOrder(orderId).unwrap()
    } catch (err) {
      setAcceptError(
        (err as { data?: { error?: { message?: string } } })?.data?.error?.message ??
        'Failed to accept order. It may have been claimed by another waiter.',
      )
      setTimeout(() => setAcceptError(null), 5000)
    } finally {
      setAcceptingOrderId(null)
    }
  }

  const toggleExpand = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId))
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

  if (isError) {
    return (
      <div className='flex min-h-[40vh] flex-col items-center justify-center text-center'>
        <ClipboardList className='mb-3 h-10 w-10 text-red-300' />
        <h2 className='text-lg font-semibold text-neutral-dark'>
          Could not load orders
        </h2>
        <p className='mt-1 text-sm text-neutral-500'>
          Please check your connection and try again.
        </p>
      </div>
    )
  }

  const data = ordersData ?? { orders: [], counts: { active: 0, completed: 0 } }
  const sortedOrders = [...data.orders].sort(
    (a, b) =>
      (STATUS_SORT_ORDER[a.status] ?? 99) - (STATUS_SORT_ORDER[b.status] ?? 99),
  )

  const groupedOrders = sortedOrders.reduce(
    (acc, order) => {
      const status = order.status
      if (!acc[status]) {
        acc[status] = []
      }
      acc[status].push(order)
      return acc
    },
    {} as Record<string, WaiterOrderSummary[]>,
  )

  const statusOrder = ['READY', 'PENDING', 'ACCEPTED', 'PREPARING'].filter(
    (s) => groupedOrders[s] && groupedOrders[s].length > 0,
  )

  return (
    <div className='fade-up space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight text-neutral-dark'>
            Orders
          </h1>
          <p className='mt-1 text-sm text-neutral-500'>
            {tab === 'completed'
              ? 'Completed orders history'
              : `${data.counts.active} active, ${data.counts.completed} completed`}
          </p>
        </div>
        <div className='flex gap-2'>
          <button
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              tab !== 'completed'
                ? 'bg-primary text-white'
                : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-100'
            }`}
            onClick={() => setTab('active')}
            type='button'
          >
            Active{` (${data.counts.active})`}
          </button>
          <button
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              tab === 'completed'
                ? 'bg-primary text-white'
                : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-100'
            }`}
            onClick={() => setTab('completed')}
            type='button'
          >
            Completed{` (${data.counts.completed})`}
          </button>
        </div>
      </div>

      {acceptError ? (
        <div className='animate-slide-down rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800'>
          {acceptError}
        </div>
      ) : null}
      {serveError ? (
        <div className='animate-slide-down rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800'>
          {serveError}
        </div>
      ) : null}

      {stats?.serviceMode === 'SELF_SERVICE' ? (
        <Alert>
          <AlertTitle>Self-service mode is active</AlertTitle>
          <AlertDescription>
            Waiter acceptance and serving actions are hidden while the restaurant is operating in self-service mode.
          </AlertDescription>
        </Alert>
      ) : null}

      {statsError ? (
        <Alert>
          <AlertTitle>Service-mode status is temporarily unavailable</AlertTitle>
          <AlertDescription>
            Orders remain visible, but waiter-only actions stay disabled until the authoritative mode check recovers.
          </AlertDescription>
        </Alert>
      ) : null}

      {sortedOrders.length === 0 ? (
        <div className='flex min-h-[30vh] flex-col items-center justify-center text-center'>
          <div className='mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-neutral-100'>
            <ClipboardList className='h-10 w-10 text-neutral-300' />
          </div>
          <h2 className='mt-4 text-lg font-semibold text-neutral-dark'>
            {tab === 'completed' ? 'No completed orders yet' : 'All caught up!'}
          </h2>
          <p className='mt-1 text-sm text-neutral-500'>
            {tab === 'completed'
              ? 'Served orders will appear here.'
              : 'New orders will appear here as they come in.'}
          </p>
        </div>
      ) : tab === 'completed' ? (
        <CompletedOrdersList
          onToggleExpand={toggleExpand}
          orders={sortedOrders}
          expandedOrderId={expandedOrderId}
        />
      ) : (
        <ActiveOrdersList
          acceptingOrderId={acceptingOrderId}
          expandedOrderId={expandedOrderId}
          groupedOrders={groupedOrders}
          isAccepting={isAccepting}
          isServing={isServing}
          onAccept={handleAccept}
          onServe={handleServe}
          onToggleExpand={toggleExpand}
          servingOrderId={servingOrderId}
          statusOrder={statusOrder}
          waiterActionLabel={waiterActionLabel}
          waiterActionsEnabled={waiterActionsEnabled}
        />
      )}
    </div>
  )
}

interface OrderCardProps {
  order: WaiterOrderSummary
  acceptingOrderId: string | null
  servingOrderId: string | null
  isAccepting: boolean
  isServing: boolean
  expandedOrderId: string | null
  onAccept: (orderId: string) => void
  onServe: (orderId: string) => void
  onToggleExpand: (orderId: string) => void
  waiterActionsEnabled: boolean
  waiterActionLabel: string
}

function OrderCard({
  order,
  acceptingOrderId,
  servingOrderId,
  isAccepting,
  isServing,
  expandedOrderId,
  onAccept,
  onServe,
  onToggleExpand,
  waiterActionsEnabled,
  waiterActionLabel,
}: OrderCardProps) {
  const isExpanded = expandedOrderId === order.id
  const isAcceptBusy = acceptingOrderId === order.id && isAccepting
  const isServeBusy = servingOrderId === order.id && isServing
  const config = STATUS_CONFIG[order.status]
  const groupLabel = formatOrderGroupLabel(order)
  const participantCountLabel = formatParticipantCount(order)
  const tableTotal = order.tableTotal ?? order.totalPrice

  const elapsedText =
    order.elapsedMinutes != null
      ? order.elapsedMinutes < 1
        ? 'Just now'
        : `${Math.floor(order.elapsedMinutes)}m ago`
      : ''

  return (
    <Card
      className={`group border-border/60 bg-surface transition-shadow hover:shadow-md ${
        order.status === 'READY' ? 'ring-1 ring-emerald-200' : ''
      }`}
    >
      <div className='flex items-stretch'>
        <div
          className={`w-1.5 shrink-0 rounded-l-lg ${config.color} ${
            order.status === 'READY' ? 'animate-pulse' : ''
          }`}
        />

        <div className='min-w-0 flex-1'>
          <button
            className='flex w-full items-center gap-4 px-4 py-3 text-left'
            onClick={() => onToggleExpand(order.id)}
            type='button'
          >
            <div className='min-w-0 flex-1'>
              <div className='flex items-center gap-2'>
                <span className='text-xl font-bold tabular-nums text-neutral-dark'>
                  {formatWaiterTableLabel(order.tableNumber)}
                </span>
                {elapsedText ? (
                  <span className='rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-500'>
                    {elapsedText}
                  </span>
                ) : null}
              </div>
              <div className='mt-0.5 flex items-center gap-2'>
                <span className='truncate text-xs text-neutral-400'>
                  #{order.id.slice(0, 8)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    config.color.replace('bg-', 'bg-').replace('500', '100')
                  } ${
                    config.color.replace('bg-', 'text-').replace('500', '700')
                  }`}
                >
                  <config.icon className='h-3 w-3' />
                  {config.label}
                </span>
                {groupLabel ? (
                  <span className='rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary'>
                    {groupLabel}
                  </span>
                ) : null}
                {participantCountLabel ? (
                  <span className='rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-neutral-600'>
                    {participantCountLabel}
                  </span>
                ) : null}
              </div>
            </div>

            <div className='hidden shrink-0 text-right sm:block'>
              <p className='text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-400'>
                Table total
              </p>
              <p className='text-sm font-bold text-neutral-dark'>{formatCurrency(tableTotal)}</p>
            </div>

            <ChevronDown
              className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isExpanded ? (
            <div className='transition-all duration-200'>
              <div className='space-y-2 border-t border-neutral-100 px-4 py-3'>
                <OrderDetail order={order} />
              </div>
            </div>
          ) : null}
        </div>

        <div className='flex shrink-0 items-center pr-3'>
          {!waiterActionsEnabled && (order.status === 'PENDING' || order.status === 'READY') ? (
            <span className='rounded-full border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-500'>
              {waiterActionLabel}
            </span>
          ) : order.status === 'PENDING' ? (
            <button
              className='rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-50'
              disabled={isAcceptBusy}
              onClick={(e) => {
                e.stopPropagation()
                onAccept(order.id)
              }}
              type='button'
            >
              {isAcceptBusy ? (
                <span className='flex items-center gap-2'>
                  <Loader2 className='h-4 w-4 animate-spin' />
                  Accepting...
                </span>
              ) : (
                'Accept'
              )}
            </button>
          ) : order.status === 'READY' ? (
            <button
              className='rounded-full bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-200 transition-all hover:bg-emerald-600 active:scale-95 disabled:opacity-50'
              disabled={isServeBusy}
              onClick={(e) => {
                e.stopPropagation()
                onServe(order.id)
              }}
              type='button'
            >
              {isServeBusy ? (
                <span className='flex items-center gap-2'>
                  <Loader2 className='h-4 w-4 animate-spin' />
                  Serving...
                </span>
              ) : (
                'Serve!'
              )}
            </button>
          ) : order.status === 'SERVED' || order.status === 'CANCELLED' ? (
            <span
              className={`rounded-full px-3 py-2 text-xs font-medium ${
                order.status === 'SERVED'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-500'
              }`}
            >
              {order.status === 'SERVED' ? 'Served' : 'Cancelled'}
            </span>
          ) : (
            <span className='rounded-full border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-400'>
              <Utensils className='h-4 w-4' />
            </span>
          )}
        </div>
      </div>
    </Card>
  )
}

function OrderDetail({ order }: { order: WaiterOrderSummary }) {
  return (
    <div className='space-y-3'>
      <div className='grid grid-cols-2 gap-2 text-sm'>
        <div>
          <span className='text-xs text-neutral-400'>Status</span>
          <p className='font-medium text-neutral-dark'>
            {STATUS_CONFIG[order.status].label}
          </p>
        </div>
        <div>
          <span className='text-xs text-neutral-400'>Table</span>
          <p className='font-medium text-neutral-dark'>
            {formatWaiterTableLabel(order.tableNumber)}
          </p>
        </div>
        <div>
          <span className='text-xs text-neutral-400'>Service Mode</span>
          <p className='font-medium text-neutral-dark'>{order.serviceMode}</p>
        </div>
        <div>
          <span className='text-xs text-neutral-400'>Table Total</span>
          <p className='font-medium text-neutral-dark'>
            {formatCurrency(order.tableTotal ?? order.totalPrice)}
          </p>
        </div>
        <div>
          <span className='text-xs text-neutral-400'>Session</span>
          <p className='font-medium text-neutral-dark'>
            {order.tableSessionId
              ? order.tableSessionId.slice(0, 8)
              : '—'}
          </p>
        </div>
      </div>

      <ParticipantSections sections={order.participantSections ?? []} />

      <div className='flex items-center gap-2 rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2'>
        <div className='flex items-center gap-1'>
          {['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED'].map(
            (step, index) => {
              const isCompleted =
                STATUS_SORT_ORDER[order.status] !== undefined &&
                index <= STATUS_SORT_ORDER[order.status]
              const isCurrent = order.status === step
              return (
                <div className='flex items-center' key={step}>
                  {index > 0 ? (
                    <div
                      className={`h-0.5 w-4 ${
                        isCompleted ? 'bg-primary' : 'bg-neutral-200'
                      }`}
                    />
                  ) : null}
                  <div
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                      isCompleted
                        ? 'bg-primary text-white'
                        : 'bg-neutral-200 text-neutral-400'
                    } ${isCurrent ? 'ring-2 ring-primary/30' : ''}`}
                  >
                    {isCompleted && !isCurrent ? '✓' : index + 1}
                  </div>
                </div>
              )
            },
          )}
        </div>
      </div>

      <Link
        className='block text-center text-xs font-medium text-primary hover:underline'
        to={`/waiter/orders/${order.id}`}
      >
        View full details →
      </Link>
    </div>
  )
}

function ParticipantSections({
  sections,
}: {
  sections: ReadonlyArray<StaffTableOrderParticipantSection>
}) {
  if (sections.length === 0) {
    return null
  }

  return (
    <div className='space-y-2 rounded-xl border border-neutral-100 bg-white px-3 py-3'>
      <p className='text-xs font-semibold uppercase tracking-[0.14em] text-neutral-400'>
        Participant sections
      </p>
      <div className='space-y-2'>
        {sections.map((section) => (
          <div className='rounded-lg bg-neutral-50 px-3 py-2' key={section.participantId}>
            <div className='flex items-center justify-between gap-3'>
              <div>
                <p className='text-sm font-semibold text-neutral-dark'>{section.displayName}</p>
                <p className='text-[11px] uppercase tracking-[0.12em] text-neutral-400'>
                  {section.role.toLowerCase()}
                </p>
              </div>
              <p className='text-sm font-semibold text-neutral-dark'>{formatCurrency(section.subtotal)}</p>
            </div>
            {section.lines.length > 0 ? (
              <div className='mt-2 space-y-1 text-xs text-neutral-500'>
                {section.lines.map((line) => (
                  <p key={line.id}>
                    {line.quantity}x {line.menuItemName}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

interface ActiveOrdersListProps {
  statusOrder: string[]
  groupedOrders: Record<string, WaiterOrderSummary[]>
  acceptingOrderId: string | null
  servingOrderId: string | null
  isAccepting: boolean
  isServing: boolean
  expandedOrderId: string | null
  onAccept: (orderId: string) => void
  onServe: (orderId: string) => void
  onToggleExpand: (orderId: string) => void
  waiterActionsEnabled: boolean
  waiterActionLabel: string
}

function ActiveOrdersList({
  statusOrder,
  groupedOrders,
  acceptingOrderId,
  servingOrderId,
  isAccepting,
  isServing,
  expandedOrderId,
  onAccept,
  onServe,
  onToggleExpand,
  waiterActionsEnabled,
  waiterActionLabel,
}: ActiveOrdersListProps) {
  return (
    <div className='space-y-6'>
      {statusOrder.map((status) => {
        const config = STATUS_CONFIG[status] ?? { label: status, color: 'bg-neutral-500', icon: Clock }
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
            <div className='space-y-3'>
              {groupedOrders[status].map((order) => (
                <OrderCard
                  acceptingOrderId={acceptingOrderId}
                  expandedOrderId={expandedOrderId}
                  isAccepting={isAccepting}
                  isServing={isServing}
                  key={order.id}
                  onAccept={onAccept}
                  onServe={onServe}
                  onToggleExpand={onToggleExpand}
                  order={order}
                  servingOrderId={servingOrderId}
                  waiterActionLabel={waiterActionLabel}
                  waiterActionsEnabled={waiterActionsEnabled}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

interface CompletedOrdersListProps {
  orders: WaiterOrderSummary[]
  expandedOrderId: string | null
  onToggleExpand: (orderId: string) => void
}

function CompletedOrdersList({
  orders,
  expandedOrderId,
  onToggleExpand,
}: CompletedOrdersListProps) {
  const groupedByHour = orders.reduce(
    (acc, order) => {
      const hour = formatWaiterHistoryGroupLabel(order.completedAt ?? order.createdAt)
      if (!acc[hour]) {
        acc[hour] = []
      }
      acc[hour].push(order)
      return acc
    },
    {} as Record<string, WaiterOrderSummary[]>,
  )
  const summary = calculateWaiterHistorySummary(orders)

  return (
    <div className='space-y-6'>
      {Object.entries(groupedByHour).map(([hour, hourOrders]) => (
        <div key={hour}>
          <h3 className='sticky top-12 z-10 mb-3 bg-background/95 py-1 text-xs font-semibold uppercase text-neutral-400 backdrop-blur'>
            {hour}
          </h3>
          <div className='space-y-2'>
            {hourOrders.map((order) => {
              const config = STATUS_CONFIG[order.status] ?? { label: order.status, color: 'bg-neutral-500', icon: Clock }
              return (
                <OrderCard
                  acceptingOrderId={null}
                  expandedOrderId={expandedOrderId}
                  isAccepting={false}
                  isServing={false}
                  key={order.id}
                  onAccept={() => {}}
                  onServe={() => {}}
                  onToggleExpand={onToggleExpand}
                  order={order}
                  servingOrderId={null}
                  waiterActionLabel='Completed'
                  waiterActionsEnabled={false}
                />
              )
            })}
          </div>
        </div>
      ))}

      <Card className='border-border/60 bg-primary/5'>
        <CardContent className='flex items-center justify-between px-4 py-4'>
          <div>
            <p className='text-xs font-medium text-neutral-500'>Completed Today</p>
            <p className='text-lg font-bold text-neutral-dark'>{summary.completedCount}</p>
          </div>
          <div className='text-right'>
            <p className='text-xs font-medium text-neutral-500'>Avg Order Value</p>
            <p className='text-lg font-bold text-neutral-dark'>{formatWaiterCurrency(summary.averageOrderValue)}</p>
          </div>
          <div className='text-right'>
            <p className='text-xs font-medium text-neutral-500'>Revenue</p>
            <p className='text-lg font-bold text-neutral-dark'>{formatWaiterCurrency(summary.totalRevenue)}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function calculateWaiterHistorySummary(orders: ReadonlyArray<WaiterOrderSummary>) {
  const servedOrders = orders.filter((order) => order.status === 'SERVED')
  const totalRevenue = servedOrders.reduce((sum, order) => sum + order.totalPrice, 0)

  return {
    averageOrderValue: servedOrders.length > 0 ? totalRevenue / servedOrders.length : 0,
    completedCount: servedOrders.length,
    totalRevenue,
  }
}

function formatWaiterCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatWaiterHistoryGroupLabel(timestamp: string) {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) {
    return 'History'
  }

  const now = new Date()
  const isToday =
    date.getUTCFullYear() === now.getUTCFullYear() &&
    date.getUTCMonth() === now.getUTCMonth() &&
    date.getUTCDate() === now.getUTCDate()

  if (isToday) {
    return 'Today'
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

export function formatWaiterTableLabel(tableNumber: string | null) {
  const trimmedTableNumber = tableNumber?.trim()
  if (!trimmedTableNumber) {
    return 'Table unavailable'
  }

  return `Table ${trimmedTableNumber}`
}

function OrdersSkeleton() {
  return (
    <div className='fade-up space-y-6'>
      <div className='flex items-center justify-between'>
        <div className='space-y-2'>
          <div className='h-7 w-24 animate-pulse rounded bg-neutral-200' />
          <div className='h-4 w-40 animate-pulse rounded bg-neutral-100' />
        </div>
        <div className='flex gap-2'>
          <div className='h-9 w-20 animate-pulse rounded-full bg-neutral-200' />
          <div className='h-9 w-24 animate-pulse rounded-full bg-neutral-200' />
        </div>
      </div>
      {['skeleton-group-1', 'skeleton-group-2', 'skeleton-group-3'].map((groupId) => (
        <div key={groupId}>
          <div className='mb-3 flex items-center gap-2'>
            <div className='h-3 w-3 animate-pulse rounded-full bg-neutral-200' />
            <div className='h-4 w-20 animate-pulse rounded bg-neutral-200' />
          </div>
          {['skeleton-card-1', 'skeleton-card-2'].map((cardId) => (
            <Card
              className='mb-2 border-border/60 bg-surface'
              key={`${groupId}-${cardId}`}
            >
              <div className='flex items-center gap-4 px-4 py-3'>
                <div className='w-1.5 shrink-0 self-stretch animate-pulse rounded-lg bg-neutral-200' />
                <div className='flex-1 space-y-2'>
                  <div className='h-6 w-16 animate-pulse rounded bg-neutral-200' />
                  <div className='h-4 w-32 animate-pulse rounded bg-neutral-100' />
                </div>
                <div className='h-9 w-20 animate-pulse rounded-full bg-neutral-200' />
              </div>
            </Card>
          ))}
        </div>
      ))}
    </div>
  )
}
