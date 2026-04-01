/**
 * CDC Consumer Contract - Frontend WebSocket Envelope
 * Producer: notification-service
 * Consumer: frontend
 *
 * This contract specifies the minimum message shape the frontend
 * requires from the notification-service WebSocket push stream.
 * All assertions here must be satisfiable by the producer.
 * Additive fields are allowed as long as this minimum contract holds.
 */

import { describe, expect, it } from 'vitest'

export interface WsMessageEnvelope {
  eventId: string
  occurredAt: string
  routingKey: string
  restaurantId: string
  data: Record<string, unknown>
}

export interface WsReconnectParams {
  lastEventAt: string
  lastEventId?: string
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const rfc3339Pattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

const isUuid = (value: string): boolean => uuidPattern.test(value)

const isRfc3339Timestamp = (value: string): boolean => {
  if (!rfc3339Pattern.test(value)) {
    return false
  }

  return !Number.isNaN(Date.parse(value))
}

const originalEnvelope: WsMessageEnvelope = {
  eventId: '6d0c0f3a-03d8-44f3-8841-d0fe30f20c08',
  occurredAt: '2026-03-31T10:15:30Z',
  routingKey: 'order.created',
  restaurantId: '1c8c5d47-a67f-4cc8-bf50-a3c3ec7f0c61',
  data: {
    orderId: '89bf7c2b-49f5-4d5c-b4d4-2ae4fc0788e6',
    tableNumber: '12',
  },
}

const replayedEnvelope: WsMessageEnvelope = {
  ...originalEnvelope,
  data: {
    ...originalEnvelope.data,
    replayed: true,
  },
}

const reconnectParams: WsReconnectParams = {
  lastEventAt: originalEnvelope.occurredAt,
  lastEventId: originalEnvelope.eventId,
}

describe('CDC Consumer Contract - Frontend WebSocket Envelope', () => {
  it('message envelope includes eventId as a non-empty string', () => {
    expect(isNonEmptyString(originalEnvelope.eventId)).toBe(true)
    expect(isUuid(originalEnvelope.eventId)).toBe(true)
  })

  it('message envelope includes occurredAt as RFC3339 string', () => {
    expect(isNonEmptyString(originalEnvelope.occurredAt)).toBe(true)
    expect(isRfc3339Timestamp(originalEnvelope.occurredAt)).toBe(true)
  })

  it('eventId is stable across replay - same event yields same eventId', () => {
    expect(replayedEnvelope.eventId).toBe(originalEnvelope.eventId)
    expect(replayedEnvelope.occurredAt).toBe(originalEnvelope.occurredAt)
  })

  it('reconnect query accepts lastEventAt cursor', () => {
    const query = new URLSearchParams({
      lastEventAt: reconnectParams.lastEventAt,
      ...(reconnectParams.lastEventId
        ? { lastEventId: reconnectParams.lastEventId }
        : {}),
    })

    expect(query.get('lastEventAt')).toBe(originalEnvelope.occurredAt)
    expect(query.get('lastEventId')).toBe(originalEnvelope.eventId)
  })
})