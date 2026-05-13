import type {
  CustomerPlacedTableOrderSummary,
  CustomerSharedCartSnapshot,
} from './customer-session.contract'
import type { CanonicalErrorResponse } from './error.contract'

export type RestaurantServiceMode = 'WAITER' | 'SELF_SERVICE'

export type SessionParticipationMode = 'SHARED_ORDER' | 'BROWSE_ONLY'

export type TableSessionStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED'

export type TableSessionParticipantRole = 'ORGANIZER' | 'PARTICIPANT'

export type TableSessionClosureReason =
  | 'ORDER_PLACED'
  | 'EXPIRED_EMPTY'
  | 'ALL_PARTICIPANTS_LEFT'
  | 'ORGANIZER_SCAN_AGAIN'
  | 'PARTICIPANT_LEFT'

export type TableOrderParticipationMode = Extract<SessionParticipationMode, 'SHARED_ORDER'>

export type SessionOrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'PAID'
  | 'CANCELLED'

export type PromotionDiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT' | 'FIXED_PRICE'

export type PromotionScope = 'ITEM' | 'ORDER'

export interface TableContextTable {
  id: string
  number: string
  restaurantId: string
}

export interface TableContextRestaurant {
  id: string
  name: string
  logoImageUrl: string | null
  address: string
  phone: string
  serviceMode: RestaurantServiceMode
}

export interface ActiveTableSession {
  id: string
  status: TableSessionStatus
  participantCount: number
  organizerName: string
  joinOptions: ReadonlyArray<SessionParticipationMode>
  createdAt?: string
  lastActivityAt?: string
  completedAt?: string | null
  cancelledAt?: string | null
  closureReason?: TableSessionClosureReason | null
}

export interface TableSessionSummary {
  id: string
  tableId: string
  tableNumber: string
  status: TableSessionStatus
  participantCount: number
  myParticipationMode: SessionParticipationMode
  createdAt?: string
  lastActivityAt?: string
  completedAt?: string | null
  cancelledAt?: string | null
  closureReason?: TableSessionClosureReason | null
}

export interface TableSessionParticipant {
  id: string
  role: TableSessionParticipantRole
  participationMode: SessionParticipationMode
  displayName?: string | null
  ready?: boolean
}

export interface TableOrderParticipantLineSummary {
  id: string
  menuItemId: string
  menuItemName?: string
  quantity: number
  notes?: string | null
  selectedExtras?: ReadonlyArray<string>
  lineTotal: number
}

export interface TableOrderParticipantSection {
  participantId: string
  customerId: string
  displayName: string
  role: TableSessionParticipantRole
  ready?: boolean
  subtotal: number
  lines: ReadonlyArray<TableOrderParticipantLineSummary>
}

export interface GetTableContextRequest {
  headers: {
    authorization: string
  }
  params: {
    tableId: string
  }
}

interface TableContextBaseResponse {
  table: TableContextTable
  restaurant: TableContextRestaurant
  menuId: string
}

export interface GetTableContextWithoutActiveSessionSuccessResponse
  extends TableContextBaseResponse {
  activeSession: null
}

export interface GetTableContextWithActiveSessionSuccessResponse extends TableContextBaseResponse {
  activeSession: ActiveTableSession
}

export type GetTableContextSuccessResponse =
  | GetTableContextWithoutActiveSessionSuccessResponse
  | GetTableContextWithActiveSessionSuccessResponse

export interface CreateTableSessionRequest {
  headers: {
    authorization: string
  }
  body: {
    tableId: string
    participationMode: 'SHARED_ORDER'
  }
}

export interface CreateTableSessionSuccessResponse {
  tableSession: {
    id: string
    tableId: string
    status: TableSessionStatus
    participantCount: number
  }
  participant: TableSessionParticipant
}

export interface JoinTableSessionRequest {
  headers: {
    authorization: string
  }
  params: {
    tableSessionId: string
  }
  body: {
    participationMode: Extract<SessionParticipationMode, 'SHARED_ORDER' | 'BROWSE_ONLY'>
  }
}

