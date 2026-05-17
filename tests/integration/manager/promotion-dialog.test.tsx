import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  PromotionDialog,
  type PromotionDialogRecord,
  type PromotionDialogTargetItem,
} from '@/components/manager/promotions/promotion-dialog'

function installViewportStubs() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      media: '',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  )
}

const itemOptions: ReadonlyArray<PromotionDialogTargetItem> = [
  {
    id: 'item-lamb-kebab',
    name: 'Lamb kebab',
    categoryName: 'Mains',
    isAvailable: true,
  },
  {
    id: 'item-citrus-tart',
    name: 'Citrus tart',
    categoryName: 'Desserts',
    isAvailable: true,
  },
]

const editPromotion: PromotionDialogRecord = {
  id: 'promotion-spring-reset',
  name: 'Spring reset',
  kind: 'code',
  code: 'SPRING20',
  discountLabel: '20% off order',
  validityLabel: 'Apr 1 - May 31',
  status: 'inactive',
  scopeLabel: 'Item-targeted',
  targetLabel: 'Lamb kebab, Citrus tart',
  usageLabel: '128 total uses',
  lastUpdatedLabel: '3 hours ago',
  analytics: {
    coverageLabel: '2 menu item targets aligned to the live manager menu workspace.',
    currentUses: 128,
    totalDiscountGivenLabel: '640 TND',
    usesThisMonth: 54,
    usesThisWeek: 12,
  },
  dateWindow: {
    mode: 'range',
    startDate: '2026-04-01',
    endDate: '2026-05-31',
  },
  description: 'Code-required seasonal incentive.',
  discountType: 'PERCENTAGE',
  discountValue: 20,
  scope: 'ITEM',
  targetItems: itemOptions,
  usageConstraints: {
    maxUses: 300,
    maxUsesPerCustomer: 1,
  },
}

beforeEach(() => {
  installViewportStubs()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('promotion dialog', () => {
  it('renders edit-mode analytics and immutable guidance for the manager promotions slice', () => {
    render(
      <PromotionDialog
        existingPromoCodes={['SPRING20']}
        itemOptions={itemOptions}
        mode='edit'
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        open
        promotion={editPromotion}
      />,
    )

    expect(screen.getByRole('dialog', { name: /edit spring reset/i })).toBeInTheDocument()
    expect(
      screen.getByText(
        /application type, discount type, and scope are treated as immutable after creation/i,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /live promotion-detail metric from get \/v1\/manager\/promotions\/\{promotionId\}/i,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('640 TND')).toBeInTheDocument()
    expect(screen.getByText(/2 selected menu items/i)).toBeInTheDocument()
    expect(screen.getAllByText('Lamb kebab').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('Citrus tart').length).toBeGreaterThanOrEqual(2)
  })

  it('shows the degraded summary fallback when no promotion detail is available yet', () => {
    render(
      <PromotionDialog
        existingPromoCodes={[]}
        itemOptions={itemOptions}
        mode='create'
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        open
        promotion={null}
      />,
    )

    expect(screen.getByRole('dialog', { name: /create promotion/i })).toBeInTheDocument()
    expect(
      screen.getByText(/historical usage appears after the promotion is active/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/no live analytics before the promotion launches/i)).toBeInTheDocument()
    expect(screen.getByText(/no optional usage caps set yet/i)).toBeInTheDocument()
  })
})
