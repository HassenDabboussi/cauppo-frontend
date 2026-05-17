import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import {
  type ActiveRoleWebSocketAudienceContract,
  type ActiveRoleWebSocketHandshake,
  type ActiveRoleWebSocketHandshakeFailureCode,
  type ActiveRoleWebSocketReconnectCursor,
  activeRoleWebSocketBearerProtocolPrefix,
  activeRoleWebSocketProtocol,
  activeRoleWebSocketSessionProtocolPrefix,
  analyticsManagerLiveWebSocketHandshakeContract,
  analyticsManagerLiveWebSocketPath,
  notificationRealtimeWebSocketApprovedRoles,
  notificationRealtimeWebSocketHandshakeContract,
} from '../../../contracts/ws/active-role-handshake.contract'
import { activeRoleRecoveryState } from '@/lib/auth-recovery'
import { isActiveRoleWebSocketAuthFailureEnvelope } from '@/lib/active-role-websocket-proof'
import { analyticsApi, managerOverviewTag } from '@/services/api/analytics-api'
import {
  buildAnalyticsManagerLiveWebSocketHandshake,
  buildNotificationRealtimeWebSocketHandshake,
} from '@/services/ws/active-role-handshake'
import {
  mergeManagerOverviewWithLiveMessage,
  parseManagerAnalyticsLiveMessage,
} from '@/services/ws/manager-analytics-live'
import {
  createCashierNotificationState,
  createCashierRealtimeRefreshTags,
  handleCashierNotification,
} from '@/services/ws/cashier-notifications'
import {
  createWaiterNotificationState,
  handleWaiterNotification,
} from '@/services/ws/waiter-notifications'
import { handleKitchenNotification } from '@/services/ws/kitchen-notifications'
import {
  createCustomerNotificationState,
  handleCustomerNotification,
} from '@/services/ws/customer-notifications'
import { baseApi } from '@/services/api/base-api'
import { waiterOrderTags } from '@/services/api/waiter-api'
import { clearActiveRole, setRecoveryState } from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'

type LaneBLiveWebSocketConnectPlan = {
  mode: 'connect'
  contract: ActiveRoleWebSocketAudienceContract
  handshake: ActiveRoleWebSocketHandshake
}

type LaneBLiveWebSocketIdlePlan = {
  mode: 'idle'
  contract: ActiveRoleWebSocketAudienceContract
}

type LaneBLiveWebSocketStopPlan = {
  mode: 'stop'
  contract: ActiveRoleWebSocketAudienceContract
  failureCode: ActiveRoleWebSocketHandshakeFailureCode
  reconnectPolicy: string
  retryable: boolean
}

export type LaneBLiveWebSocketTargetPlan =
  | LaneBLiveWebSocketConnectPlan
  | LaneBLiveWebSocketIdlePlan
  | LaneBLiveWebSocketStopPlan

export type LaneBLiveWebSocketPlan = {
  analytics: LaneBLiveWebSocketTargetPlan
  notification: LaneBLiveWebSocketTargetPlan
}

type ActiveRoleLiveWebSocketControllerProps = Record<string, never>

type ActiveRoleLiveSessionSnapshot = {
  accessToken: string | null
  activeRoleSessionRef: string | null
}

type BaseApiInvalidateTagsInput = Parameters<typeof baseApi.util.invalidateTags>[0]

const notificationApprovedRoleSet = new Set(notificationRealtimeWebSocketApprovedRoles)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0

const isManagerRoute = (pathname: string) =>
  pathname === '/manager' || pathname.startsWith('/manager/')

const resolveScopedWebSocketUrl = (
  baseUrl: string | null | undefined,
  path: string,
): string | null => {
  const normalizedBaseUrl = baseUrl?.trim()

  if (!normalizedBaseUrl) {
    return null
  }

  const url = new URL(normalizedBaseUrl)
  url.pathname = path
  url.search = ''
  url.hash = ''

  return url.toString()
}

const hasApprovedActiveRoleCarrier = (protocols: readonly string[]): boolean => {
  if (protocols.length !== 3) {
    return false
  }

  const [protocol, bearerCarrier, activeRoleCarrier] = protocols

  return (
    protocol === activeRoleWebSocketProtocol &&
    bearerCarrier.startsWith(activeRoleWebSocketBearerProtocolPrefix) &&
    activeRoleCarrier.startsWith(activeRoleWebSocketSessionProtocolPrefix)
  )
}

