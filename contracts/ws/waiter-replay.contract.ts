export const waiterReplayReconnectQueryKeys = {
  lastEventAt: 'lastEventAt',
  lastEventId: 'lastEventId',
} as const

export const waiterReplayFallbackRule = 'restaurant-wide-when-acceptedBy-missing' as const

export const waiterReplayContract = {
  audience: 'notification-realtime',
  messageType: 'order_update',
  replayRoutingKey: 'order.status_changed',
  replayStatus: 'READY',
  ownerField: 'acceptedBy',
  scopedReplayAudience: 'accepting-waiter',
  fallbackAudience: waiterReplayFallbackRule,
  reconnectQueryKeys: waiterReplayReconnectQueryKeys,
  dedupeKey: 'eventId',
  staleReplayPolicy: 'drop-event-ids-already-seen-on-this-client',
} as const

export type WaiterReplayAudienceScope =
  | typeof waiterReplayContract.scopedReplayAudience
  | 'restaurant-wide'

type WaiterReplayEnvelope = {
  type?: unknown
  routingKey?: unknown
  data?: unknown
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

export const resolveWaiterReplayAudienceScope = (
  envelope: WaiterReplayEnvelope,
): WaiterReplayAudienceScope | null => {
  if (envelope.type !== waiterReplayContract.messageType) {
    return null
  }

  if (envelope.routingKey !== waiterReplayContract.replayRoutingKey) {
    return 'restaurant-wide'
  }

  if (!isRecord(envelope.data) || envelope.data.newStatus !== waiterReplayContract.replayStatus) {
    return 'restaurant-wide'
  }

  return isNonEmptyString(envelope.data[waiterReplayContract.ownerField])
    ? waiterReplayContract.scopedReplayAudience
    : 'restaurant-wide'
}

export const waiterReplayEventIdentity = (envelope: { eventId?: unknown } | null | undefined) =>
  isNonEmptyString(envelope?.eventId) ? envelope.eventId : null
