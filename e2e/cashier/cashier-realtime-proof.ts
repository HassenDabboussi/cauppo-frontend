import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page } from '@playwright/test'

import { notificationRealtimeWebSocketPath } from '../../contracts/ws/active-role-handshake.contract'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { buildNotificationRealtimeWebSocketHandshake } from '@/services/ws/active-role-handshake'

const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(currentDirectory, '..', '..', '..')
const defaultReadinessPath = path.resolve(repoRoot, 'tmp-sprint26-cashier-lane-readiness.json')

export type OrderUpdateEnvelope = {
  type?: string
  routingKey?: string
  eventId?: string
  occurredAt?: string
  restaurantId?: string
  data?: {
    orderId?: string
    newStatus?: string
    paidBy?: string
    [key: string]: unknown
  }
}

export type SocketCapture = {
  close: () => Promise<void>
  readMessages: () => Promise<OrderUpdateEnvelope[]>
}

export type Sprint26CashierLaneReadiness = {
  generatedAt: string
  command: string
  executionMode: string
  lane: string
  check: string
  notificationHealth?: {
    status?: string
    checks?: {
      rabbitmq?: string
      redis?: string
      replaySafe?: string
    }
  }
  replaySafe: boolean
  rabbitmqReady: boolean
  redisReady: boolean
  evidenceFilePath: string
}

export function readSprint26CashierLaneReadiness(): Sprint26CashierLaneReadiness {
  const readinessPath =
    process.env.CAUPPO_PLAYWRIGHT_SPRINT26_CASHIER_READINESS_FILE || defaultReadinessPath

  if (!fs.existsSync(readinessPath)) {
    throw new Error(
      `Expected Sprint 26 cashier readiness evidence before realtime proofs run. Checked ${readinessPath}.`,
    )
  }

  return JSON.parse(fs.readFileSync(readinessPath, 'utf8')) as Sprint26CashierLaneReadiness
}

export function findOrderMessage(
  messages: OrderUpdateEnvelope[],
  predicate: (message: OrderUpdateEnvelope) => boolean,
) {
  return messages.find(predicate) ?? null
}

export async function connectNotificationSocket(
  page: Page,
  reconnect?: { lastEventAt: string; lastEventId?: string },
): Promise<SocketCapture> {
  const session = await readStoredAuthSession(page)
  const wsUrl = process.env.FRONTEND_VITE_WS_URL

  if (!wsUrl) {
    throw new Error('FRONTEND_VITE_WS_URL must be set for the Sprint 26 cashier realtime proofs.')
  }

  const handshakeResult = buildNotificationRealtimeWebSocketHandshake({
    wsUrl,
    accessToken: session.tokenSet.accessToken,
    activeRoleSessionRef: session.activeRole?.activeRoleSessionRef,
    role: session.activeRole?.selectedRole.role,
    reconnect,
  })

  expect(handshakeResult.allowed).toBe(true)

  if (!handshakeResult.allowed) {
    throw new Error(`Notification websocket handshake was rejected: ${handshakeResult.failureCode}`)
  }

  expect(new URL(handshakeResult.handshake.url).pathname).toBe(notificationRealtimeWebSocketPath)

  const socketKey = `cashier-realtime-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  await page.evaluate(
    async ({ key, url, protocols }) => {
      const globalWindow = window as typeof window & {
        __cauppoCashierReplaySockets?: Record<
          string,
          {
            socket: WebSocket
            messages: unknown[]
          }
        >
      }

      globalWindow.__cauppoCashierReplaySockets ??= {}
      const replaySockets = globalWindow.__cauppoCashierReplaySockets

      await new Promise<void>((resolve, reject) => {
        const socket = new WebSocket(url, protocols)
        const timeout = window.setTimeout(() => {
          socket.close(1000, 'open-timeout')
          reject(new Error('Timed out while opening the notification websocket.'))
        }, 20_000)

        replaySockets[key] = {
          socket,
          messages: [],
        }

        socket.addEventListener(
          'open',
          () => {
            window.clearTimeout(timeout)
            resolve()
          },
          { once: true },
        )

        socket.addEventListener(
          'error',
          () => {
            window.clearTimeout(timeout)
            reject(new Error('Notification websocket failed before opening.'))
          },
          { once: true },
        )

        socket.addEventListener('message', (event) => {
          if (typeof event.data !== 'string') {
            return
          }

          try {
            globalWindow.__cauppoCashierReplaySockets?.[key]?.messages.push(JSON.parse(event.data))
          } catch {
            // ignore non-JSON payloads for this certification probe
          }
        })
      })
    },
    {
      key: socketKey,
      url: handshakeResult.handshake.url,
      protocols: [...handshakeResult.handshake.protocols],
    },
  )

  return {
    readMessages: async () =>
      page.evaluate((key) => {
        const globalWindow = window as typeof window & {
          __cauppoCashierReplaySockets?: Record<string, { messages: unknown[] }>
        }

        const captured = globalWindow.__cauppoCashierReplaySockets?.[key]?.messages ?? []
        return captured as OrderUpdateEnvelope[]
      }, socketKey),
    close: async () => {
      await page.evaluate(async (key) => {
        const globalWindow = window as typeof window & {
          __cauppoCashierReplaySockets?: Record<
            string,
            {
              socket: WebSocket
              messages: unknown[]
            }
          >
        }

        const existing = globalWindow.__cauppoCashierReplaySockets?.[key]

        if (!existing) {
          return
        }

        if (
          existing.socket.readyState === WebSocket.OPEN ||
          existing.socket.readyState === WebSocket.CONNECTING
        ) {
          await new Promise<void>((resolve) => {
            existing.socket.addEventListener('close', () => resolve(), { once: true })
            existing.socket.close(1000, 'cashier-certification-probe-complete')
          })
        }

        if (globalWindow.__cauppoCashierReplaySockets) {
          delete globalWindow.__cauppoCashierReplaySockets[key]
        }
      }, socketKey)
    },
  }
}
