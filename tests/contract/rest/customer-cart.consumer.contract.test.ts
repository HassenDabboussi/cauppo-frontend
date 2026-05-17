import {
  CUSTOMER_CART_CONTRACT_NOTES,
  CUSTOMER_CART_ENDPOINTS,
  CUSTOMER_CART_ESTIMATE_INVALIDATION_REASONS,
} from '@/contracts/rest/customer-cart.contract'
import type {
  CustomerCartErrorResponse,
  CustomerCartGuardrails,
  CustomerCartItemDetailResponse,
  CustomerCartLineItemInput,
  CustomerCartPricingEstimate,
  CustomerCartPromoValidationResponse,
} from '@/contracts/rest/customer-cart.contract'
import { describe, expect, it } from 'vitest'

const itemDetailFixture = {
  id: 'item-001',
  name: 'Margherita Pizza',
  description: 'Classic pizza with tomato sauce and mozzarella.',
  price: 12,
  promotionalPrice: null,
  hasPromotion: false,
  promotion: null,
  imageUrl: 'https://cdn.cauppo.app/items/margherita.jpg',
  isAvailable: true,
  categoryId: 'cat-001',
  categoryName: 'Pizza',
  extras: [
    {
      id: 'extra-001',
      name: 'Extra Cheese',
      price: 1.5,
    },
  ],
} satisfies CustomerCartItemDetailResponse

const cartLineItemFixture = {
  menuItemId: 'item-001',
  quantity: 2,
  notes: ' Extra crispy ',
  selectedExtras: ['extra-001'],
} satisfies CustomerCartLineItemInput

const promoApplicableFixture = {
  applicable: true,
  promotion: {
    id: 'promo-item-001',
    name: 'Burger Discount',
    description: '$10 off burgers',
    code: 'BURGER10',
    applicationType: 'CODE_REQUIRED',
    discountType: 'FIXED_AMOUNT',
    discountValue: 10,
    scope: 'ITEM',
  },
  applicableItemIds: ['item-001'],
  applicableItems: [
    {
      menuItemId: 'item-001',
      quantity: 2,
      discountAmount: 10,
    },
  ],
  estimatedDiscount: 10,
} satisfies CustomerCartPromoValidationResponse

const promoNotApplicableFixture = {
  applicable: false,
  reason: 'PROMO_EXPIRED',
  applicableItemIds: [],
  applicableItems: [],
  estimatedDiscount: 0,
} satisfies CustomerCartPromoValidationResponse

const staleEstimateFixture = {
  status: 'STALE',
  source: 'PROMO_VALIDATION',
  subtotal: 25.5,
  estimatedDiscount: 4.5,
  estimatedTotal: 21,
  invalidationReason: 'ITEMS_CHANGED',
} satisfies CustomerCartPricingEstimate

const guardrails = {
  quantity: {
    promoValidationMin: 1,
    submitMin: 1,
    submitMax: 10,
  },
  notes: {
    optional: true,
    trimmedBeforeSubmit: true,
  },
  extras: {
    inputShape: 'extra-id-list',
    mustBelongToMenuItem: true,
  },
  participation: {
    browseOnlyMaySubmitOrder: false,
    sharedOrderEditableBy: 'OWNING_PARTICIPANT_ONLY',
    removedSeparateOrderMode: true,
  },
} satisfies CustomerCartGuardrails

const invalidExtrasError = {
  error: {
    code: 'INVALID_EXTRAS',
    message: 'selected extra is not valid for the menu item',
    details: [
      {
        field: 'items[0].selectedExtras',
        message: 'selected extra is not valid for the menu item',
      },
    ],
  },
  traceId: 'trace-customer-cart-400-001',
  timestamp: '2026-05-07T13:00:00Z',
  path: '/v1/orders',
} satisfies CustomerCartErrorResponse

describe('CDC Consumer Contract - Customer cart and promo boundary', () => {
  it('freezes item-detail and promo-validation endpoints', () => {
    expect(CUSTOMER_CART_ENDPOINTS.itemDetail('menu-001', 'item-001')).toBe(
      '/v1/menus/menu-001/items/item-001',
    )
    expect(CUSTOMER_CART_ENDPOINTS.validatePromo('ts-001')).toBe(
      '/v1/customer/table-sessions/ts-001/shared-cart/validate-promo',
    )
  })

  it('keeps cart item detail aligned to the canonical menu item document with extras', () => {
    expect(itemDetailFixture).toMatchObject({
      id: expect.any(String),
      categoryId: expect.any(String),
      isAvailable: true,
      extras: [
        {
          id: 'extra-001',
          name: 'Extra Cheese',
          price: 1.5,
        },
      ],
    })
  })

  it('freezes create-order cart guardrails already enforced by the producer', () => {
    expect(guardrails.quantity).toEqual({
      promoValidationMin: 1,
      submitMin: 1,
      submitMax: 10,
    })
    expect(guardrails.notes.trimmedBeforeSubmit).toBe(true)
    expect(guardrails.extras.mustBelongToMenuItem).toBe(true)
    expect(guardrails.participation.browseOnlyMaySubmitOrder).toBe(false)
    expect(cartLineItemFixture.notes?.trim()).toBe('Extra crispy')
    expect(CUSTOMER_CART_CONTRACT_NOTES).toMatch(
      /promo validation only validates positive quantities/i,
    )
    expect(CUSTOMER_CART_CONTRACT_NOTES).toMatch(/quantity must stay between 1 and 10/i)
  })

  it('preserves both applicable and not-applicable promo validation branches', () => {
    expect(promoApplicableFixture).toMatchObject({
      applicable: true,
      promotion: {
        code: 'BURGER10',
        discountType: 'FIXED_AMOUNT',
      },
      applicableItems: [
        {
          menuItemId: 'item-001',
          discountAmount: 10,
        },
      ],
      estimatedDiscount: 10,
    })

    expect(promoNotApplicableFixture).toMatchObject({
      applicable: false,
      reason: 'PROMO_EXPIRED',
      applicableItemIds: [],
      applicableItems: [],
      estimatedDiscount: 0,
    })
  })

  it('freezes stale-estimate invalidation when cart or promo inputs change', () => {
    expect(CUSTOMER_CART_ESTIMATE_INVALIDATION_REASONS).toEqual([
      'ITEMS_CHANGED',
      'PROMO_CODE_CHANGED',
      'PROMO_REMOVED',
      'SESSION_CONTEXT_CHANGED',
      'MENU_ITEM_AVAILABILITY_CHANGED',
    ])
    expect(staleEstimateFixture).toMatchObject({
      status: 'STALE',
      source: 'PROMO_VALIDATION',
      invalidationReason: 'ITEMS_CHANGED',
    })
  })

  it('keeps canonical invalid-extras envelopes for submit-time guardrail failures', () => {
    expect(invalidExtrasError).toMatchObject({
      error: {
        code: 'INVALID_EXTRAS',
        details: [
          {
            field: 'items[0].selectedExtras',
            message: expect.stringMatching(/not valid for the menu item/i),
          },
        ],
      },
      path: '/v1/orders',
    })
  })
})
