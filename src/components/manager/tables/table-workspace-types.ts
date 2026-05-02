export type TableWorkspaceStatusFilter = 'all' | 'active' | 'inactive' | 'occupied' | 'attention'

export type TableWorkspaceRecord = {
  id: string
  number: string
  capacity: number
  location: string | null
  isActive: boolean
  qrCodeUrl: string | null
  currentOrderId: string | null
  currentOrderLabel: string | null
  qrVersion: number | null
  regenerateRequired: boolean
  lastQrRegeneratedAt: string | null
}

export type TableWorkspaceDraft = {
  capacity: number
  isActive: boolean
  location: string
  number: string
}

export type TableQrDownloadFormat = 'png' | 'svg' | 'pdf'
export type TableQrDownloadSize = 'small' | 'medium' | 'large'

export type TableDialogErrorKind = 'active-order-block' | 'duplicate-number'

export type TableDialogErrorState = {
  kind: TableDialogErrorKind
  tableLabel: string
}
