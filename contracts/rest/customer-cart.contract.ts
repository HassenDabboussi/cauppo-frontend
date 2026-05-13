import type { CanonicalErrorResponse } from './error.contract'
import type {
  GetMenuItemSuccessResponse,
  PromotionDiscountType,
  SessionParticipationMode,
} from './menu.contract'

export const CUSTOMER_CART_ENDPOINTS = {
  itemDetail: (menuId: string, itemId: string) =>
    `/v1/menus/${encodeURIComponent(menuId)}/items/${encodeURIComponent(itemId)}`,
  sharedCart: (tableSessionId: string) =>
    `/v1/customer/table-sessions/${encodeURIComponent(tableSessionId)}/shared-cart`,
  sharedCartLine: (tableSessionId: string, lineId: string) =>
    `/v1/customer/table-sessions/${encodeURIComponent(tableSessionId)}/shared-cart/lines/${encodeURIComponent(lineId)}`,
  validatePromo: (tableSessionId: string) =>
    `/v1/customer/table-sessions/${encodeURIComponent(tableSessionId)}/shared-cart/validate-promo`,
} as const

export const CUSTOMER_CART_ESTIMATE_INVALIDATION_REASONS = [
  'ITEMS_CHANGED',
  'PROMO_CODE_CHANGED',
  'PROMO_REMOVED',
  'SESSION_CONTEXT_CHANGED',
  'MENU_ITEM_AVAILABILITY_CHANGED',
] as const

export type CustomerCartEstimateInvalidationReason =
  (typeof CUSTOMER_CART_ESTIMATE_INVALIDATION_REASONS)[number]

export type CustomerCartItemDetailResponse = GetMenuItemSuccessResponse

export interface CustomerCartLineItemInput {
  menuItemId: string
  quantity: number
  notes?: string | null
  selectedExtras: ReadonlyArray<string>
}

export interface CustomerSharedCartLine extends CustomerCartLineItemInput {
  id: string
  menuItemName?: string
  ownerParticipantId: string
  ownerDisplayName?: string
  lineTotal: number
  canEdit: boolean
  canRemove: boolean
}

export interface CustomerSharedCartParticipantSection {
  participantId: string
  customerId: string
  displayName: string
  ready: boolean
  subtotal: number
  lines: ReadonlyArray<CustomerSharedCartLine>
}

export interface CustomerSharedCartResponse {
  tableSessionId: string
  participants: ReadonlyArray<CustomerSharedCartParticipantSection>
  tableTotal: number
  promoCode?: string | null
  estimatedDiscount?: number | null
  estimatedTotal?: number | null
}

export interface CustomerSharedCartAddLineRequest {
  params: {
    tableSessionId: string
  }
  body: CustomerCartLineItemInput
}

export interface CustomerSharedCartUpdateLineRequest {
  params: {
    tableSessionId: string
    lineId: string
  }
  body: Partial<CustomerCartLineItemInput>
}

export interface CustomerSharedCartMutationResponse extends CustomerSharedCartResponse {
  readinessResetParticipantId?: string | null
}

export interface CustomerCartOrderItemForPromoValidation {
  menuItemId: string
  quantity: number
}

export interface CustomerCartPromoValidationRequest {
  body: {
    restaurantId: string
    promoCode: string
    orderItems: ReadonlyArray<CustomerCartOrderItemForPromoValidation>
  }
}

export interface CustomerCartPromoValidationPromotion {
  id: string
  name: string
  description?: string
  code?: string
  applicationType: 'CODE_REQUIRED' | 'AUTO_APPLIED'
  discountType: PromotionDiscountType
  discountValue: number
  scope: 'ORDER' | 'ITEM'
}

export interface CustomerCartPromoApplicableItem {
  menuItemId: string
  quantity: number
  discountAmount: number
}

export interface CustomerCartPromoApplicableResponse {
  applicable: true
  reason?: ''
  promotion: CustomerCartPromoValidationPromotion
  applicableItemIds: ReadonlyArray<string>
  applicableItems: ReadonlyArray<CustomerCartPromoApplicableItem>
  estimatedDiscount: number
}

export interface CustomerCartPromoNotApplicableResponse {
  applicable: false
  reason:
    | 'PROMO_NOT_FOUND'
    | 'PROMO_EXPIRED'
    | 'PROMO_NOT_STARTED'
    | 'PROMO_INACTIVE'
    | 'NO_APPLICABLE_ITEMS'
    | 'MAX_USES_REACHED'
    | 'CUSTOMER_LIMIT_REACHED'
    | 'MIN_ORDER_NOT_MET'
  promotion?: undefined
  applicableItemIds: ReadonlyArray<never>
  applicableItems: ReadonlyArray<never>
  estimatedDiscount: 0
}

export type CustomerCartPromoValidationResponse =
  | CustomerCartPromoApplicableResponse
  | CustomerCartPromoNotApplicableResponse

export interface CustomerCartPricingEstimate {
  status: 'CURRENT' | 'STALE'
  source: 'PROMO_VALIDATION' | 'LOCAL_CART'
  subtotal: number
  estimatedDiscount: number
  estimatedTotal: number
  invalidationReason?: CustomerCartEstimateInvalidationReason
}

export interface CustomerCartGuardrails {
  quantity: {
    promoValidationMin: 1
    submitMin: 1
    submitMax: 10
  }
  notes: {
    optional: true
    trimmedBeforeSubmit: true
  }
  extras: {
    inputShape: 'extra-id-list'
    mustBelongToMenuItem: true
  }
  participation: {
    browseOnlyMaySubmitOrder: false
    sharedOrderEditableBy: 'OWNING_PARTICIPANT_ONLY'
    removedSeparateOrderMode: true
  }
}

export type CustomerCartErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'MENU_ITEM_NOT_FOUND'
  | 'ITEM_UNAVAILABLE'
  | 'INVALID_EXTRAS'
  | 'TABLE_NOT_FOUND'
  | 'TABLE_SESSION_NOT_ACTIVE'
  | 'PARTICIPATION_MODE_BLOCKED'
  | 'CART_LINE_NOT_FOUND'
  | 'CART_LINE_OWNERSHIP_FORBIDDEN'
  | 'UPSTREAM_ERROR'
  | 'INTERNAL_ERROR'

export interface CustomerCartErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: CustomerCartErrorCode
  }
}

export const CUSTOMER_CART_CONTRACT_NOTES = [
  'Cart item detail consumes the canonical GET /v1/menus/{menuId}/items/{itemId} producer response directly rather than a customer-specific wrapper document.',
  'Shared-cart reads and mutations use order-service table-session endpoints; frontend local storage is not the source of truth for active shared cart state.',
  'Promo validation uses POST /v1/customer/table-sessions/{tableSessionId}/shared-cart/validate-promo and freezes the current shared-cart estimate response shape: applicable, reason, promotion, applicableItemIds, applicableItems, and estimatedDiscount.',
  'Promo validation only validates positive quantities; the final create-order boundary keeps the stricter 1..10 quantity ceiling.',
  'Promo validation is estimate-only. The frontend must treat a previously validated discount as stale whenever cart items, promo code, session context, or menu availability changes.',
  'Shared-cart guardrails enforced by order-service remain the consumer baseline: quantity must stay between 1 and 10, notes are optional and trimmed, and selectedExtras must be extra IDs that belong to the chosen menu item.',
  'Shared cart mutation is participant-owned: each shared participant can edit or remove only their own lines, and BROWSE_ONLY participation stays read-only.',
].join(' ')
