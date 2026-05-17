import type { CanonicalErrorResponse } from './error.contract'

export type ManagerPromotionDiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT' | 'FIXED_PRICE'
export type ManagerPromotionApplicationType = 'AUTOMATIC' | 'CODE_REQUIRED'
export type ManagerPromotionScope = 'ITEM' | 'ORDER'
export type ManagerPromotionStatus = 'active' | 'scheduled' | 'expired' | 'inactive'

export interface ManagerPromotionListItem {
  id: string
  name: string
  description: string
  discountType: ManagerPromotionDiscountType
  discountValue: number
  startDate: string
  endDate: string
  isActive: boolean
  promoCode: string | null
  applicationType: ManagerPromotionApplicationType
  scope: ManagerPromotionScope
  maxUses: number | null
  maxUsesPerCustomer: number | null
  minOrderAmount: number | null
  currentUses: number
  itemCount: number
  status: ManagerPromotionStatus
  createdAt: string
}

export interface ManagerPromotionsListResponse {
  promotions: ReadonlyArray<ManagerPromotionListItem>
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNext: boolean
    hasPrevious: boolean
  }
  summary: {
    activeCount: number
    scheduledCount: number
    expiredCount: number
    totalRedeemedThisMonth: number
  }
}

export interface ManagerPromotionTargetItem {
  id: string
  name: string
  price: number
  promotionalPrice: number | null
}

export interface ManagerPromotionStats {
  totalUses: number
  totalDiscountGiven: number
  usesThisWeek: number
  usesThisMonth: number
}

export interface ManagerPromotionDetail {
  id: string
  name: string
  description: string
  discountType: ManagerPromotionDiscountType
  discountValue: number
  startDate: string
  endDate: string
  isActive: boolean
  promoCode: string | null
  applicationType: ManagerPromotionApplicationType
  scope: ManagerPromotionScope
  maxUses: number | null
  maxUsesPerCustomer: number | null
  minOrderAmount: number | null
  currentUses: number
  items: ReadonlyArray<ManagerPromotionTargetItem>
  stats: ManagerPromotionStats
  createdAt: string
  updatedAt: string | null
}

export interface CreateManagerPromotionBody {
  name: string
  description?: string
  discountType: ManagerPromotionDiscountType
  discountValue: number
  startDate: string
  endDate: string
  promoCode?: string | null
  applicationType: ManagerPromotionApplicationType
  scope: ManagerPromotionScope
  maxUses?: number | null
  maxUsesPerCustomer?: number | null
  minOrderAmount?: number | null
  menuItemIds?: ReadonlyArray<string>
}

export interface UpdateManagerPromotionBody {
  name?: string
  description?: string
  discountValue?: number
  startDate?: string
  endDate?: string
  promoCode?: string | null
  maxUses?: number | null
  maxUsesPerCustomer?: number | null
  minOrderAmount?: number | null
}

export interface UpdateManagerPromotionResponse {
  id: string
  name: string
  description: string
  discountValue: number
  endDate: string
  updatedAt: string
}

export interface ManagerPromotionActivationResponse {
  id: string
  isActive: boolean
  changedAt: string
}

export interface AddManagerPromotionItemsBody {
  menuItemIds: ReadonlyArray<string>
  overrideValue?: number | null
}

export interface AddManagerPromotionItemsResponse {
  added: ReadonlyArray<{
    id: string
    name: string
  }>
  promotionId: string
  totalItems: number
}

export interface RemoveManagerPromotionItemResponse {
  promotionId: string
  itemId: string
  removedAt: string
}

export type ManagerPromotionErrorResponse = CanonicalErrorResponse

export const MANAGER_PROMOTION_ENDPOINTS = {
  promotions: '/v1/manager/promotions',
  promotionById: (promotionId: string) => `/v1/manager/promotions/${promotionId}`,
  activatePromotion: (promotionId: string) => `/v1/manager/promotions/${promotionId}/activate`,
  deactivatePromotion: (promotionId: string) => `/v1/manager/promotions/${promotionId}/deactivate`,
  promotionItems: (promotionId: string) => `/v1/manager/promotions/${promotionId}/items`,
  promotionItemById: (promotionId: string, itemId: string) =>
    `/v1/manager/promotions/${promotionId}/items/${itemId}`,
} as const
