import { ChevronRight, Clock3, ReceiptText, Users } from 'lucide-react'

import type { CashierQueueOrder } from '../../../contracts/rest/cashier.contract'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatOrderGroupLabel, formatParticipantCount } from '@/lib/order-grouping-display'

type CashierOrderCardProps = {
	order: CashierQueueOrder
	onViewTicket?: (order: CashierQueueOrder) => void
	sessionContextLabel?: string
	showInlineSessionChip?: boolean
}

const formatCurrency = (amount: number) =>
	new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: 'USD',
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(amount)

const formatElapsedMinutes = (elapsedMinutes: number | null) => {
	if (elapsedMinutes == null) {
		return 'Just now'
	}

	if (elapsedMinutes < 1) {
		return 'Under 1 min'
	}

	return `${Math.floor(elapsedMinutes)} min`
}

const resolveTableLabel = (order: CashierQueueOrder) =>
	order.tableNumber && order.tableNumber.trim().length > 0
		? order.tableNumber.trim()
		: `Table ${order.tableId.slice(0, 6)}`

const formatItemCount = (itemCount: number) => `${itemCount} item${itemCount === 1 ? '' : 's'}`

export function CashierOrderCard({
	order,
	onViewTicket,
	sessionContextLabel,
	showInlineSessionChip = false,
 }: CashierOrderCardProps) {
 	const stopTicketActionPropagation = (event: React.MouseEvent<HTMLButtonElement>) => {
		event.stopPropagation()
	}
	const groupLabel = formatOrderGroupLabel(order)
	const participantCountLabel = formatParticipantCount(order)
	const participantSections = order.participantSections ?? []
	const tableTotal = order.tableTotal ?? order.totalPrice

	return (
		<Card className='relative overflow-hidden rounded-[28px] border-border/70 bg-background/90 shadow-none'>
			<div className='absolute inset-y-0 left-0 w-1.5 bg-[linear-gradient(180deg,#78864A,#D6B15A)]' />
			<CardContent className='space-y-5 p-5 pl-6'>
				<div
					className={onViewTicket ? 'cursor-pointer' : undefined}
					onClick={onViewTicket ? () => onViewTicket(order) : undefined}
					role={onViewTicket ? 'button' : undefined}
					tabIndex={onViewTicket ? 0 : undefined}
					onKeyDown={
						onViewTicket
							? (event) => {
								if (event.key === 'Enter' || event.key === ' ') {
									event.preventDefault()
									onViewTicket(order)
								}
							}
							: undefined
					}
				>
					<div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
					<div className='space-y-3'>
						<div className='flex flex-wrap items-center gap-2'>
							<Badge variant='secondary'>{order.status}</Badge>
							<Badge variant='outline'>{order.serviceMode}</Badge>
							{groupLabel ? <Badge variant='outline'>{groupLabel}</Badge> : null}
							{participantCountLabel ? <Badge variant='outline'>{participantCountLabel}</Badge> : null}
							{showInlineSessionChip && order.tableSessionId ? (
								<Badge className='gap-1' variant='outline'>
									<Users className='h-3 w-3' />
									Session
								</Badge>
							) : null}
						</div>

						<div className='space-y-1'>
							<h4 className='text-xl font-semibold tracking-tight text-neutral-dark'>
								{resolveTableLabel(order)}
							</h4>
							<p className='text-sm text-neutral-500'>
								#{order.id} · {formatItemCount(order.itemCount)}
							</p>
							{sessionContextLabel ? (
								<p className='text-sm text-neutral-500'>{sessionContextLabel}</p>
							) : null}
						</div>
					</div>

					<div className='text-left lg:text-right'>
						<p className='text-3xl font-semibold tracking-tight text-neutral-dark'>
							{formatCurrency(tableTotal)}
						</p>
						<p className='text-xs font-medium uppercase tracking-[0.14em] text-neutral-400'>
							Table total
						</p>
						<p className='mt-2 inline-flex items-center gap-2 text-sm text-neutral-500'>
							<Clock3 className='h-4 w-4' />
							{formatElapsedMinutes(order.elapsedMinutes)}
						</p>
					</div>
					</div>
				</div>

				{participantSections.length > 0 ? (
					<div className='space-y-2 rounded-3xl border border-border/70 bg-surface/70 px-4 py-3'>
						<p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
							Participant sections
						</p>
						<div className='grid gap-2 sm:grid-cols-2'>
							{participantSections.map((section) => (
								<div className='rounded-2xl bg-white px-3 py-2' key={section.participantId}>
									<div className='flex items-center justify-between gap-3'>
										<p className='text-sm font-semibold text-neutral-dark'>{section.displayName}</p>
										<p className='text-sm font-semibold text-neutral-dark'>{formatCurrency(section.subtotal)}</p>
									</div>
									<p className='text-[11px] uppercase tracking-[0.14em] text-neutral-400'>
										{section.role.toLowerCase()}
									</p>
								</div>
							))}
						</div>
					</div>
				) : null}

				<div className='flex flex-col gap-3 sm:flex-row'>
					<Button
						className='min-h-12 gap-2 sm:flex-1'
						onClickCapture={stopTicketActionPropagation}
						onClick={() => onViewTicket?.(order)}
						type='button'
						variant='outline'
					>
						<ReceiptText className='h-4 w-4' />
						View ticket
					</Button>
					<Button
						className='min-h-12 gap-2 bg-[linear-gradient(135deg,#D6B15A,#8A6A20)] text-white hover:opacity-95 sm:flex-1'
						onClickCapture={stopTicketActionPropagation}
						onClick={() => onViewTicket?.(order)}
						type='button'
					>
						Open ticket to pay
						<ChevronRight className='h-4 w-4' />
					</Button>
				</div>
			</CardContent>
		</Card>
	)
}

export function CashierOrderCardSkeleton() {
	return (
		<Card className='relative overflow-hidden rounded-[28px] border-border/70 bg-background/90 shadow-none'>
			<div className='absolute inset-y-0 left-0 w-1.5 bg-neutral-200' />
			<CardContent className='space-y-5 p-5 pl-6'>
				<div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
					<div className='space-y-3'>
						<div className='flex gap-2'>
							<Skeleton className='h-6 w-20 rounded-full' />
							<Skeleton className='h-6 w-24 rounded-full' />
						</div>
						<div className='space-y-2'>
							<Skeleton className='h-7 w-40' />
							<Skeleton className='h-4 w-28' />
						</div>
					</div>
					<div className='space-y-2 lg:items-end'>
						<Skeleton className='h-9 w-28' />
						<Skeleton className='h-4 w-20' />
					</div>
				</div>

				<div className='flex flex-col gap-3 sm:flex-row'>
					<Skeleton className='h-12 flex-1 rounded-2xl' />
					<Skeleton className='h-12 flex-1 rounded-2xl' />
				</div>
			</CardContent>
		</Card>
	)
}
