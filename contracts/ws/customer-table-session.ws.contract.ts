/**
 * CDC Consumer Contract - Customer Table-Session WebSocket Messages
 * Producer: notification-service
 * Consumer: frontend customer table-ordering workspace
 *
 * Customer table-session realtime uses the unified /v1/ws transport. The
 * payload below freezes the Sprint 29 minimum shape for shared-cart,
 * readiness, placed-order, and session-completion updates.
 */

export interface CustomerTableSessionWsEnvelope {
  type: 'table_session_update'
  routingKey:
    | 'table_session.created'
    | 'table_session.participant_joined'
    | 'table_session.participant_updated'
    | 'table_session.completed'
  restaurantId: string
  eventId: string
  occurredAt: string
  data: CustomerTableSessionWsData
}

export interface CustomerTableSessionWsData {
  tableSessionId: string
  restaurantId: string
  tableId: string
  changeType:
    | 'created'
    | 'participant_joined'
    | 'participant_updated'
    | 'shared_cart_updated'
    | 'readiness_updated'
    | 'placed_order_created'
    | 'completed'
  changedBy?: string
  participantUserId?: string
  participantUserIds?: string[]
  participationMode?: 'SHARED_ORDER' | 'BROWSE_ONLY'
  participantCount?: number
  sharedCart?: CustomerSharedCartWsSnapshot
  readiness?: CustomerReadinessWsSnapshot
  placedOrder?: CustomerPlacedTableOrderWsSnapshot | null
  reason?: 'ALL_READY_PLACED' | 'ORGANIZER_SCAN_AGAIN' | 'INACTIVITY_EXPIRED' | string
  confirmationPath?: string
}

export interface CustomerSharedCartWsSnapshot {
  participants: CustomerSharedCartParticipantWsSnapshot[]
  tableTotal: number
  discountAmount?: number
}

export interface CustomerSharedCartParticipantWsSnapshot {
  participantId: string
  userId: string
  displayName?: string | null
  ready: boolean
  subtotal: number
  lines: CustomerSharedCartLineWsSnapshot[]
}

export interface CustomerSharedCartLineWsSnapshot {
  id: string
  ownerParticipantId: string
  menuItemId: string
  menuItemName?: string
  quantity: number
  notes?: string | null
  selectedExtras?: Array<{ id: string; name: string; price: number }>
  lineTotal: number
}

export interface CustomerReadinessWsSnapshot {
  participantId: string
  ready: boolean
  readyParticipantIds: string[]
  pendingParticipantIds: string[]
}

export interface CustomerPlacedTableOrderWsSnapshot {
  id: string
  status: 'PENDING' | 'ACCEPTED'
  serviceMode: 'WAITER' | 'SELF_SERVICE'
  tableId: string
  tableNumber: string
  restaurantId: string
  organizerUserId: string
  participantUserIds: string[]
  totalPrice: number
  confirmationPath: string
}

export const customerTableSessionWsContractNotes = [
  'Customer realtime is delivered as type table_session_update through notification-service /v1/ws.',
  'Shared-cart updates must carry participant-owned line ownership so clients do not infer edit authority locally.',
  'Readiness updates distinguish the actor participant from ready and pending participant sets.',
  'Final placement carries placedOrder plus confirmationPath and is followed by table_session.completed for every attached participant.',
  'No customer websocket payload exposes removed table-session participation modes.',
] as const
