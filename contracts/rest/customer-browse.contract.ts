import type { CanonicalErrorResponse } from './error.contract'
import type {
  GetTableContextSuccessResponse,
  RestaurantServiceMode,
  SessionParticipationMode,
} from './menu.contract'

export const CUSTOMER_BROWSE_ENDPOINTS = {
  scannerRoute: '/scanner',
  tableContext: (tableId: string) => `/v1/tables/${encodeURIComponent(tableId)}/context`,
} as const

export const CUSTOMER_SCANNER_ENTRY_MODES = ['CAMERA_QR', 'MANUAL_TABLE_TARGET'] as const

export const CUSTOMER_SCANNER_TABLE_TARGET_SOURCES = [
  'QR_CODE',
  'PASTED_TABLE_URL',
  'PASTED_TABLE_ID',
] as const

export type CustomerScannerRoute = typeof CUSTOMER_BROWSE_ENDPOINTS.scannerRoute

export type CustomerScannerEntryMode = (typeof CUSTOMER_SCANNER_ENTRY_MODES)[number]

export type CustomerScannerTableTargetSource =
  (typeof CUSTOMER_SCANNER_TABLE_TARGET_SOURCES)[number]

export interface CustomerScannerResolutionTarget {
  source: CustomerScannerTableTargetSource
  tableId: string
}

export interface CustomerScannerContextResolution {
  route: CustomerScannerRoute
  entryMode: CustomerScannerEntryMode
  resolutionEndpoint: '/v1/tables/{tableId}/context'
  normalizedTarget: CustomerScannerResolutionTarget
}

export interface CustomerBrowseActiveSessionSummary {
  id: string
  status: 'ACTIVE'
  participantCount: number
  organizerName: string
  joinOptions: ReadonlyArray<SessionParticipationMode>
}

export interface CustomerBrowseTableSummary {
  id: string
  number: string
  restaurantId: string
}

export interface CustomerBrowseRestaurantSummary {
  id: string
  name: string
  logoImageUrl: string | null
  address: string
  phone: string
  serviceMode: RestaurantServiceMode
}

export interface CustomerBrowseTableContextBase {
  table: CustomerBrowseTableSummary
  restaurant: CustomerBrowseRestaurantSummary
  menuId: string
}

export interface CustomerBrowseTableContextWithoutActiveSession
  extends CustomerBrowseTableContextBase {
  activeSession: null
}

export interface CustomerBrowseTableContextWithActiveSession
  extends CustomerBrowseTableContextBase {
  activeSession: CustomerBrowseActiveSessionSummary
}

export type CustomerBrowseTableContextResponse =
  | CustomerBrowseTableContextWithoutActiveSession
  | CustomerBrowseTableContextWithActiveSession

export type CustomerBrowseProducerTableContextResponse = GetTableContextSuccessResponse

export type CustomerBrowseErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'TABLE_NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_ERROR'

export interface CustomerBrowseErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: CustomerBrowseErrorCode
  }
}

export const CUSTOMER_BROWSE_CONTRACT_NOTES = [
  'Sprint 27 freezes /scanner as the customer landing route for both camera QR and desktop-safe manual table-target entry.',
  'Camera decode and manual entry must normalize to the same tableId and resolve through GET /v1/tables/{tableId}/context.',
  'Manual entry accepts only the canonical Cauppo table target in text form: either the full table URL encoded by the QR payload or the raw tableId UUID.',
  'Restaurant-code lookup, recent-restaurant lookup, and table-number lookup are explicitly out of scope for the Sprint 27 scanner boundary.',
  'The browse-resolution payload must keep restaurant.serviceMode, menuId, and activeSession summary together so frontend session and menu routing do not invent parallel context reads.',
  'When activeSession exists, Sprint 27 consumes participantCount, organizerName, and joinOptions from the table-context response rather than synthesizing session entry options locally.',
].join(' ')
