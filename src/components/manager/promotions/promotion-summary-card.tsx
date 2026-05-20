import {
  BarChart3,
  CalendarRange,
  Package,
  ShoppingCart,
  Sparkles,
  TicketPercent,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/currency'

type PromotionSummaryCardProps = {
  analytics: {
    coverageLabel: string
    currentUses: number
    totalDiscountGivenLabel: string
    usesThisMonth: number
    usesThisWeek: number
  } | null
  applicationKind: 'automatic' | 'code'
  maxUses: string
  maxUsesPerCustomer: string
  minOrderAmount: string
  promoCode: string
  scope: 'ITEM' | 'ORDER'
  targetItems: string[]
}

function getApplicationCopy(applicationKind: 'automatic' | 'code') {
  if (applicationKind === 'automatic') {
    return 'Cauppo applies this as soon as the cart meets the rule. Use it for always-on incentives and basket nudges.'
  }

  return 'Guests must enter the code before the discount is evaluated. Use it for campaigns, partners, and invite-only offers.'
}

function getScopeCopy(scope: 'ITEM' | 'ORDER', targetItems: string[]) {
  if (scope === 'ITEM') {
    return `Only the targeted menu items are discounted. The rest of the order stays at regular price. ${targetItems.length > 0 ? 'The selected menu items are listed below for a quick review before saving.' : 'Selected menu items appear here when the promotion has item targets.'}`
  }

  return 'The rule applies to the qualifying order total instead of individual dishes. Use it when minimum spend or basket value is the main condition.'
}

export function PromotionSummaryCard({
  analytics,
  applicationKind,
  maxUses,
  maxUsesPerCustomer,
  minOrderAmount,
  promoCode,
  scope,
  targetItems,
}: PromotionSummaryCardProps) {
  const formattedMinimumOrderAmount = minOrderAmount
    ? formatCurrency(Number(minOrderAmount), {
        maximumFractionDigits: 2,
        minimumFractionDigits: Number.isInteger(Number(minOrderAmount)) ? 0 : 2,
      })
    : null
  const analyticsItems = analytics
    ? [
        {
          label: 'current_uses',
          value: analytics.currentUses.toString(),
          supportingText: analytics.coverageLabel,
        },
        {
          label: 'Total discount given',
          value: analytics.totalDiscountGivenLabel,
          supportingText:
            'Live promotion-detail metric from GET /v1/manager/promotions/{promotionId}.',
        },
        {
          label: 'Uses this week',
          value: analytics.usesThisWeek.toString(),
          supportingText:
            'Short-horizon redemption velocity from the promotion-detail stats contract.',
        },
        {
          label: 'Uses this month',
          value: analytics.usesThisMonth.toString(),
          supportingText: 'Monthly redemption total from the existing detail stats contract.',
        },
      ]
    : [
        {
          label: 'current_uses',
          value: '0',
          supportingText: 'Historical usage appears after the promotion is active.',
        },
        {
          label: 'Total discount given',
          value: '--',
          supportingText: 'No live analytics before the promotion launches.',
        },
        {
          label: 'Uses this week',
          value: '--',
          supportingText: 'Weekly stats appear after the promotion starts generating redemptions.',
        },
        {
          label: 'Uses this month',
          value: '--',
          supportingText: 'Monthly stats appear after the promotion starts generating redemptions.',
        },
      ]

  const usageConstraints = [
    formattedMinimumOrderAmount ? `Min order ${formattedMinimumOrderAmount}` : null,
    maxUses ? `Global cap ${maxUses}` : null,
    maxUsesPerCustomer ? `Per guest ${maxUsesPerCustomer}` : null,
  ].filter((value): value is string => value !== null)

  return (
    <Card className='overflow-hidden border-primary/15 bg-[linear-gradient(160deg,rgba(138,155,92,0.12),rgba(201,162,39,0.10),rgba(255,255,255,0.98))] shadow-sm'>
      <CardHeader className='space-y-4 border-b border-white/70 bg-white/70 pb-5'>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
            {applicationKind === 'automatic' ? 'AUTOMATIC' : 'CODE_REQUIRED'}
          </Badge>
          <Badge className='border-neutral-200 bg-surface text-neutral-dark' variant='outline'>
            {scope}
          </Badge>
          {applicationKind === 'code' && promoCode ? (
            <Badge
              className='border-neutral-200 bg-white font-mono text-neutral-dark'
              variant='outline'
            >
              {promoCode}
            </Badge>
          ) : null}
        </div>

        <div className='space-y-1'>
          <CardTitle className='text-lg'>Campaign behavior summary</CardTitle>
          <CardDescription className='text-sm leading-relaxed text-neutral-600'>
            The modal keeps promotion logic and detail metrics visible while the workspace stays
            aligned to the live promotions and menu adapters.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className='space-y-5 p-6'>
        <div className='grid gap-3 sm:grid-cols-2'>
          <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm'>
            <div className='flex items-center gap-2 text-sm font-semibold text-neutral-dark'>
              <Sparkles className='h-4 w-4 text-primary' />
              AUTOMATIC vs CODE_REQUIRED
            </div>
            <p className='mt-2 text-sm leading-relaxed text-neutral-600'>
              {getApplicationCopy(applicationKind)}
            </p>
          </div>

          <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm'>
            <div className='flex items-center gap-2 text-sm font-semibold text-neutral-dark'>
              <ShoppingCart className='h-4 w-4 text-primary' />
              ITEM vs ORDER
            </div>
            <p className='mt-2 text-sm leading-relaxed text-neutral-600'>
              {getScopeCopy(scope, targetItems)}
            </p>
          </div>
        </div>

        <div className='space-y-3'>
          <div className='flex items-center gap-2 text-sm font-semibold text-neutral-dark'>
            <BarChart3 className='h-4 w-4 text-primary' />
            Promotion-detail analytics summary
          </div>

          <div className='grid gap-3 sm:grid-cols-2'>
            {analyticsItems.map((item) => (
              <div
                className='rounded-2xl border border-white/70 bg-white/85 p-4 shadow-sm'
                key={item.label}
              >
                <p className='text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                  {item.label}
                </p>
                <p className='mt-2 text-xl font-semibold text-neutral-dark'>{item.value}</p>
                <p className='mt-1 text-sm leading-relaxed text-neutral-600'>
                  {item.supportingText}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className='grid gap-3 sm:grid-cols-2'>
          <div className='rounded-2xl border border-neutral-200 bg-background/80 p-4'>
            <div className='flex items-center gap-2 text-sm font-semibold text-neutral-dark'>
              <CalendarRange className='h-4 w-4 text-primary' />
              Timing and gating
            </div>
            <p className='mt-2 text-sm leading-relaxed text-neutral-600'>
              Date windows control when a promotion can run. Usage constraints remain visible so
              managers can cap campaign exposure before activation.
            </p>
          </div>

          <div className='rounded-2xl border border-neutral-200 bg-background/80 p-4'>
            <div className='flex items-center gap-2 text-sm font-semibold text-neutral-dark'>
              <Package className='h-4 w-4 text-primary' />
              Constraints snapshot
            </div>
            <div className='mt-3 flex flex-wrap gap-2'>
              {usageConstraints.length > 0 ? (
                usageConstraints.map((constraint) => (
                  <Badge
                    className='border-neutral-200 bg-surface text-neutral-dark'
                    key={constraint}
                    variant='outline'
                  >
                    {constraint}
                  </Badge>
                ))
              ) : (
                <Badge
                  className='border-dashed border-neutral-300 bg-transparent text-neutral-500'
                  variant='outline'
                >
                  No optional usage caps set yet
                </Badge>
              )}

              {scope === 'ITEM' ? (
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  {targetItems.length > 0
                    ? `${targetItems.length} selected menu item${targetItems.length === 1 ? '' : 's'}`
                    : 'No item targets selected yet'}
                </Badge>
              ) : null}
            </div>
            {scope === 'ITEM' ? (
              <div className='mt-3 flex flex-wrap gap-2'>
                {targetItems.length > 0 ? (
                  targetItems.map((targetItem) => (
                    <Badge
                      className='border-neutral-200 bg-white text-neutral-dark'
                      key={targetItem}
                      variant='outline'
                    >
                      {targetItem}
                    </Badge>
                  ))
                ) : (
                  <p className='text-sm leading-relaxed text-neutral-500'>
                    Selected menu item labels appear here when target data is available.
                  </p>
                )}
              </div>
            ) : null}
            <div className='mt-3 flex items-start gap-2 rounded-2xl border border-neutral-200/80 bg-white/70 px-3 py-2 text-sm text-neutral-600'>
              <TicketPercent className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
              <p>
                This summary reads the current detail contract and stays aligned to the same
                item-target labels used by the live menu workspace.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
