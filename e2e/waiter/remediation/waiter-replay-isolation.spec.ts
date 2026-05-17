import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  expect,
  request as playwrightRequest,
  test as base,
} from '@playwright/test'

import { notificationRealtimeWebSocketPath } from '../../../contracts/ws/active-role-handshake.contract'
import { KITCHEN_ENDPOINTS } from '../../../contracts/rest/kitchen.contract'
import { MANAGER_MENU_ENDPOINTS } from '../../../contracts/rest/manager-menu.contract'
import {
  MANAGER_RESTAURANT_ENDPOINTS,
  type ManagerServiceMode,
} from '../../../contracts/rest/manager-settings.contract'
import { MANAGER_TABLE_ENDPOINTS } from '../../../contracts/rest/manager-table.contract'
import type {
  GetMenuSuccessResponse,
  GetTableContextSuccessResponse,
} from '../../../contracts/rest/menu.contract'
import { WAITER_ORDERS_ENDPOINTS } from '../../../contracts/rest/waiter-orders.contract'
import { createOwnerStorageStateFixtures } from '../../owner-auth'
import {
  ensureAcceptedManagerRolePickerState,
  provisionAcceptedManagerRolePickerState,
} from '../../manager/accepted-manager-proof'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from '../../manager/sprint23-manager-proof-state'
import { readStoredAuthSession } from '../../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../../test-env.js'
import { buildNotificationRealtimeWebSocketHandshake } from '@/services/ws/active-role-handshake'
import {
  assertSprint24RemediationReplayReady,
  provisionAcceptedWaiterRolePickerState,
  restoreAcceptedWaiterRolePickerState,
  selectWaiterRole,
} from './accepted-waiter-proof'
import {
  ensureAcceptedChefRolePickerState,
  provisionAcceptedChefRolePickerState,
  restoreAcceptedChefRolePickerState,
  selectChefRole,
} from '../../kitchen/accepted-chef-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

type CreateOrderProbeResponse = {
  id: string
  serviceMode: ManagerServiceMode
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'PAID' | 'CANCELLED'
  tableId: string
  tableSessionId: string
}

type CreateTableSessionProbeResponse = {
  tableSession: {
    id: string
  }
}

type OrderUpdateEnvelope = {
  type?: string
  routingKey?: string
  eventId?: string
  occurredAt?: string
  restaurantId?: string
  data?: {
    orderId?: string
    newStatus?: string
    acceptedBy?: string
    tableNumber?: string
    [key: string]: unknown
  }
}

type SocketCapture = {
  close: () => Promise<void>
  readMessages: () => Promise<OrderUpdateEnvelope[]>
}

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return new URL(url).pathname.endsWith(endpoint)
}

function expectNonEmptyString(value: unknown, label: string): string {
  expect(typeof value, `${label} should be a string`).toBe('string')
  expect((value as string).trim(), `${label} should not be empty`).not.toBe('')
  return value as string
}

async function selectRole(page: Page, roleName: RegExp) {
  const roleOption = page.getByRole('radio', { name: roleName }).first()
  const roleCard = page.locator('label').filter({ has: roleOption }).first()
  const continueButton = page.getByRole('button', { name: /^continue$/i }).first()

  await expect(roleCard).toBeVisible()
  await roleCard.click()
  await expect(roleOption).toHaveAttribute('aria-checked', 'true')
  await continueButton.click()
}

