import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  PromotionDialog,
  type PromotionDialogRecord,
} from '@/components/manager/promotions/promotion-dialog'
import { PromotionSummaryCard } from '@/components/manager/promotions/promotion-summary-card'

const basePromotion: PromotionDialogRecord = {
  id: 'promotion-spring-grill',
  name: 'Spring grill spotlight',
  kind: 'automatic',
  code: null,
  discountLabel: '15% off item',
  validityLabel: 'Apr 1 - Apr 30',
  status: 'active',
  scopeLabel: 'Item-targeted',
  targetLabel: 'Harissa chicken skewers',
  usageLabel: '12 total uses',
  lastUpdatedLabel: '2 hours ago',
  analytics: {
    coverageLabel: '2 menu item targets aligned to the live manager menu workspace.',
    currentUses: 12,
    totalDiscountGivenLabel: '48 TND',
    usesThisMonth: 10,
    usesThisWeek: 4,
  },
  dateWindow: {
    mode: 'range',
    startDate: '2026-04-01',
    endDate: '2026-04-30',
  },
  description: 'Spotlight the grill section during the spring menu refresh.',
  discountType: 'PERCENTAGE',
  discountValue: 15,
  scope: 'ITEM',
  targetItems: [
    {
      id: 'item-harissa-chicken',
      name: 'Harissa chicken skewers',
      categoryName: 'Grill',
      isAvailable: true,
    },
    {
      id: 'item-retired',
      name: 'Unknown menu item',
      categoryName: null,
      isAvailable: false,
    },
  ],
  usageConstraints: {
    maxUses: 250,
    maxUsesPerCustomer: 2,
    minOrderAmount: undefined,
  },
}

afterEach(() => {
  cleanup()
})

describe('manager promotion item-target data rendering', () => {
  it('renders selected item display names and friendly fallback copy instead of raw item ids in the dialog', () => {
    render(
      <PromotionDialog
        existingPromoCodes={[]}
        itemOptions={[
          {
            id: 'item-harissa-chicken',
            name: 'Harissa chicken skewers',
            categoryName: 'Grill',
            isAvailable: true,
          },
        ]}
        mode='edit'
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        open
        promotion={basePromotion}
      />,
    )

    expect(screen.getAllByText('Harissa chicken skewers')).not.toHaveLength(0)
    expect(screen.getByText('Unknown menu item')).toBeInTheDocument()
    expect(screen.queryByText('item-harissa-chicken')).not.toBeInTheDocument()
    expect(screen.queryByText('item-retired')).not.toBeInTheDocument()
  })

  it('renders selected menu item display names in the promotion summary instead of reducing them to counts', () => {
    render(
      <PromotionSummaryCard
        analytics={basePromotion.analytics}
        applicationKind='automatic'
        maxUses='250'
        maxUsesPerCustomer='2'
        minOrderAmount=''
        promoCode=''
        scope='ITEM'
        targetItems={['Harissa chicken skewers', 'Unknown menu item']}
      />,
    )

    expect(screen.getByText('Harissa chicken skewers')).toBeInTheDocument()
    expect(screen.getByText('Unknown menu item')).toBeInTheDocument()
  })
})
