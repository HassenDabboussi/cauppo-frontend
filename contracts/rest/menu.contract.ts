import type { CanonicalErrorResponse } from "./error.contract";

export type RestaurantServiceMode = "WAITER" | "SELF_SERVICE";

export type SessionParticipationMode =
  | "SHARED_ORDER"
  | "INDEPENDENT_ORDER"
  | "BROWSE_ONLY";

export type PromotionDiscountType =
  | "PERCENTAGE"
  | "FIXED_AMOUNT"
  | "FIXED_PRICE";

export interface TableContextTable {
  id: string;
  number: string;
  restaurantId: string;
}

export interface TableContextRestaurant {
  id: string;
  name: string;
  logoImageUrl: string | null;
  address: string;
  phone: string;
  serviceMode: RestaurantServiceMode;
}

export interface ActiveTableSession {
  id: string;
  status: string;
  participantCount: number;
  organizerName: string;
  joinOptions: ReadonlyArray<SessionParticipationMode>;
}

export interface GetTableContextRequest {
  headers: {
    authorization: string;
  };
  params: {
    tableId: string;
  };
}

interface TableContextBaseResponse {
  table: TableContextTable;
  restaurant: TableContextRestaurant;
  menuId: string;
}

export interface GetTableContextWithoutActiveSessionSuccessResponse
  extends TableContextBaseResponse {
  activeSession: null;
}

export interface GetTableContextWithActiveSessionSuccessResponse
  extends TableContextBaseResponse {
  activeSession: ActiveTableSession;
}

export type GetTableContextSuccessResponse =
  | GetTableContextWithoutActiveSessionSuccessResponse
  | GetTableContextWithActiveSessionSuccessResponse;

export interface MenuExtra {
  id: string;
  name: string;
  price: number;
}

export interface MenuPromotion {
  id: string;
  name: string;
  discountType: PromotionDiscountType;
  discountValue: number;
}

export interface MenuItemSummary {
  id: string;
  name: string;
  description: string;
  price: number;
  promotionalPrice?: number | null;
  hasPromotion?: boolean;
  promotion?: MenuPromotion | null;
  imageUrl?: string | null;
  isAvailable: boolean;
  extras: ReadonlyArray<MenuExtra>;
}

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  items: ReadonlyArray<MenuItemSummary>;
}

export interface GetMenuRequest {
  headers: {
    authorization: string;
  };
  params: {
    menuId: string;
  };
}

export interface GetMenuSuccessResponse {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  categories: ReadonlyArray<MenuCategory>;
  updatedAt: string;
}

export interface GetMenuItemRequest {
  headers: {
    authorization: string;
  };
  params: {
    menuId: string;
    itemId: string;
  };
}

export interface GetMenuItemSuccessResponse extends MenuItemSummary {
  categoryId: string;
  categoryName: string;
}

export interface GetMenuSearchRequest {
  headers: {
    authorization: string;
  };
  params: {
    menuId: string;
  };
  query: {
    q: string;
    category?: string;
    available?: boolean;
  };
}

export interface MenuSearchResult {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  categoryId: string;
  categoryName: string;
}

export interface GetMenuSearchSuccessResponse {
  query: string;
  results: ReadonlyArray<MenuSearchResult>;
  total: number;
}

export type MenuErrorResponse = CanonicalErrorResponse;

export const CONTRACT_NOTES = [
  "GET /v1/tables/{tableId}/context uses table, restaurant, and menuId at the top level; joinOptions belongs inside activeSession when a session exists.",
  "The no-active-session example in docs/api-contracts.md omits activeSession, but the documented response fields and Sprint 8 design spec treat the branch as activeSession: null.",
  "GET /v1/menus/{menuId} is a top-level menu payload with categories already expanded; the task summary's menu wrapper and featuredItems collection are not present in the API baseline.",
  "GET /v1/menus/{menuId}/items/{itemId} returns the item document directly, not an item wrapper object.",
  "GET /v1/menus/{menuId}/search returns query, results, and total; the task summary's items array name does not match the API baseline.",
].join(" ");