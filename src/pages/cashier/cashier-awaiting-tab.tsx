import { Receipt, RefreshCcw, Users } from 'lucide-react'

import type { CashierQueueOrder } from '../../../contracts/rest/cashier.contract'
import {
	CashierOrderCard,
	CashierOrderCardSkeleton,
} from '@/components/cashier/cashier-order-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type CashierAwaitingTabProps = {
	orders: ReadonlyArray<CashierQueueOrder>
	isLoading: boolean
	isError: boolean
	errorMessage: string | null
	onViewTicket: (order: CashierQueueOrder) => void
	onRetry: () => void
}

type CashierQueueRenderEntry =
	| {
		kind: 'single'
		key: string
		order: CashierQueueOrder
	  }
	| {
		kind: 'group'
		key: string
		sessionId: string
		orders: ReadonlyArray<CashierQueueOrder>
	  }

const resolveTableLabel = (order: CashierQueueOrder) =>
	order.tableNumber && order.tableNumber.trim().length > 0
		? order.tableNumber.trim()
		: `Table ${order.tableId.slice(0, 6)}`

const buildCashierQueueRenderEntries = (
	orders: ReadonlyArray<CashierQueueOrder>,
): ReadonlyArray<CashierQueueRenderEntry> => {
	const ordersBySession = new Map<string, CashierQueueOrder[]>()

	for (const order of orders) {
		const sessionId = order.tableSessionId?.trim()
		if (!sessionId) {
			continue
		}

		const bucket = ordersBySession.get(sessionId)
		if (bucket) {
			bucket.push(order)
		} else {
			ordersBySession.set(sessionId, [order])
		}
	}

	const consumedSessionIds = new Set<string>()
	const renderEntries: CashierQueueRenderEntry[] = []

	for (const order of orders) {
		const sessionId = order.tableSessionId?.trim()
		const groupedOrders = sessionId ? ordersBySession.get(sessionId) ?? [] : []

		if (sessionId && groupedOrders.length > 1) {
			if (consumedSessionIds.has(sessionId)) {
				continue
			}

			consumedSessionIds.add(sessionId)
			renderEntries.push({
				kind: 'group',
				key: `session-${sessionId}`,
				sessionId,
				orders: groupedOrders,
			})
			continue
		}

		renderEntries.push({
			kind: 'single',
			key: order.id,
			order,
		})
	}

	return renderEntries
}

export function CashierAwaitingTab({
	orders,
	isLoading,
	isError,
	errorMessage,
	onViewTicket,
	onRetry,
}: CashierAwaitingTabProps) {
	if (isLoading) {
		return (
			<div className='grid gap-4 xl:grid-cols-2'>
				{[
					'cashier-order-skeleton-1',
					'cashier-order-skeleton-2',
					'cashier-order-skeleton-3',
					'cashier-order-skeleton-4',
				].map((skeletonId) => (
					<CashierOrderCardSkeleton key={skeletonId} />
				))}
			</div>
		)
	}

	if (isError) {
		return (
			<Alert className='rounded-[28px] border-destructive/30 bg-destructive/5'>
				<AlertTitle>Unable to load the cashier queue</AlertTitle>
				<AlertDescription className='space-y-4'>
					<p>{errorMessage ?? 'The payable-order queue could not be loaded.'}</p>
					<Button className='min-h-12 gap-2' onClick={onRetry} type='button' variant='outline'>
						<RefreshCcw className='h-4 w-4' />
						Retry queue
					</Button>
				</AlertDescription>
			</Alert>
		)
	}

	if (orders.length === 0) {
		return (
			<Card className='rounded-[28px] border-border/70 bg-background/90 shadow-none'>
				<CardContent className='flex flex-col items-center justify-center gap-4 px-6 py-16 text-center'>
					<div className='flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
						<Receipt className='h-6 w-6' />
					</div>
					<div className='space-y-2'>
						<h4 className='text-xl font-semibold tracking-tight text-neutral-dark'>
							No orders awaiting payment
						</h4>
						<p className='max-w-md text-sm leading-6 text-neutral-500'>
							All caught up for now. New payable orders will appear here as they move
							 into the cashier queue.
						</p>
					</div>
				</CardContent>
			</Card>
		)
	}

	const renderEntries = buildCashierQueueRenderEntries(orders)

	return (
		<div className='space-y-4'>
			{renderEntries.map((entry) => {
				if (entry.kind === 'single') {
					return (
						<CashierOrderCard
							key={entry.key}
							order={entry.order}
							onViewTicket={onViewTicket}
							showInlineSessionChip={Boolean(entry.order.tableSessionId)}
						/>
					)
				}

				const [firstOrder, ...remainingOrders] = entry.orders

				return (
					<section className='space-y-4' key={entry.key}>
						<div className='flex flex-wrap items-center gap-2 rounded-3xl border border-border/70 bg-surface/90 px-4 py-3'>
							<Badge variant='outline'>{resolveTableLabel(firstOrder)}</Badge>
							<Badge className='gap-1' variant='secondary'>
								<Users className='h-3 w-3' />
								Session
							</Badge>
							<p className='text-sm text-neutral-500'>
								{entry.orders.length} payable orders
							</p>
						</div>

						<div className='grid gap-4 xl:grid-cols-2'>
							<CashierOrderCard
								key={firstOrder.id}
								order={firstOrder}
								onViewTicket={onViewTicket}
								sessionContextLabel={`Session order 1 of ${entry.orders.length}`}
							/>
							{remainingOrders.map((order, index) => (
								<CashierOrderCard
									key={order.id}
									order={order}
									onViewTicket={onViewTicket}
									sessionContextLabel={`Session order ${index + 2} of ${entry.orders.length}`}
								/>
							))}
						</div>
					</section>
				)
			})}
		</div>
	)
}