const hasNonEmptyActiveRoleSessionCarrier = (protocols: readonly string[]): boolean => {
  const activeRoleCarrier = protocols[2]

  return (
    typeof activeRoleCarrier === 'string' &&
    activeRoleCarrier.length > activeRoleWebSocketSessionProtocolPrefix.length
  )
}

const hasNonEmptyBearerCarrier = (protocols: readonly string[]): boolean => {
  const bearerCarrier = protocols[1]

  return (
    typeof bearerCarrier === 'string' &&
    bearerCarrier.length > activeRoleWebSocketBearerProtocolPrefix.length
  )
}

const toIdlePlan = (contract: ActiveRoleWebSocketAudienceContract): LaneBLiveWebSocketIdlePlan => ({
  mode: 'idle',
  contract,
})

const toStopPlan = (
  contract: ActiveRoleWebSocketAudienceContract,
  result: {
    failureCode: ActiveRoleWebSocketHandshakeFailureCode
    reconnectPolicy: string
    retryable: boolean
  },
): LaneBLiveWebSocketStopPlan => ({
  mode: 'stop',
  contract,
  failureCode: result.failureCode,
  reconnectPolicy: result.reconnectPolicy,
  retryable: result.retryable,
})

const toConnectPlan = (
  contract: ActiveRoleWebSocketAudienceContract,
  handshake: ActiveRoleWebSocketHandshake,
): LaneBLiveWebSocketConnectPlan => ({
  mode: 'connect',
  contract,
  handshake,
})

const resolveReconnectCursor = (value: unknown): ActiveRoleWebSocketReconnectCursor | null => {
  if (!isRecord(value) || !isNonEmptyString(value.occurredAt)) {
    return null
  }

  if (isNonEmptyString(value.eventId)) {
    return {
      lastEventAt: value.occurredAt,
      lastEventId: value.eventId,
    }
  }

  return {
    lastEventAt: value.occurredAt,
  }
}

const parseSocketMessage = (payload: unknown) => {
  if (typeof payload !== 'string') {
    return null
  }

  try {
    return JSON.parse(payload) as unknown
  } catch {
    return null
  }
}

const closeSocket = (socket: WebSocket | null, reason: string) => {
  if (!socket) {
    return
  }

  if (socket.readyState === WebSocket.CONNECTING || socket.readyState === WebSocket.OPEN) {
    socket.close(1000, reason)
  }
}

const isSocketAuthFailureForCurrentSession = (
  expected: ActiveRoleLiveSessionSnapshot,
  current: ActiveRoleLiveSessionSnapshot,
) =>
  Boolean(expected.accessToken && expected.activeRoleSessionRef) &&
  current.accessToken === expected.accessToken &&
  current.activeRoleSessionRef === expected.activeRoleSessionRef

