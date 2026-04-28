import { describe, expect, it } from 'vitest'

import {
  resolveLaneBLiveWebSocketPlan,
} from '@/features/auth/active-role-live-websocket-controller'

describe('lane B live websocket activation planning', () => {
  it('activates both manager analytics live and notification /v1/ws for approved manager sessions on manager routes', () => {
    const plan = resolveLaneBLiveWebSocketPlan({
      pathname: '/manager/overview',
      role: 'MANAGER',
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-manager',
      analyticsWsUrl: 'wss://analytics.cauppo.app/socket?legacy=1',
      notificationWsUrl: 'wss://notifications.cauppo.app/socket?legacy=1',
    })

    expect(plan.notification.mode).toBe('connect')
    expect(plan.analytics.mode).toBe('connect')

    if (plan.notification.mode !== 'connect' || plan.analytics.mode !== 'connect') {
      throw new Error('Expected manager live websocket plan to connect both approved sockets.')
    }

    expect(new URL(plan.notification.handshake.url).pathname).toBe('/v1/ws')
    expect(new URL(plan.analytics.handshake.url).pathname).toBe('/v1/manager/analytics/live')
    expect(plan.notification.handshake.protocols).toHaveLength(3)
    expect(plan.analytics.handshake.protocols).toHaveLength(3)
    expect(new URL(plan.notification.handshake.url).searchParams.has('token')).toBe(false)
    expect(new URL(plan.analytics.handshake.url).searchParams.has('accessToken')).toBe(false)
  })

  it('keeps owner sessions idle so owner realtime scope is not widened into analytics or notifications', () => {
    const plan = resolveLaneBLiveWebSocketPlan({
      pathname: '/owner/analytics',
      role: 'OWNER',
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-owner',
      analyticsWsUrl: 'wss://analytics.cauppo.app/socket',
      notificationWsUrl: 'wss://notifications.cauppo.app/socket',
    })

    expect(plan.notification).toMatchObject({ mode: 'idle' })
    expect(plan.analytics).toMatchObject({ mode: 'idle' })
  })

  it('keeps notification live available for approved staff roles without widening analytics beyond manager routes', () => {
    const plan = resolveLaneBLiveWebSocketPlan({
      pathname: '/kitchen/queue',
      role: 'CHEF',
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-chef',
      analyticsWsUrl: 'wss://analytics.cauppo.app/socket',
      notificationWsUrl: 'wss://notifications.cauppo.app/socket',
    })

    expect(plan.notification.mode).toBe('connect')
    expect(plan.analytics).toMatchObject({ mode: 'idle' })
  })

  it('returns idle plans when live websocket URLs are unavailable instead of using retired disablement semantics', () => {
    const plan = resolveLaneBLiveWebSocketPlan({
      pathname: '/manager/overview',
      role: 'MANAGER',
      accessToken: 'header.payload.signature',
      activeRoleSessionRef: 'active-role-session-ref-manager',
      analyticsWsUrl: null,
      notificationWsUrl: null,
    })

    expect(plan.notification).toMatchObject({ mode: 'idle' })
    expect(plan.analytics).toMatchObject({ mode: 'idle' })
  })
})