import type { CanonicalErrorResponse } from './error.contract'

export interface ManagerMenuSummary {
  totalItems: number
  availableItems: number
  unavailableItems: number
  totalExtras: number
}

export interface ManagerMenuCategorySummary {
  id: string
  name: string
  sortOrder: number
  itemCount: number
  availableCount: number
  createdAt?: string
  updatedAt?: string | null
}

export interface ManagerMenuResponse {
  id: string
  name: string
  restaurantId: string
  categories: ReadonlyArray<ManagerMenuCategorySummary>
  summary: ManagerMenuSummary
  updatedAt: string
}

export interface ManagerCategoryItemsListItem {
  id: string
  name: string
  description: string
  price: number
  imageUrl: string | null
  isAvailable: boolean
  extrasCount: number
  createdAt: string
  updatedAt: string | null
}

export interface ManagerCategoryItemsResponse {
  categoryId: string
  categoryName: string
  items: ReadonlyArray<ManagerCategoryItemsListItem>
  total: number
}

export interface ManagerMenuItemExtra {
  id: string
  name: string
  price: number
}

export interface ManagerMenuItemDetail {
  id: string
  categoryId: string
  categoryName: string
  name: string
  description: string
  price: number
  imageUrl: string | null
  isAvailable: boolean
  extras: ReadonlyArray<ManagerMenuItemExtra>
  createdAt: string
  updatedAt: string | null
}

export interface ManagerExtraSummary {
  id: string
  name: string
  price: number
  linkedItemsCount: number
  createdAt: string
  updatedAt: string | null
}

export interface ManagerExtrasListResponse {
  extras: ReadonlyArray<ManagerExtraSummary>
  total: number
}

export interface CreateManagerCategoryBody {
  name: string
  sortOrder?: number
}

export interface UpdateManagerCategoryBody {
  name?: string
  sortOrder?: number
}

export interface ReorderManagerCategoriesBody {
  categoryIds: ReadonlyArray<string>
}

export interface CreateManagerMenuItemBody {
  categoryId: string
  name: string
  description?: string
  price: number
  extraIds?: ReadonlyArray<string>
}

export interface UpdateManagerMenuItemBody {
  categoryId?: string
  name?: string
  description?: string
  price?: number
  extraIds?: ReadonlyArray<string>
}

export interface UpdateManagerMenuItemAvailabilityBody {
  isAvailable: boolean
}

export interface DeleteManagerEntityReceipt {
  id: string
  name: string
  deletedAt: string
}

export interface UpdateManagerMenuItemAvailabilityResponse {
  id: string
  name: string
  isAvailable: boolean
  updatedAt: string
}

export interface UpdateManagerMenuItemImageResponse {
  id: string
  name: string
  imageUrl: string | null
  updatedAt: string
}

export interface CreateManagerExtraBody {
  name: string
  price: number
}

export interface UpdateManagerExtraBody {
  name?: string
  price?: number
}

export interface ManagerMenuWorkspaceResponse extends ManagerMenuResponse {
  items: ReadonlyArray<ManagerMenuItemDetail>
  extras: ReadonlyArray<ManagerExtraSummary>
}

export type ManagerMenuErrorResponse = CanonicalErrorResponse

export const MANAGER_MENU_ENDPOINTS = {
  workspace: '/v1/manager/menu',
  categories: '/v1/manager/categories',
  categoryById: (categoryId: string) => `/v1/manager/categories/${categoryId}`,
  categoryItems: (categoryId: string) => `/v1/manager/categories/${categoryId}/items`,
  reorderCategories: '/v1/manager/categories/reorder',
  items: '/v1/manager/menu-items',
  itemById: (itemId: string) => `/v1/manager/menu-items/${itemId}`,
  itemAvailability: (itemId: string) => `/v1/manager/menu-items/${itemId}/availability`,
  itemImage: (itemId: string) => `/v1/manager/menu-items/${itemId}/image`,
  extras: '/v1/manager/extras',
  extraById: (extraId: string) => `/v1/manager/extras/${extraId}`,
} as const