export const resolveLaneBLiveWebSocketPlan = (input: {
  pathname: string
  role: string | null | undefined
  accessToken: string | null | undefined
  activeRoleSessionRef: string | null | undefined
  notificationWsUrl: string | null | undefined
  analyticsWsUrl: string | null | undefined
  reconnect?: {
    notification?: ActiveRoleWebSocketReconnectCursor | null
    analytics?: ActiveRoleWebSocketReconnectCursor | null
  }
}): LaneBLiveWebSocketPlan => {
  const notificationUrl = resolveScopedWebSocketUrl(
    input.notificationWsUrl,
    notificationRealtimeWebSocketHandshakeContract.path,
  )
  const analyticsUrl = resolveScopedWebSocketUrl(
    input.analyticsWsUrl,
    analyticsManagerLiveWebSocketPath,
  )

  let notification: LaneBLiveWebSocketTargetPlan = toIdlePlan(
    notificationRealtimeWebSocketHandshakeContract,
  )

  if (input.role && notificationApprovedRoleSet.has(input.role as never) && notificationUrl) {
    const notificationResult = buildNotificationRealtimeWebSocketHandshake({
      wsUrl: notificationUrl,
      accessToken: input.accessToken,
      activeRoleSessionRef: input.activeRoleSessionRef,
      role: input.role as never,
      reconnect: input.reconnect?.notification,
    })

    if (notificationResult.allowed) {
      notification =
        hasApprovedActiveRoleCarrier(notificationResult.handshake.protocols) &&
        hasNonEmptyBearerCarrier(notificationResult.handshake.protocols) &&
        hasNonEmptyActiveRoleSessionCarrier(notificationResult.handshake.protocols)
          ? toConnectPlan(
              notificationRealtimeWebSocketHandshakeContract,
              notificationResult.handshake,
            )
          : toStopPlan(notificationRealtimeWebSocketHandshakeContract, {
              failureCode: 'WEBSOCKET_AUTH_MISMATCH',
              reconnectPolicy: 'refresh-active-role',
              retryable: false,
            })
    } else {
      notification = toStopPlan(notificationRealtimeWebSocketHandshakeContract, notificationResult)
    }
  }

  let analytics: LaneBLiveWebSocketTargetPlan = toIdlePlan(
    analyticsManagerLiveWebSocketHandshakeContract,
  )

  if (input.role === 'MANAGER' && isManagerRoute(input.pathname) && analyticsUrl) {
    const analyticsResult = buildAnalyticsManagerLiveWebSocketHandshake({
      wsUrl: analyticsUrl,
      accessToken: input.accessToken,
      activeRoleSessionRef: input.activeRoleSessionRef,
      role: input.role,
      reconnect: input.reconnect?.analytics,
    })

    if (analyticsResult.allowed) {
      analytics =
        hasApprovedActiveRoleCarrier(analyticsResult.handshake.protocols) &&
        hasNonEmptyBearerCarrier(analyticsResult.handshake.protocols) &&
        hasNonEmptyActiveRoleSessionCarrier(analyticsResult.handshake.protocols)
          ? toConnectPlan(analyticsManagerLiveWebSocketHandshakeContract, analyticsResult.handshake)
          : toStopPlan(analyticsManagerLiveWebSocketHandshakeContract, {
              failureCode: 'WEBSOCKET_AUTH_MISMATCH',
              reconnectPolicy: 'refresh-active-role',
              retryable: false,
            })
    } else {
      analytics = toStopPlan(analyticsManagerLiveWebSocketHandshakeContract, analyticsResult)
    }
  }

  return {
    analytics,
    notification,
  }
}

