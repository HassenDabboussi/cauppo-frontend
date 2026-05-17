import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  ShoppingBag,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import type { WaiterOrderSummary } from '@/contracts/rest/waiter-orders.contract'
import { Card } from '@/components/ui/card'

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  PENDING: { label: 'Pending', color: 'bg-amber-500', icon: Clock },
  ACCEPTED: { label: 'Accepted', color: 'bg-cyan-500', icon: CheckCircle2 },
  PREPARING: { label: 'Preparing', color: 'bg-blue-500', icon: Utensils },
  READY: { label: 'Ready', color: 'bg-emerald-500', icon: ShoppingBag },
  SERVED: { label: 'Served', color: 'bg-green-600', icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelled', color: 'bg-red-400', icon: Clock },
}

interface WaiterOrderCardProps {
  order: WaiterOrderSummary
  acceptingOrderId: string | null
  servingOrderId: string | null
  isAccepting: boolean
  isServing: boolean
  expandedOrderId: string | null
  onAccept: (orderId: string) => void
  onServe: (orderId: string) => void
  onToggleExpand: (orderId: string) => void
}

export function WaiterOrderCard({
  order,
  acceptingOrderId,
  servingOrderId,
  isAccepting,
  isServing,
  expandedOrderId,
  onAccept,
  onServe,
  onToggleExpand,
}: WaiterOrderCardProps) {
  const isExpanded = expandedOrderId === order.id
  const isAcceptBusy = acceptingOrderId === order.id && isAccepting
  const isServeBusy = servingOrderId === order.id && isServing
  const config = STATUS_CONFIG[order.status] ?? {
    label: order.status,
    color: 'bg-neutral-500',
    icon: Clock,
  }

  const elapsedText =
    order.elapsedMinutes != null
      ? order.elapsedMinutes < 1
        ? 'Just now'
        : `${Math.floor(order.elapsedMinutes)}m ago`
      : ''

  return (
    <Card
      className={`group border-border/60 bg-surface transition-shadow hover:shadow-md ${order.status === 'READY' ? 'ring-1 ring-emerald-200' : ''}`}
    >
      <div className='flex items-stretch'>
        <div
          className={`w-1.5 flex-shrink-0 rounded-l-lg ${config.color} ${order.status === 'READY' ? 'animate-pulse' : ''}`}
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
                  T{order.tableId.slice(0, 2)}
                </span>
                {elapsedText ? (
                  <span className='rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-500'>
                    {elapsedText}
                  </span>
                ) : null}
              </div>
              <div className='mt-0.5 flex items-center gap-2'>
                <span className='truncate text-xs text-neutral-400'>#{order.id.slice(0, 8)}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${config.color.replace('bg-', 'bg-').replace('500', '100')} ${config.color.replace('bg-', 'text-').replace('500', '700')}`}
                >
                  <config.icon className='h-3 w-3' />
                  {config.label}
                </span>
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 flex-shrink-0 text-neutral-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            />
          </button>
          {isExpanded ? (
            <div className='space-y-2 border-t border-neutral-100 px-4 py-3 text-sm'>
              <div className='grid grid-cols-2 gap-2'>
                <div>
                  <span className='text-xs text-neutral-400'>Status</span>
                  <p className='font-medium text-neutral-dark'>
                    {STATUS_CONFIG[order.status]?.label ?? order.status}
                  </p>
                </div>
                <div>
                  <span className='text-xs text-neutral-400'>Table</span>
                  <p className='font-medium text-neutral-dark'>{order.tableId.slice(0, 8)}</p>
                </div>
                <div>
                  <span className='text-xs text-neutral-400'>Service</span>
                  <p className='font-medium text-neutral-dark'>{order.serviceMode}</p>
                </div>
                <div>
                  <span className='text-xs text-neutral-400'>Session</span>
                  <p className='font-medium text-neutral-dark'>
                    {order.tableSessionId ? order.tableSessionId.slice(0, 8) : '—'}
                  </p>
                </div>
              </div>
              <Link
                className='block text-center text-xs font-medium text-primary hover:underline'
                to={`/waiter/orders/${order.id}`}
              >
                View full details →
              </Link>
            </div>
          ) : null}
        </div>
        <div className='flex flex-shrink-0 items-center pr-3'>
          {order.status === 'PENDING' ? (
            <button
              className='rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white transition-all hover:bg-primary/90 disabled:opacity-50'
              disabled={isAcceptBusy}
              onClick={(e) => {
                e.stopPropagation()
                onAccept(order.id)
              }}
              type='button'
            >
              {isAcceptBusy ? <Loader2 className='h-4 w-4 animate-spin' /> : 'Accept'}
            </button>
          ) : order.status === 'READY' ? (
            <button
              className='rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-white shadow-lg shadow-emerald-200 transition-all hover:bg-emerald-600 disabled:opacity-50'
              disabled={isServeBusy}
              onClick={(e) => {
                e.stopPropagation()
                onServe(order.id)
              }}
              type='button'
            >
              {isServeBusy ? <Loader2 className='h-4 w-4 animate-spin' /> : 'Serve!'}
            </button>
          ) : order.status === 'SERVED' || order.status === 'CANCELLED' ? (
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${order.status === 'SERVED' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-500'}`}
            >
              {order.status === 'SERVED' ? 'Served' : 'Cancelled'}
            </span>
          ) : (
            <span className='rounded-full border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-400'>
              <Utensils className='h-3.5 w-3.5' />
            </span>
          )}
        </div>
      </div>
    </Card>
  )
}