async function restoreAcceptedManagerRolePickerState(
  browser: Browser,
): Promise<{ managerContext: BrowserContext; managerPage: Page }> {
  const deadline = Date.now() + 180_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const managerMetadata = readSprint23AcceptedManagerMetadata()

    if (!managerMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const managerContext = await browser.newContext({
      storageState: sprint23AcceptedManagerStorageStatePath,
    })
    const managerPage = await managerContext.newPage()

    try {
      await managerPage.goto('/role-picker')
      await expect(managerPage).toHaveURL(/\/role-picker$/)
      await expect(managerPage.getByRole('radio', { name: /CUSTOMER/i })).toBeVisible({
        timeout: 20_000,
      })
      await expect(managerPage.getByRole('radio', { name: /MANAGER/i })).toBeVisible({
        timeout: 20_000,
      })

      const managerSession = await readStoredAuthSession(managerPage)

      if (managerSession.user?.email !== managerMetadata.managerEmail) {
        throw new Error(
          `Accepted manager state belongs to ${managerSession.user?.email ?? 'unknown'} instead of ${managerMetadata.managerEmail}.`,
        )
      }

      if (managerSession.activeRole !== null) {
        throw new Error(
          'Accepted manager handoff should still be at role-picker without an active role.',
        )
      }

      return {
        managerContext,
        managerPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await managerContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Sprint 24 replay proof could not restore the accepted manager role-picker state within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

async function createApiContext(page: Page): Promise<APIRequestContext> {
  const session = await readStoredAuthSession(page)

  if (!session.activeRole) {
    throw new Error('Active-role session was not established before an authenticated API probe.')
  }

  return playwrightRequest.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
      Authorization: `Bearer ${session.tokenSet.accessToken}`,
      'X-Cauppo-Active-Role': session.activeRole.activeRoleSessionRef,
    },
    storageState: undefined,
  })
}

async function ensureWaiterServiceMode(managerApiContext: APIRequestContext) {
  const serviceModeResponse = await managerApiContext.get(
    `/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`,
  )
  expect(serviceModeResponse.status()).toBe(200)

  const serviceModeBody = (await serviceModeResponse.json()) as { serviceMode?: ManagerServiceMode }

  if (serviceModeBody.serviceMode === 'WAITER') {
    return
  }

  const updateServiceModeResponse = await managerApiContext.put(
    `/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`,
    {
      data: {
        serviceMode: 'WAITER',
      },
    },
  )

  expect(updateServiceModeResponse.status()).toBe(200)
}

async function ensureProofTable(managerApiContext: APIRequestContext) {
  const createdNumber = `Sprint 24 replay ${Date.now()}`
  const createResponse = await managerApiContext.post(`/api${MANAGER_TABLE_ENDPOINTS.tables}`, {
    data: {
      capacity: 4,
      location: 'Sprint 24 waiter replay proof',
      number: createdNumber,
    },
  })

  expect([200, 201]).toContain(createResponse.status())
  const createdBody = (await createResponse.json()) as Record<string, unknown>

  return {
    id: expectNonEmptyString(createdBody.id, 'Created proof table id'),
    number: createdNumber,
  }
}

async function ensureOrderableMenuItem(managerApiContext: APIRequestContext) {
  const createdCategoryResponse = await managerApiContext.post(
    `/api${MANAGER_MENU_ENDPOINTS.categories}`,
    {
      data: {
        name: `Sprint 24 replay menu proof ${Date.now()}`,
        sortOrder: 1,
      },
    },
  )
  expect([200, 201]).toContain(createdCategoryResponse.status())
  const createdCategoryBody = (await createdCategoryResponse.json()) as Record<string, unknown>
  const categoryId = expectNonEmptyString(createdCategoryBody.id, 'Created proof menu category id')

  const createdItemResponse = await managerApiContext.post(`/api${MANAGER_MENU_ENDPOINTS.items}`, {
    data: {
      categoryId,
      description: 'Compose-backed waiter replay proof item.',
      name: `Sprint 24 replay item proof ${Date.now()}`,
      price: 18.5,
    },
  })
  expect([200, 201]).toContain(createdItemResponse.status())
  const createdItemBody = (await createdItemResponse.json()) as Record<string, unknown>
  const itemId = expectNonEmptyString(createdItemBody.id, 'Created proof menu item id')

  const availabilityResponse = await managerApiContext.patch(
    `/api${MANAGER_MENU_ENDPOINTS.itemAvailability(itemId)}`,
    {
      data: {
        isAvailable: true,
      },
    },
  )
  expect(availabilityResponse.status()).toBe(200)
}

async function createOrderProbe(
  managerApiContext: APIRequestContext,
  customerPage: Page,
  customerApiContext: APIRequestContext,
  tableId: string,
) {
  const tableContextResponse = await customerApiContext.get(`/api/v1/tables/${tableId}/context`)
  expect(tableContextResponse.status()).toBe(200)

  const tableContextBody = (await tableContextResponse.json()) as GetTableContextSuccessResponse
  expect(tableContextBody.restaurant.serviceMode).toBe('WAITER')

  await customerPage.goto(`/table/${tableId}`)
  await expect.poll(() => new URL(customerPage.url()).pathname).toBe(`/table/${tableId}`)
  await expect(customerPage.getByRole('button', { name: /Start Shared Session/i })).toBeVisible({
    timeout: 20_000,
  })

  const createSessionResponse = await customerApiContext.post('/api/v1/customer/table-sessions', {
    data: {
      participationMode: 'SHARED_ORDER',
      tableId,
    },
  })
  const createSessionRawBody = await createSessionResponse.text()
  expect([200, 201]).toContain(createSessionResponse.status())
  const createSessionBody = JSON.parse(createSessionRawBody) as CreateTableSessionProbeResponse
  const tableSessionId = expectNonEmptyString(
    createSessionBody.tableSession?.id,
    'Created proof table session id',
  )

  const menuResponse = await customerApiContext.get(`/api/v1/menus/${tableContextBody.menuId}`)
  expect(menuResponse.status()).toBe(200)
  let menuBody = (await menuResponse.json()) as GetMenuSuccessResponse
  let firstAvailableItem = menuBody.categories
    .flatMap((category) => category.items)
    .find((item) => item.isAvailable)

  if (!firstAvailableItem) {
    await ensureOrderableMenuItem(managerApiContext)

    await expect
      .poll(
        async () => {
          const refreshedMenuResponse = await customerApiContext.get(
            `/api/v1/menus/${tableContextBody.menuId}`,
          )
          if (refreshedMenuResponse.status() !== 200) {
            return false
          }

          const refreshedMenuBody = (await refreshedMenuResponse.json()) as GetMenuSuccessResponse
          return refreshedMenuBody.categories
            .flatMap((category) => category.items)
            .some((item) => item.isAvailable)
        },
        { timeout: 20_000 },
      )
      .toBe(true)

    const refreshedMenuResponse = await customerApiContext.get(
      `/api/v1/menus/${tableContextBody.menuId}`,
    )
    expect(refreshedMenuResponse.status()).toBe(200)
    menuBody = (await refreshedMenuResponse.json()) as GetMenuSuccessResponse
    firstAvailableItem = menuBody.categories
      .flatMap((category) => category.items)
      .find((item) => item.isAvailable)
  }

  if (!firstAvailableItem) {
    throw new Error(`No available menu item was found for menu ${tableContextBody.menuId}.`)
  }

  const createOrderResponse = await customerApiContext.post('/api/v1/orders', {
    data: {
      items: [
        {
          menuItemId: firstAvailableItem.id,
          quantity: 1,
          selectedExtras: [],
        },
      ],
      participationMode: 'SHARED_ORDER',
      tableId,
      tableSessionId,
    },
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': `sprint24-replay-${tableId}-${Date.now()}`,
      'X-Trace-ID': `trace-sprint24-replay-${Date.now()}`,
    },
  })

  expect(createOrderResponse.status()).toBe(201)
  const createOrderBody = (await createOrderResponse.json()) as CreateOrderProbeResponse
  expect(createOrderBody.status).toBe('PENDING')
  expect(createOrderBody.tableId).toBe(tableId)
  expect(createOrderBody.tableSessionId).toBe(tableSessionId)

  return createOrderBody
}

