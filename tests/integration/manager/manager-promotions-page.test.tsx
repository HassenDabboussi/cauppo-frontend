import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PromotionDialogRecord } from '@/components/manager/promotions/promotion-dialog'
import { ManagerPromotionsPage } from '@/pages/manager/manager-promotions-page'

const promotionsWorkspaceMocks = vi.hoisted(() => ({
  useManagerPromotionsWorkspace: vi.fn(),
}))

vi.mock('@/features/manager/promotions/use-manager-promotions-workspace', () => ({
  useManagerPromotionsWorkspace: promotionsWorkspaceMocks.useManagerPromotionsWorkspace,
}))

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

function buildPromotionRecord(overrides: Partial<PromotionDialogRecord>): PromotionDialogRecord {
  return {
    id: 'promotion-default',
    name: 'Default promotion',
    kind: 'automatic',
    discountLabel: '10% off order',
    validityLabel: 'Always active',
    status: 'inactive',
    scopeLabel: 'Order-wide',
    targetLabel: 'Applies to qualifying order totals',
    usageLabel: 'No redemptions yet',
    lastUpdatedLabel: '2 hours ago',
    analytics: {
      coverageLabel: 'Order-wide promotion with no minimum spend threshold.',
      currentUses: 0,
      totalDiscountGivenLabel: '0 TND',
      usesThisMonth: 0,
      usesThisWeek: 0,
    },
    dateWindow: {
      mode: 'always',
    },
    description: 'Default promotion description.',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    scope: 'ORDER',
    targetItems: [],
    usageConstraints: {},
    ...overrides,
  }
}

function renderManagerPromotionsPage() {
  return render(
    <MemoryRouter initialEntries={['/manager/promotions']}>
      <ManagerPromotionsPage />
    </MemoryRouter>,
  )
}

let togglePromotion: ReturnType<typeof vi.fn>
let clearNotice: ReturnType<typeof vi.fn>
let savePromotion: ReturnType<typeof vi.fn>
let removePromotion: ReturnType<typeof vi.fn>
let activePromotion: PromotionDialogRecord
let inactivePromotion: PromotionDialogRecord
let expiredPromotion: PromotionDialogRecord

beforeEach(() => {
  installViewportStubs()

  togglePromotion = vi.fn().mockResolvedValue(true)
  clearNotice = vi.fn()
  savePromotion = vi.fn().mockResolvedValue(true)
  removePromotion = vi.fn().mockResolvedValue(true)

  activePromotion = buildPromotionRecord({
    id: 'promotion-active',
    name: 'Friday lunch',
    kind: 'automatic',
    discountLabel: '15% off order',
    status: 'active',
    targetLabel: 'Applies to orders above 40 TND',
    usageLabel: '18 total uses',
    description: 'Automatic lunch incentive.',
    usageConstraints: {
      minOrderAmount: '40',
    },
  })

  inactivePromotion = buildPromotionRecord({
    id: 'promotion-inactive',
    name: 'WELCOME10',
    kind: 'code',
    code: 'WELCOME10',
    discountLabel: '10% off order',
    status: 'inactive',
    targetLabel: 'Applies to qualifying order totals',
    usageLabel: 'No redemptions yet',
    description: 'Code-required welcome campaign.',
  })

  expiredPromotion = buildPromotionRecord({
    id: 'promotion-expired',
    name: 'Late night flash',
    kind: 'automatic',
    discountLabel: '5 TND off item',
    validityLabel: 'Apr 1 - Apr 5',
    status: 'expired',
    scopeLabel: 'Item-targeted',
    targetLabel: 'Harissa fries',
    usageLabel: '7 total uses',
    description: 'A short-run item promotion.',
    scope: 'ITEM',
    rowWarnings: ['expired'],
    targetItems: [
      {
        id: 'item-fries',
        name: 'Harissa fries',
        categoryName: 'Sides',
        isAvailable: true,
      },
    ],
  })

  const promotions = [activePromotion, inactivePromotion, expiredPromotion]

  promotionsWorkspaceMocks.useManagerPromotionsWorkspace.mockReturnValue({
    promotions,
    summary: {
      total: promotions.length,
      active: 1,
      codeRequired: 1,
      expiringSoon: 0,
    },
    existingPromoCodes: ['WELCOME10'],
    isItemOptionsLoading: false,
    menuItemOptions: [
      { id: 'item-fries', name: 'Harissa fries', categoryName: 'Sides', isAvailable: true },
    ],
    notice: null,
    errorMessage: null,
    clearNotice,
    getPromotionById: vi.fn(
      (promotionId: string) => promotions.find((promotion) => promotion.id === promotionId) ?? null,
    ),
    savePromotion,
    togglePromotion,
    removePromotion,
    isMutating: false,
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('manager promotions page', () => {
  it('opens the create promotion modal from the manager canvas add action', async () => {
    const user = userEvent.setup()

    renderManagerPromotionsPage()

    await user.click(screen.getByRole('button', { name: /add promotion/i }))

    const dialog = await screen.findByRole('dialog', { name: /create promotion/i })

    expect(
      within(dialog).getByText(
        /define the promotion behavior, usage caps, date window, and item targeting/i,
      ),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(/historical usage appears after the promotion is active/i),
    ).toBeInTheDocument()
  })

  it('routes deactivate and activate confirmation flows through the workspace toggle handler', async () => {
    const user = userEvent.setup()

    renderManagerPromotionsPage()

    await user.click(screen.getByRole('button', { name: /deactivate friday lunch/i }))

    const deactivateDialog = await screen.findByRole('dialog', { name: /deactivate friday lunch/i })

    expect(
      within(deactivateDialog).getByText(/existing orders remain unchanged/i),
    ).toBeInTheDocument()

    await user.click(
      within(deactivateDialog).getByRole('button', { name: /deactivate promotion/i }),
    )

    await waitFor(() => expect(togglePromotion).toHaveBeenNthCalledWith(1, activePromotion))

    await user.click(screen.getByRole('button', { name: /activate welcome10/i }))

    const activateDialog = await screen.findByRole('dialog', { name: /activate welcome10/i })

    expect(
      within(activateDialog).getByText(/if the campaign is still within its valid date window/i),
    ).toBeInTheDocument()

    await user.click(within(activateDialog).getByRole('button', { name: /activate promotion/i }))

    await waitFor(() => expect(togglePromotion).toHaveBeenNthCalledWith(2, inactivePromotion))
  })

  it('keeps expired promotions explicit and blocks direct activation in the table', () => {
    renderManagerPromotionsPage()

    const expiredRow = screen.getByRole('row', { name: /late night flash/i })

    expect(within(expiredRow).getAllByText(/^expired$/i)).toHaveLength(2)
    expect(
      within(expiredRow).getByText(/this promotion has passed its end date/i),
    ).toBeInTheDocument()
    expect(
      within(expiredRow).getByRole('button', { name: /activate late night flash/i }),
    ).toBeDisabled()
  })
})
