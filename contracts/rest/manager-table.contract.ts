import type { CanonicalErrorResponse } from './error.contract'

export type ManagerTableQrDownloadFormat = 'png' | 'svg' | 'pdf'
export type ManagerTableQrDownloadSize = 'small' | 'medium' | 'large'

export interface ManagerTableSummary {
  id: string
  number: string
  capacity: number
  location: string | null
  isActive: boolean
  qrCodeUrl: string | null
  currentOrderId: string | null
  createdAt: string
}

export interface ManagerTablesListSummary {
  total: number
  active: number
  inactive: number
  occupied: number
}

export interface ManagerTablesListResponse {
  tables: ReadonlyArray<ManagerTableSummary>
  summary: ManagerTablesListSummary
}

export interface ManagerTableCurrentOrder {
  id: string
  customerName: string
  status: string
  totalPrice: number
  createdAt: string
}

export interface ManagerTableStats {
  ordersToday: number
  ordersThisWeek: number
  revenueToday: number
}

export interface ManagerTableDetail extends ManagerTableSummary {
  currentOrder: ManagerTableCurrentOrder | null
  stats: ManagerTableStats | null
  updatedAt: string | null
}

export interface CreateManagerTableBody {
  number: string
  capacity?: number
  location?: string
}

export interface UpdateManagerTableBody {
  number?: string
  capacity?: number
  location?: string
}

export interface UpdateManagerTableStatusBody {
  isActive: boolean
}

export interface UpdateManagerTableStatusResponse {
  id: string
  number: string
  isActive: boolean
  updatedAt: string
}

export interface DeleteManagerTableReceipt {
  id: string
  number: string
  deletedAt: string
}

export interface RegenerateManagerTableQrResponse {
  id: string
  number: string
  qrCodeUrl: string | null
  regeneratedAt: string
}

export interface ManagerTableQrDownloadPayload {
  blob: Blob
  contentDisposition: string | null
  contentType: string | null
}

export type ManagerTableErrorResponse = CanonicalErrorResponse

export const MANAGER_TABLE_ENDPOINTS = {
  tables: '/v1/manager/tables',
  tableById: (tableId: string) => `/v1/manager/tables/${tableId}`,
  tableStatus: (tableId: string) => `/v1/manager/tables/${tableId}/status`,
  regenerateQr: (tableId: string) => `/v1/manager/tables/${tableId}/regenerate-qr`,
  qrCode: (tableId: string) => `/v1/manager/tables/${tableId}/qr-code`,
} as const