function findOrderMessage(
  messages: OrderUpdateEnvelope[],
  predicate: (message: OrderUpdateEnvelope) => boolean,
) {
  return messages.find(predicate) ?? null
}

async function connectNotificationSocket(
  page: Page,
  reconnect?: { lastEventAt: string; lastEventId?: string },
): Promise<SocketCapture> {
  const session = await readStoredAuthSession(page)
  const wsUrl = process.env.FRONTEND_VITE_WS_URL

  if (!wsUrl) {
    throw new Error('FRONTEND_VITE_WS_URL must be set for the waiter replay certification spec.')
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

  const socketKey = `waiter-replay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  await page.evaluate(
    async ({ key, url, protocols }) => {
      const globalWindow = window as typeof window & {
        __cauppoReplaySockets?: Record<
          string,
          {
            socket: WebSocket
            messages: unknown[]
          }
        >
      }

      if (!globalWindow.__cauppoReplaySockets) {
        globalWindow.__cauppoReplaySockets = {}
      }

      const replaySockets = globalWindow.__cauppoReplaySockets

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
            globalWindow.__cauppoReplaySockets?.[key]?.messages.push(JSON.parse(event.data))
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
          __cauppoReplaySockets?: Record<string, { messages: unknown[] }>
        }

        const captured = globalWindow.__cauppoReplaySockets?.[key]?.messages ?? []
        return captured as OrderUpdateEnvelope[]
      }, socketKey),
    close: async () => {
      await page.evaluate(async (key) => {
        const globalWindow = window as typeof window & {
          __cauppoReplaySockets?: Record<
            string,
            {
              socket: WebSocket
              messages: unknown[]
            }
          >
        }

        const existing = globalWindow.__cauppoReplaySockets?.[key]

        if (!existing) {
          return
        }

        if (
          existing.socket.readyState === WebSocket.OPEN ||
          existing.socket.readyState === WebSocket.CONNECTING
        ) {
          await new Promise<void>((resolve) => {
            existing.socket.addEventListener('close', () => resolve(), { once: true })
            existing.socket.close(1000, 'certification-probe-complete')
          })
        }

        if (globalWindow.__cauppoReplaySockets) {
          delete globalWindow.__cauppoReplaySockets[key]
        }
      }, socketKey)
    },
  }
}

test('Sprint 24 remediation red phase: reconnect replay remains scoped to the accepting waiter on the compose-backed lane', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  await assertSprint24RemediationReplayReady()
  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)
  await ensureAcceptedChefRolePickerState(browser)

  const waiterOneProvision = await provisionAcceptedWaiterRolePickerState(
    browser,
    page,
    workerStorageState,
  )
  const { waiterContext: waiterOneContext, waiterPage: waiterOnePage } =
    await restoreAcceptedWaiterRolePickerState(browser)
  const waiterTwoProvision = await provisionAcceptedWaiterRolePickerState(
    browser,
    page,
    workerStorageState,
  )
  const { waiterContext: waiterTwoContext, waiterPage: waiterTwoPage } =
    await restoreAcceptedWaiterRolePickerState(browser)
  let chefRestore = null

  try {
    chefRestore = await restoreAcceptedChefRolePickerState(browser)
  } catch {
    await provisionAcceptedChefRolePickerState(browser)
    chefRestore = await restoreAcceptedChefRolePickerState(browser)
  }

  const { chefContext, chefPage } = chefRestore
  let managerRestore = null

  try {
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  } catch {
    await provisionAcceptedManagerRolePickerState(browser, page, workerStorageState)
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  }

  const { managerContext, managerPage } = managerRestore
  const { managerContext: customerContext, managerPage: customerPage } =
    await restoreAcceptedManagerRolePickerState(browser)

  let waiterOneSocket: SocketCapture | null = null
  let waiterTwoSocket: SocketCapture | null = null
  let managerApiContext: APIRequestContext | null = null
  let customerApiContext: APIRequestContext | null = null
  let waiterOneApiContext: APIRequestContext | null = null
  let chefApiContext: APIRequestContext | null = null

  try {
    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')
    managerApiContext = await createApiContext(managerPage)
    await ensureWaiterServiceMode(managerApiContext)

    const proofTable = await ensureProofTable(managerApiContext)

    await selectRole(customerPage, /CUSTOMER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(customerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('CUSTOMER')
    customerApiContext = await createApiContext(customerPage)

    await selectWaiterRole(waiterOnePage)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(waiterOnePage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('WAITER')
    waiterOneApiContext = await createApiContext(waiterOnePage)

    await selectWaiterRole(waiterTwoPage)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(waiterTwoPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('WAITER')

    await selectChefRole(chefPage)
    await expect
      .poll(
        async () => (await readStoredAuthSession(chefPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('CHEF')
    chefApiContext = await createApiContext(chefPage)

    waiterOneSocket = await connectNotificationSocket(waiterOnePage)
    waiterTwoSocket = await connectNotificationSocket(waiterTwoPage)

    const createdOrder = await createOrderProbe(
      managerApiContext,
      customerPage,
      customerApiContext,
      proofTable.id,
    )

    await expect
      .poll(
        async () =>
          findOrderMessage(
            (await waiterOneSocket?.readMessages()) ?? [],
            (message) =>
              message.routingKey === 'order.created' && message.data?.orderId === createdOrder.id,
          ),
        { timeout: 20_000 },
      )
      .not.toBeNull()

    const acceptOrderResponse = await waiterOneApiContext.post(
      `/api${WAITER_ORDERS_ENDPOINTS.accept(createdOrder.id)}`,
      { data: {} },
    )
    expect(acceptOrderResponse.status()).toBe(200)

    const acceptedMessage = await expect
      .poll(
        async () =>
          findOrderMessage(
            (await waiterOneSocket?.readMessages()) ?? [],
            (message) =>
              message.routingKey === 'order.status_changed' &&
              message.data?.orderId === createdOrder.id &&
              message.data?.newStatus === 'ACCEPTED',
          ),
        { timeout: 20_000 },
      )
      .not.toBeNull()

    const acceptedEnvelope = findOrderMessage(
      await waiterOneSocket.readMessages(),
      (message) =>
        message.routingKey === 'order.status_changed' &&
        message.data?.orderId === createdOrder.id &&
        message.data?.newStatus === 'ACCEPTED',
    )

    if (!acceptedEnvelope?.occurredAt || !acceptedEnvelope.eventId) {
      throw new Error('A reconnect cursor could not be derived from the accepted-order live event.')
    }

    await waiterOneSocket.close()

    const prepareOrderResponse = await chefApiContext.post(
      `/api${KITCHEN_ENDPOINTS.prepare(createdOrder.id)}`,
      { data: {} },
    )
    expect(prepareOrderResponse.status()).toBe(200)

    const readyOrderResponse = await chefApiContext.post(
      `/api${KITCHEN_ENDPOINTS.readyAction(createdOrder.id)}`,
      { data: {} },
    )
    expect(readyOrderResponse.status()).toBe(200)

    await new Promise((resolve) => {
      setTimeout(resolve, 3_000)
    })

    const leakedReadyMessage = findOrderMessage(
      await waiterTwoSocket.readMessages(),
      (message) =>
        message.routingKey === 'order.status_changed' &&
        message.data?.orderId === createdOrder.id &&
        message.data?.newStatus === 'READY',
    )

    expect(
      leakedReadyMessage,
      `A second waiter in the same restaurant must not receive a waiter-scoped ORDER_READY event for ${createdOrder.id}.`,
    ).toBeNull()

    const waiterOneReplaySocket = await connectNotificationSocket(waiterOnePage, {
      lastEventAt: acceptedEnvelope.occurredAt,
      lastEventId: acceptedEnvelope.eventId,
    })

    try {
      await expect
        .poll(
          async () =>
            findOrderMessage(
              await waiterOneReplaySocket.readMessages(),
              (message) =>
                message.routingKey === 'order.status_changed' &&
                message.data?.orderId === createdOrder.id &&
                message.data?.newStatus === 'READY',
            ),
          { timeout: 20_000 },
        )
        .not.toBeNull()
    } finally {
      await waiterOneReplaySocket.close()
    }

    void acceptedMessage
    expect(waiterOneProvision.metadata.restaurantId).toBe(waiterTwoProvision.metadata.restaurantId)
  } finally {
    if (waiterOneSocket) {
      await waiterOneSocket.close().catch(() => {})
    }
    if (waiterTwoSocket) {
      await waiterTwoSocket.close().catch(() => {})
    }
    if (managerApiContext) {
      await managerApiContext.dispose().catch(() => {})
    }
    if (customerApiContext) {
      await customerApiContext.dispose().catch(() => {})
    }
    if (waiterOneApiContext) {
      await waiterOneApiContext.dispose().catch(() => {})
    }
    if (chefApiContext) {
      await chefApiContext.dispose().catch(() => {})
    }
    await waiterOneContext.close().catch(() => {})
    await waiterTwoContext.close().catch(() => {})
    await chefContext.close().catch(() => {})
    await managerContext.close().catch(() => {})
    await customerContext.close().catch(() => {})
  }
})
