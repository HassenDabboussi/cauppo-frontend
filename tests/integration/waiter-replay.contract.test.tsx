import { describe, expect, it } from 'vitest'

import {
  resolveWaiterReplayAudienceScope,
  waiterReplayContract,
  waiterReplayEventIdentity,
  waiterReplayFallbackRule,
  waiterReplayReconnectQueryKeys,
} from '@/contracts/ws/waiter-replay.contract'

describe('CDC Consumer Contract - Waiter reconnect replay', () => {
  it('uses the websocket reconnect cursor query keys without moving auth into the URL', () => {
    const query = new URLSearchParams({
      [waiterReplayReconnectQueryKeys.lastEventAt]: '2026-05-04T10:00:00Z',
      [waiterReplayReconnectQueryKeys.lastEventId]: 'evt-ready-1',
    })

    expect(query.get('lastEventAt')).toBe('2026-05-04T10:00:00Z')
    expect(query.get('lastEventId')).toBe('evt-ready-1')
  })

  it('scopes READY replay to the accepting waiter when acceptedBy is present', () => {
    expect(
      resolveWaiterReplayAudienceScope({
        type: 'order_update',
        routingKey: 'order.status_changed',
        data: {
          newStatus: 'READY',
          acceptedBy: 'waiter-7',
        },
      }),
    ).toBe(waiterReplayContract.scopedReplayAudience)
  })

  it('falls back to restaurant-wide replay when READY ownership is unavailable', () => {
    expect(
      resolveWaiterReplayAudienceScope({
        type: 'order_update',
        routingKey: 'order.status_changed',
        data: {
          newStatus: 'READY',
        },
      }),
    ).toBe('restaurant-wide')
    expect(waiterReplayContract.fallbackAudience).toBe(waiterReplayFallbackRule)
  })

  it('dedupes waiter replay on stable event identity', () => {
    const originalEventId = waiterReplayEventIdentity({ eventId: 'evt-ready-1' })
    const replayedEventId = waiterReplayEventIdentity({ eventId: 'evt-ready-1' })

    expect(originalEventId).toBe('evt-ready-1')
    expect(replayedEventId).toBe(originalEventId)
    expect(waiterReplayContract.dedupeKey).toBe('eventId')
  })
})