export function ActiveRoleLiveWebSocketController(_props: ActiveRoleLiveWebSocketControllerProps) {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const pathnameRef = useRef(location.pathname)
  pathnameRef.current = location.pathname
  const { accessToken, activeRole, isRoleReady } = useAuthSession()
  const analyticsSocketRef = useRef<WebSocket | null>(null)
  const notificationSocketRef = useRef<WebSocket | null>(null)
  const analyticsReconnectRef = useRef<ActiveRoleWebSocketReconnectCursor | null>(null)
  const notificationReconnectRef = useRef<ActiveRoleWebSocketReconnectCursor | null>(null)
  const cashierNotificationStateRef = useRef(createCashierNotificationState())
  const customerNotificationStateRef = useRef(createCustomerNotificationState())
  const waiterNotificationStateRef = useRef(createWaiterNotificationState())
  const notificationConnectionCountRef = useRef(0)
  const liveSessionRef = useRef<ActiveRoleLiveSessionSnapshot>({
    accessToken: null,
    activeRoleSessionRef: null,
  })
  const [analyticsReconnectRevision, setAnalyticsReconnectRevision] = useState(0)
  const [notificationReconnectRevision, setNotificationReconnectRevision] = useState(0)
  const activeRoleSessionRef = isRoleReady ? (activeRole?.activeRoleSessionRef ?? null) : null
  const selectedRole = isRoleReady ? (activeRole?.selectedRole.role ?? null) : null

  const notificationReconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const analyticsReconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const notificationReconnectDelayRef = useRef(1000)
  const analyticsReconnectDelayRef = useRef(1000)
  const analyticsReconnectCursor = analyticsReconnectRef.current
  const notificationReconnectCursor = notificationReconnectRef.current

  liveSessionRef.current = {
    accessToken,
    activeRoleSessionRef,
  }

  const invalidateBaseApiTags = useCallback(
    (tags: BaseApiInvalidateTagsInput) => {
      dispatch(baseApi.util.invalidateTags(tags))
    },
    [dispatch],
  )

  useEffect(() => {
    const notificationStateResetKey = `${activeRoleSessionRef ?? 'none'}:${selectedRole ?? 'none'}`

    cashierNotificationStateRef.current = createCashierNotificationState()
    customerNotificationStateRef.current = createCustomerNotificationState()
    waiterNotificationStateRef.current = createWaiterNotificationState()
    notificationConnectionCountRef.current = notificationStateResetKey ? 0 : 0
  }, [activeRoleSessionRef, selectedRole])

  const plan = useMemo(() => {
    // Reconnect revisions intentionally invalidate this memo so close timers rebuild a socket with the latest cursor refs.
    void analyticsReconnectRevision
    void notificationReconnectRevision

    return resolveLaneBLiveWebSocketPlan({
      pathname: pathnameRef.current,
      role: selectedRole,
      accessToken,
      activeRoleSessionRef,
      analyticsWsUrl: import.meta.env.VITE_ANALYTICS_WS_URL,
      notificationWsUrl: import.meta.env.VITE_WS_URL,
      reconnect: {
        analytics: analyticsReconnectCursor,
        notification: notificationReconnectCursor,
      },
    })
  }, [
    selectedRole,
    accessToken,
    activeRoleSessionRef,
    analyticsReconnectRevision,
    analyticsReconnectCursor,
    notificationReconnectRevision,
    notificationReconnectCursor,
  ])

  useEffect(() => {
    if (plan.notification.mode !== 'connect') {
      closeSocket(
        notificationSocketRef.current,
        plan.notification.mode === 'stop' ? plan.notification.failureCode : 'notification-idle',
      )
      notificationSocketRef.current = null
      return
    }

    if (
      !hasApprovedActiveRoleCarrier(plan.notification.handshake.protocols) ||
      !hasNonEmptyBearerCarrier(plan.notification.handshake.protocols) ||
      !hasNonEmptyActiveRoleSessionCarrier(plan.notification.handshake.protocols)
    ) {
      notificationSocketRef.current = null
      return
    }

    const socket = new WebSocket(plan.notification.handshake.url, [
      ...plan.notification.handshake.protocols,
    ])
    notificationSocketRef.current = socket
    const socketSessionSnapshot: ActiveRoleLiveSessionSnapshot = {
      accessToken,
      activeRoleSessionRef,
    }
    let disposed = false

    socket.addEventListener('open', () => {
      const isReconnect = notificationConnectionCountRef.current > 0
      notificationConnectionCountRef.current += 1
      notificationReconnectDelayRef.current = 1000

      if (isReconnect && isRoleReady && selectedRole === 'CASHIER') {
        // Reconnect must force authoritative convergence even when replay delivery is degraded.
        invalidateBaseApiTags(createCashierRealtimeRefreshTags())
      }
    })

    socket.addEventListener('message', (event) => {
      const parsedMessage = parseSocketMessage(event.data)

      if (!parsedMessage) {
        return
      }

      if (isActiveRoleWebSocketAuthFailureEnvelope(parsedMessage)) {
        closeSocket(socket, parsedMessage.code)

        if (
          parsedMessage.code === 'WEBSOCKET_AUTH_MISMATCH' ||
          parsedMessage.code === 'WEBSOCKET_AUTH_MISSING' ||
          parsedMessage.code === 'WEBSOCKET_SESSION_REVOKED'
        ) {
          if (
            !isSocketAuthFailureForCurrentSession(socketSessionSnapshot, liveSessionRef.current)
          ) {
            return
          }

          closeSocket(analyticsSocketRef.current, parsedMessage.code)
          dispatch(clearActiveRole())
          dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
        }

        return
      }

      const reconnectCursor = resolveReconnectCursor(parsedMessage)

      if (reconnectCursor) {
        notificationReconnectRef.current = reconnectCursor
      }

      if (isRoleReady && selectedRole === 'WAITER') {
        handleWaiterNotification(
          parsedMessage,
          (tags) => {
            invalidateBaseApiTags(tags)
          },
          waiterNotificationStateRef.current,
        )
      }

      if (isRoleReady && selectedRole === 'CHEF') {
        handleKitchenNotification(parsedMessage, (tags) => {
          invalidateBaseApiTags(tags)
        })
      }

      if (isRoleReady && selectedRole === 'CASHIER') {
        handleCashierNotification(
          parsedMessage,
          (tags) => {
            invalidateBaseApiTags(tags)
          },
          cashierNotificationStateRef.current,
        )
      }

      if (isRoleReady && selectedRole === 'CUSTOMER') {
        handleCustomerNotification(
          parsedMessage,
          (tags) => {
            invalidateBaseApiTags(tags)
          },
          customerNotificationStateRef.current,
        )
      }
    })

    socket.addEventListener('close', () => {
      if (disposed || notificationSocketRef.current !== socket) {
        return
      }

      notificationSocketRef.current = null

      const delay = notificationReconnectDelayRef.current
      notificationReconnectDelayRef.current = Math.min(delay * 2, 30000)

      notificationReconnectTimeoutRef.current = setTimeout(() => {
        startTransition(() => {
          setNotificationReconnectRevision((revision) => revision + 1)
        })
      }, delay)
    })

    return () => {
      disposed = true
      if (notificationReconnectTimeoutRef.current) {
        clearTimeout(notificationReconnectTimeoutRef.current)
        notificationReconnectTimeoutRef.current = null
      }
      if (notificationSocketRef.current === socket) {
        notificationSocketRef.current = null
      }
      closeSocket(socket, 'notification-cleanup')
    }
  }, [
    accessToken,
    activeRoleSessionRef,
    dispatch,
    invalidateBaseApiTags,
    isRoleReady,
    plan.notification,
    selectedRole,
  ])

  useEffect(() => {
    if (plan.analytics.mode !== 'connect') {
      closeSocket(
        analyticsSocketRef.current,
        plan.analytics.mode === 'stop' ? plan.analytics.failureCode : 'analytics-idle',
      )
      analyticsSocketRef.current = null
      return
    }

    if (
      !hasApprovedActiveRoleCarrier(plan.analytics.handshake.protocols) ||
      !hasNonEmptyBearerCarrier(plan.analytics.handshake.protocols) ||
      !hasNonEmptyActiveRoleSessionCarrier(plan.analytics.handshake.protocols)
    ) {
      analyticsSocketRef.current = null
      return
    }

    const socket = new WebSocket(plan.analytics.handshake.url, [
      ...plan.analytics.handshake.protocols,
    ])
    analyticsSocketRef.current = socket
    const socketSessionSnapshot: ActiveRoleLiveSessionSnapshot = {
      accessToken,
      activeRoleSessionRef,
    }
    let disposed = false

    socket.addEventListener('open', () => {
      analyticsReconnectDelayRef.current = 1000
    })

    socket.addEventListener('message', (event) => {
      const parsedMessage = parseSocketMessage(event.data)

      if (!parsedMessage) {
        return
      }

      if (isActiveRoleWebSocketAuthFailureEnvelope(parsedMessage)) {
        closeSocket(socket, parsedMessage.code)

        if (
          parsedMessage.code === 'WEBSOCKET_AUTH_MISMATCH' ||
          parsedMessage.code === 'WEBSOCKET_AUTH_MISSING' ||
          parsedMessage.code === 'WEBSOCKET_SESSION_REVOKED'
        ) {
          if (
            !isSocketAuthFailureForCurrentSession(socketSessionSnapshot, liveSessionRef.current)
          ) {
            return
          }

          closeSocket(notificationSocketRef.current, parsedMessage.code)
          dispatch(clearActiveRole())
          dispatch(setRecoveryState({ recovery: activeRoleRecoveryState() }))
        }

        return
      }

      const reconnectCursor = resolveReconnectCursor(parsedMessage)

      if (reconnectCursor) {
        analyticsReconnectRef.current = reconnectCursor
      }

      const liveMessage = parseManagerAnalyticsLiveMessage(parsedMessage)

      if (!liveMessage) {
        return
      }

      dispatch(
        analyticsApi.util.updateQueryData('getManagerOverview', undefined, (draft) =>
          mergeManagerOverviewWithLiveMessage(draft, liveMessage),
        ),
      )
    })

    socket.addEventListener('close', () => {
      if (disposed || analyticsSocketRef.current !== socket) {
        return
      }

      analyticsSocketRef.current = null
      dispatch(analyticsApi.util.invalidateTags([managerOverviewTag]))

      const delay = analyticsReconnectDelayRef.current
      analyticsReconnectDelayRef.current = Math.min(delay * 2, 30000)

      analyticsReconnectTimeoutRef.current = setTimeout(() => {
        startTransition(() => {
          setAnalyticsReconnectRevision((revision) => revision + 1)
        })
      }, delay)
    })

    return () => {
      disposed = true
      if (analyticsReconnectTimeoutRef.current) {
        clearTimeout(analyticsReconnectTimeoutRef.current)
        analyticsReconnectTimeoutRef.current = null
      }
      if (analyticsSocketRef.current === socket) {
        analyticsSocketRef.current = null
      }
      closeSocket(socket, 'analytics-cleanup')
    }
  }, [accessToken, activeRoleSessionRef, dispatch, plan.analytics])

  return null
}
