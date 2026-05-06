import { CreditCard, ShieldCheck } from 'lucide-react'
import { Outlet } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ActiveRoleSummaryMenu } from '@/components/auth/active-role-summary-menu'
import { Badge } from '@/components/ui/badge'
import { useLogout } from '@/hooks/use-logout'
import { useRoleSwitch } from '@/hooks/use-role-switch'

function formatCashierShiftLabel() {
	return new Intl.DateTimeFormat('en', {
		month: 'long',
		day: 'numeric',
		weekday: 'long',
	}).format(new Date())
}

export function CashierLayout() {
	const { activeRole, primaryRoleLabel, roles, userName } = useAuthSession()
	const { isLoggingOut, logout } = useLogout()
	const { isSwitchingRole, switchRole } = useRoleSwitch()

	const cashierName = userName ?? 'Cashier'
	const restaurantName =
		activeRole?.selectedRole.contextName ??
		roles.find((role) => role.role === 'CASHIER')?.contextName ??
		primaryRoleLabel
	const shiftLabel = formatCashierShiftLabel()

	return (
		<div className='min-h-screen bg-[linear-gradient(180deg,rgba(120,134,74,0.08)_0%,rgba(248,247,242,0)_32%),radial-gradient(circle_at_top,rgba(214,177,90,0.16),transparent_36%)]'>
			<header className='sticky top-0 z-20 border-b border-neutral-200 bg-background/90 backdrop-blur-xl'>
				<div className='mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8'>
					<div className='min-w-0'>
						<div className='flex flex-wrap items-center gap-2'>
							<Badge variant='secondary'>Cashier workspace</Badge>
							<Badge variant='outline'>{shiftLabel}</Badge>
						</div>
						<div className='mt-3 flex min-w-0 items-center gap-3'>
							<div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary shadow-sm'>
								<CreditCard className='h-6 w-6' />
							</div>
							<div className='min-w-0'>
								<p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500'>
									Counter station
								</p>
								<h1 className='truncate text-xl font-semibold tracking-tight text-neutral-dark sm:text-2xl'>
									{restaurantName}
								</h1>
							</div>
						</div>
					</div>

					<ActiveRoleSummaryMenu
						contextName={restaurantName}
						isLoggingOut={isLoggingOut}
						isSwitchingRole={isSwitchingRole}
						onLogout={logout}
						onSwitchRole={switchRole}
						roleLabel={activeRole?.selectedRole.role ?? 'CASHIER'}
						userName={cashierName}
					/>
				</div>
			</header>

			<main className='px-4 py-6 sm:px-6 lg:px-8'>
				<div className='mx-auto max-w-7xl space-y-6'>
					<section className='rounded-[28px] border border-neutral-200/90 bg-surface/95 p-5 shadow-sm'>
						<div className='flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between'>
							<div className='space-y-3'>
								<div className='flex flex-wrap items-center gap-2'>
									<Badge variant='secondary'>Sprint 26 cashier workspace</Badge>
									<Badge variant='outline'>Authoritative /cashier route</Badge>
								</div>
								<div className='space-y-2'>
									<h2 className='text-2xl font-semibold tracking-tight text-neutral-dark'>
										Cashier workspace is ready
									</h2>
									<p className='max-w-3xl text-sm leading-6 text-neutral-500'>
										This route remains the authoritative cashier landing surface while the
										 dashboard, ticket flow, settlement UX, and realtime slices continue to
										 build on the same guarded workspace.
									</p>
								</div>
							</div>

							<div className='flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800'>
								<ShieldCheck className='h-4 w-4 shrink-0' />
								<span>
									Role selection already resolves CASHIER to this workspace.
								</span>
							</div>
						</div>
					</section>

					<Outlet />
				</div>
			</main>
		</div>
	)
}