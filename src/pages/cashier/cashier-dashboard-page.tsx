import { BanknoteArrowUp, CheckCircle2, Clock3, CreditCard, RefreshCcw } from 'lucide-react'
import { useState } from 'react'

import type { CashierQueueOrder } from '../../../contracts/rest/cashier.contract'
import { CashierTicketModal } from '@/components/cashier/cashier-ticket-modal'
import { CashierAwaitingTab } from '@/pages/cashier/cashier-awaiting-tab'
import { CashierPaidTab } from '@/pages/cashier/cashier-paid-tab'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useCashierDashboardOrdersQuery,
  useCashierDashboardSummaryQuery,
} from '@/services/api/cashier-api'

type CashierDashboardTab = 'awaiting' | 'paid'

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

const resolveErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error !== 'object' || error === null) {
    return fallback
  }

  if ('message' in error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message
  }

  if ('status' in error) {
    return `${fallback} (${String(error.status)})`
  }

  return fallback
}

export function CashierDashboardPage() {
  const [activeTab, setActiveTab] = useState<CashierDashboardTab>('awaiting')
  const [selectedTicketOrder, setSelectedTicketOrder] = useState<CashierQueueOrder | null>(null)
  const {
    data: summary,
    isError: isSummaryError,
    isFetching: isFetchingSummary,
    isLoading: isLoadingSummary,
    error: summaryError,
    refetch: refetchSummary,
  } = useCashierDashboardSummaryQuery()
  const {
    data: ordersResponse,
    isError: isOrdersError,
    isFetching: isFetchingOrders,
    isLoading: isLoadingOrders,
    error: ordersError,
    refetch: refetchOrders,
  } = useCashierDashboardOrdersQuery()

  const awaitingOrders = ordersResponse?.orders ?? []
  const awaitingPaymentCount = summary?.awaitingPayment ?? ordersResponse?.count ?? 0
  const paidTodayCount = summary?.collectedToday ?? 0
  const totalRevenue = summary?.totalRevenue ?? 0
  const averageOrderValue = summary?.averageOrderValue ?? 0
  const summaryErrorMessage = isSummaryError
    ? resolveErrorMessage(summaryError, 'Live cashier summary is unavailable right now.')
    : null
  const ordersErrorMessage = isOrdersError
    ? resolveErrorMessage(ordersError, 'The cashier queue could not be loaded.')
    : null
  const isRefreshing = isFetchingSummary || isFetchingOrders

  const handleRetry = () => {
    void refetchSummary()
    void refetchOrders()
  }

  const handleTicketOpen = (order: CashierQueueOrder) => {
    setSelectedTicketOrder(order)
  }

  const handleTicketOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedTicketOrder(null)
    }
  }

  const liveMetrics = [
    {
      label: 'Awaiting payment',
      value: awaitingPaymentCount.toString(),
      helper: 'Orders ready to settle right now',
      icon: Clock3,
    },
    {
      label: 'Paid today',
      value: paidTodayCount.toString(),
      helper: 'Completed settlements recorded this shift',
      icon: CheckCircle2,
    },
    {
      label: "Today's revenue",
      value: formatCurrency(totalRevenue),
      helper: 'Gross collected across paid tickets today',
      icon: BanknoteArrowUp,
    },
  ] as const

  return (
    <div className='space-y-6'>
      <section className='grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]'>
        <Card className='overflow-hidden rounded-[28px] border-neutral-200/90 bg-[linear-gradient(135deg,rgba(120,134,74,0.12),rgba(214,177,90,0.12))] shadow-sm'>
          <CardContent className='grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_13rem] lg:items-end'>
            <div className='space-y-4'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge variant='outline'>Live queue and daily totals</Badge>
                {isRefreshing ? <Badge variant='outline'>Refreshing</Badge> : null}
              </div>
              <div className='space-y-2'>
                <h3 className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                  Collect payments and keep service moving
                </h3>
                <p className='max-w-2xl text-sm leading-6 text-neutral-600'>
                  Watch the live settlement queue, confirm payments from the ticket view, and reopen
                  paid receipts whenever guests need a copy or the counter needs a quick
                  reconciliation check.
                </p>
              </div>
            </div>

            <div className='rounded-3xl border border-white/70 bg-white/80 p-5 shadow-sm backdrop-blur'>
              <div className='flex items-center gap-3'>
                <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#D6B15A,#8A6A20)] text-white shadow-sm'>
                  <CreditCard className='h-5 w-5' />
                </div>
                <div>
                  <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
                    Counter focus
                  </p>
                  <p className='text-sm font-semibold text-neutral-dark'>
                    Live tickets, paid receipts, one cashier flow
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {isSummaryError ? (
          <Alert className='rounded-[28px] border-amber-200 bg-amber-50/80 shadow-sm'>
            <AlertTitle>Summary refresh needs attention</AlertTitle>
            <AlertDescription className='space-y-4 text-amber-900'>
              <p>{summaryErrorMessage}</p>
              <Button
                className='min-h-12 gap-2'
                onClick={handleRetry}
                type='button'
                variant='outline'
              >
                <RefreshCcw className='h-4 w-4' />
                Retry live reads
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <Alert className='rounded-[28px] border-amber-200 bg-amber-50/80 shadow-sm'>
            <AlertTitle>Cashier operations are in sync</AlertTitle>
            <AlertDescription className='text-amber-900'>
              Summary cards, payable tickets, and paid-order receipts refresh from the authoritative
              cashier endpoints throughout the shift.
            </AlertDescription>
          </Alert>
        )}
      </section>

      <section className='grid gap-4 md:grid-cols-3'>
        {isLoadingSummary
          ? ['cashier-kpi-skeleton-1', 'cashier-kpi-skeleton-2', 'cashier-kpi-skeleton-3'].map(
              (skeletonId) => (
                <Card
                  className='rounded-3xl border-neutral-200/90 bg-surface/95 shadow-sm'
                  key={skeletonId}
                >
                  <CardContent className='space-y-3 p-5'>
                    <Skeleton className='h-4 w-28' />
                    <Skeleton className='h-9 w-24' />
                    <Skeleton className='h-4 w-36' />
                  </CardContent>
                </Card>
              ),
            )
          : liveMetrics.map((metric) => (
              <Card
                className='rounded-3xl border-neutral-200/90 bg-surface/95 shadow-sm'
                key={metric.label}
              >
                <CardContent className='flex items-start justify-between gap-4 p-5'>
                  <div className='space-y-2'>
                    <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
                      {metric.label}
                    </p>
                    <p className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                      {metric.value}
                    </p>
                    <p className='text-sm text-neutral-500'>{metric.helper}</p>
                  </div>
                  <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                    <metric.icon className='h-5 w-5' />
                  </div>
                </CardContent>
              </Card>
            ))}
      </section>

      <section className='rounded-[28px] border border-neutral-200/90 bg-surface/95 p-4 shadow-sm sm:p-5'>
        <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
          <div>
            <h3 className='text-xl font-semibold tracking-tight text-neutral-dark'>
              Payment queue
            </h3>
            <p className='text-sm text-neutral-500'>
              Keep awaiting-payment tickets in front and jump to paid receipts when a guest needs a
              confirmation copy.
            </p>
          </div>

          <div className='flex w-full flex-wrap gap-2 lg:w-auto'>
            <Button
              className='min-h-12 rounded-full px-4'
              onClick={() => setActiveTab('awaiting')}
              type='button'
              variant={activeTab === 'awaiting' ? 'default' : 'outline'}
            >
              Awaiting Payment ({awaitingPaymentCount})
            </Button>
            <Button
              className='min-h-12 rounded-full px-4'
              onClick={() => setActiveTab('paid')}
              type='button'
              variant={activeTab === 'paid' ? 'default' : 'outline'}
            >
              Paid Today ({paidTodayCount})
            </Button>
          </div>
        </div>

        <div className='mt-6'>
          {activeTab === 'awaiting' ? (
            <CashierAwaitingTab
              errorMessage={ordersErrorMessage}
              isError={isOrdersError}
              isLoading={isLoadingOrders}
              onOpenTicket={handleTicketOpen}
              onRetry={handleRetry}
              orders={awaitingOrders}
            />
          ) : (
            <CashierPaidTab
              averageOrderValue={averageOrderValue}
              onOpenTicket={handleTicketOpen}
              paidTodayCount={paidTodayCount}
              totalRevenue={totalRevenue}
            />
          )}
        </div>
      </section>

      <CashierTicketModal
        onOpenChange={handleTicketOpenChange}
        open={selectedTicketOrder !== null}
        order={selectedTicketOrder}
      />
    </div>
  )
}
