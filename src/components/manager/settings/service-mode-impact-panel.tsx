import { BellRing, ChefHat, CreditCard, History, Users, type LucideIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

import type { ServiceModeOption } from './service-mode-card'

export type ServiceModeAuditContext = {
  actorName: string
  actorRoleLabel: string
  changedAtLabel: string
  previousMode?: ServiceModeOption | null
  rationale: string
  summary: string
  traceId?: string | null
}

type ServiceModeImpactPanelProps = {
  auditContext: ServiceModeAuditContext | null
  currentMode: ServiceModeOption
  draftMode: ServiceModeOption
  isInactive?: boolean
}

type ImpactCardDefinition = {
  description: string
  icon: LucideIcon
  title: string
}

const modeLabels: Record<ServiceModeOption, string> = {
  SELF_SERVICE: 'Self-service',
  WAITER: 'Waiter service',
}

const impactByMode: Record<ServiceModeOption, ImpactCardDefinition[]> = {
  WAITER: [
    {
      description:
        'New orders stay in the waiter queue first, and ready notifications continue routing back to front-of-house staff for table delivery.',
      icon: BellRing,
      title: 'Waiter operations',
    },
    {
      description:
        'Kitchen workload begins only after waiter acceptance, preserving the staffed handoff before cooks see the next ticket in sequence.',
      icon: ChefHat,
      title: 'Kitchen pacing',
    },
    {
      description:
        'Customers keep the table-service expectation: once food is ready, they wait for service instead of collecting at the counter themselves.',
      icon: Users,
      title: 'Customer experience',
    },
    {
      description:
        'Cashier follow-up happens after the order reaches SERVED, so READY alone does not become a payment-ready cue for newly placed orders.',
      icon: CreditCard,
      title: 'Cashier handoff',
    },
  ],
  SELF_SERVICE: [
    {
      description:
        'New orders skip the waiter acceptance step. Waiter-facing admission and ready alerts stand down for orders created after the save.',
      icon: BellRing,
      title: 'Waiter operations',
    },
    {
      description:
        'Kitchen receives fresh orders immediately after placement, because self-service mode auto-accepts new tickets into preparation flow.',
      icon: ChefHat,
      title: 'Kitchen pacing',
    },
    {
      description:
        'Customers see pickup-oriented messaging. READY becomes the signal to collect at the counter rather than wait for table delivery.',
      icon: Users,
      title: 'Customer experience',
    },
    {
      description:
        'Cashier workflows move earlier: READY orders can become the payment-ready queue because self-service skips SERVED for new orders.',
      icon: CreditCard,
      title: 'Cashier handoff',
    },
  ],
}

export function ServiceModeImpactPanel({
  auditContext,
  currentMode,
  draftMode,
  isInactive = false,
}: ServiceModeImpactPanelProps) {
  const hasUnsavedModeChange = currentMode !== draftMode

  return (
    <Card className='border-neutral-200 bg-surface shadow-sm'>
      <CardHeader className='space-y-3'>
        <div className='space-y-1'>
          <CardTitle>Operational impact and audit context</CardTitle>
          <CardDescription>
            Service mode changes affect how new orders move through waiter, kitchen, customer, and
            cashier workflows. Orders already in progress keep their current path.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className='space-y-6'>
        <div className='rounded-3xl border border-primary/15 bg-[linear-gradient(135deg,rgba(138,155,92,0.14),rgba(201,162,39,0.08),rgba(255,255,255,0.98))] p-5'>
          <div className='flex flex-wrap items-start justify-between gap-3'>
            <div className='space-y-2'>
              <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Draft summary
              </p>
              <h3 className='text-lg font-semibold text-neutral-dark'>
                {modeLabels[draftMode]} governs new orders after save
              </h3>
              <p className='max-w-2xl text-sm leading-relaxed text-neutral-600'>
                {hasUnsavedModeChange
                  ? `Saving switches future orders from ${modeLabels[currentMode].toLowerCase()} to ${modeLabels[draftMode].toLowerCase()} without rewriting in-flight waiter, kitchen, or cashier work.`
                  : `The current draft already matches the applied ${modeLabels[currentMode].toLowerCase()} path, so another save would create a repeated-mode conflict instead of a new audit record.`}
              </p>
            </div>

            <div className='flex flex-wrap gap-2'>
              <Badge className='border-neutral-200 bg-surface text-neutral-dark' variant='outline'>
                Applied: {modeLabels[currentMode]}
              </Badge>
              <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                Draft: {modeLabels[draftMode]}
              </Badge>
              {isInactive ? (
                <Badge
                  className='border-neutral-300 bg-neutral-100 text-neutral-700'
                  variant='outline'
                >
                  Restaurant inactive
                </Badge>
              ) : null}
            </div>
          </div>
        </div>

        <div className='grid gap-4 md:grid-cols-2'>
          {impactByMode[draftMode].map((impact) => {
            const Icon = impact.icon

            return (
              <div
                className='rounded-2xl border border-neutral-200 bg-background p-4'
                key={impact.title}
              >
                <div className='flex items-start gap-3'>
                  <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                    <Icon className='h-5 w-5' />
                  </div>
                  <div className='space-y-1'>
                    <p className='text-sm font-semibold text-neutral-dark'>{impact.title}</p>
                    <p className='text-sm leading-relaxed text-neutral-600'>{impact.description}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <Separator />

        <div className='space-y-4'>
          <div className='flex items-start gap-3'>
            <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700'>
              <History className='h-5 w-5' />
            </div>
            <div className='space-y-1'>
              <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Most recent mode change
              </p>
              <h3 className='text-base font-semibold text-neutral-dark'>
                Audit context stays visible
              </h3>
            </div>
          </div>

          {auditContext ? (
            <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  {auditContext.previousMode
                    ? `${modeLabels[auditContext.previousMode]} to ${modeLabels[currentMode]}`
                    : `Current mode: ${modeLabels[currentMode]}`}
                </Badge>
                <Badge
                  className='border-neutral-200 bg-surface text-neutral-dark'
                  variant='outline'
                >
                  {auditContext.actorRoleLabel}
                </Badge>
              </div>

              <p className='mt-3 text-sm leading-relaxed text-neutral-700'>
                {auditContext.actorName} recorded the latest service-mode change on{' '}
                {auditContext.changedAtLabel}.
              </p>

              <div className='mt-4 grid gap-4 md:grid-cols-2'>
                <div>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Reason captured
                  </p>
                  <p className='mt-1 text-sm leading-relaxed text-neutral-700'>
                    {auditContext.rationale}
                  </p>
                </div>

                <div>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Audit reference
                  </p>
                  <p className='mt-1 font-mono text-sm text-neutral-700'>
                    {auditContext.traceId ?? 'Not provided'}
                  </p>
                </div>
              </div>

              <p className='mt-4 text-sm leading-relaxed text-neutral-600'>
                {auditContext.summary}
              </p>
            </div>
          ) : (
            <div className='rounded-2xl border border-dashed border-neutral-300 bg-background p-4 text-sm leading-relaxed text-neutral-600'>
              The current read contract does not expose a completed audit snapshot yet. The active
              mode still loads normally, and the next successful change will refresh this panel with
              whatever audit metadata the backend returns.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