export interface JoinTableSessionSuccessResponse {
  tableSession: {
    id: string
    status: TableSessionStatus
    participantCount: number
  }
  participant: TableSessionParticipant
}

export interface LeaveTableSessionRequest {
  headers: {
    authorization: string
  }
  params: {
    tableSessionId: string
  }
}

export interface LeaveTableSessionSuccessResponse {
  tableSessionId: string
  status: TableSessionStatus
  participant: {
    role: TableSessionParticipantRole
    leftAt: string
  }
  effect: 'PARTICIPANT_LEFT_SELF' | 'SESSION_ENDED_FOR_ALL'
}

export interface GetTableSessionRequest {
  headers: {
    authorization: string
  }
  params: {
    tableSessionId: string
  }
}

export interface GetTableSessionSuccessResponse {
  tableSession: TableSessionSummary
  sharedCart: CustomerSharedCartSnapshot
  placedOrder: CustomerPlacedTableOrderSummary | null
}

export interface MenuExtra {
  id: string
  name: string
  price: number
}

export interface MenuPromotion {
  id: string
  name: string
  discountType: PromotionDiscountType
  discountValue: number
  scope: PromotionScope
}

export interface MenuItemSummary {
  id: string
  name: string
  description: string
  price: number
  promotionalPrice?: number | null
  hasPromotion?: boolean
  promotion?: MenuPromotion | null
  imageUrl?: string | null
  isAvailable: boolean
  extras: ReadonlyArray<MenuExtra>
}

export interface MenuCategory {
  id: string
  name: string
  sortOrder: number
  items: ReadonlyArray<MenuItemSummary>
}

export interface GetMenuRequest {
  headers: {
    authorization: string
  }
  params: {
    menuId: string
  }
}

export interface GetMenuSuccessResponse {
  id: string
  name: string
  restaurantId: string
  restaurantName: string
  categories: ReadonlyArray<MenuCategory>
  updatedAt: string
}

export interface GetMenuItemRequest {
  headers: {
    authorization: string
  }
  params: {
    menuId: string
    itemId: string
  }
}

export interface GetMenuItemSuccessResponse extends MenuItemSummary {
  categoryId: string
  categoryName: string
}

export interface GetMenuSearchRequest {
  headers: {
    authorization: string
  }
  params: {
    menuId: string
  }
  query: {
    q: string
    category?: string
    available?: boolean
  }
}

export interface MenuSearchResult {
  id: string
  name: string
  description: string
  price: number
  imageUrl: string | null
  isAvailable: boolean
  categoryId: string
  categoryName: string
}

export interface GetMenuSearchSuccessResponse {
  query: string
  results: ReadonlyArray<MenuSearchResult>
  total: number
}

export type MenuErrorResponse = CanonicalErrorResponse

export const CONTRACT_NOTES = [
  'GET /v1/tables/{tableId}/context uses table, restaurant, and menuId at the top level; joinOptions belongs inside activeSession when a session exists.',
  'The no-active-session example in docs/api-contracts.md omits activeSession, but the documented response fields and Sprint 8 design spec treat the branch as activeSession: null.',
  'POST /v1/customer/table-sessions only creates shared sessions for the first diner; later diners may join shared ordering or browse only.',
  'POST /v1/customer/table-sessions/{tableSessionId}/participants only guarantees tableSession.id, tableSession.status, and tableSession.participantCount in its response; callers must keep using context.activeSession.id as the canonical join target.',
  'POST /v1/customer/table-sessions/{tableSessionId}/leave is the confirmed Scan Again lifecycle mutation; organizer exits end the session for everyone while participant exits remove only that participant.',
  'GET /v1/customer/table-sessions/{tableSessionId} is the source for tableSession.myParticipationMode, shared-cart participant sections, readiness state, and placed table-order context.',
  "GET /v1/menus/{menuId} is a top-level menu payload with categories already expanded; the task summary's menu wrapper and featuredItems collection are not present in the API baseline.",
  'GET /v1/menus/{menuId}/items/{itemId} returns the item document directly, not an item wrapper object.',
  "GET /v1/menus/{menuId}/search returns query, results, and total; the task summary's items array name does not match the API baseline.",
].join(' ')
