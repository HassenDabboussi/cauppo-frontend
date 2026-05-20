import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  expect,
  request as playwrightRequest,
  test as base,
} from '@playwright/test'

import { KITCHEN_ENDPOINTS } from '../../../contracts/rest/kitchen.contract'
import { MANAGER_MENU_ENDPOINTS } from '../../../contracts/rest/manager-menu.contract'
import {
  MANAGER_RESTAURANT_ENDPOINTS,
  type ManagerServiceMode,
} from '../../../contracts/rest/manager-settings.contract'
import { MANAGER_TABLE_ENDPOINTS } from '../../../contracts/rest/manager-table.contract'
import type { GetTableContextSuccessResponse } from '../../../contracts/rest/menu.contract'
import {
  type WaiterOrdersResponse,
  type WaiterServeOrderResponse,
  WAITER_ORDERS_ENDPOINTS,
} from '../../../contracts/rest/waiter-orders.contract'
import { createOwnerStorageStateFixtures } from '../../owner-auth'
import {
  ensureAcceptedChefRolePickerState,
  provisionAcceptedChefRolePickerState,
  restoreAcceptedChefRolePickerState,
  selectChefRole,
} from '../../kitchen/accepted-chef-proof'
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
import {
  assertSprint24RemediationReplayReady,
  provisionAcceptedWaiterRolePickerState,
  restoreAcceptedWaiterRolePickerState,
  selectWaiterRole,
} from './accepted-waiter-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

type CreatedProofTable = {
  id: string
  number: string
}

type CreatedMenuProof = {
  itemId: string
  itemName: string
  price: number
}

type CreateTableSessionProbeResponse = {
  tableSession: {
    id: string
  }
}

type CreateOrderProbeResponse = {
  id: string
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'PAID' | 'CANCELLED'
  tableId: string
  tableSessionId: string
  totalPrice: number
}

type ServedOrderProof = {
  id: string
  servedAt: string
  table: CreatedProofTable
  totalPrice: number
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
    `Sprint 24 waiter history proof could not restore the accepted manager role-picker state within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

async function createActiveRoleApiContext(page: Page): Promise<APIRequestContext> {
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

  const serviceModeBody = (await serviceModeResponse.json()) as {
    serviceMode?: ManagerServiceMode
  }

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

async function createProofTable(
  managerApiContext: APIRequestContext,
  label: string,
): Promise<CreatedProofTable> {
  const createdNumber = `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const createResponse = await managerApiContext.post(`/api${MANAGER_TABLE_ENDPOINTS.tables}`, {
    data: {
      capacity: 4,
      location: 'Sprint 24 waiter history proof',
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

async function createOrderableMenuItem(
  managerApiContext: APIRequestContext,
  itemName: string,
  price: number,
): Promise<CreatedMenuProof> {
  const categorySuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const createdCategoryResponse = await managerApiContext.post(
    `/api${MANAGER_MENU_ENDPOINTS.categories}`,
    {
      data: {
        name: `Sprint 24 waiter history menu ${categorySuffix}`,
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
      description: 'Compose-backed waiter history proof item.',
      name: itemName,
      price,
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

  return {
    itemId,
    itemName,
    price,
  }
}

async function createCustomerOrder(
  customerApiContext: APIRequestContext,
  table: CreatedProofTable,
  menuItem: CreatedMenuProof,
): Promise<CreateOrderProbeResponse> {
  const tableContextResponse = await customerApiContext.get(`/api/v1/tables/${table.id}/context`)
  expect(tableContextResponse.status()).toBe(200)

  const tableContextBody = (await tableContextResponse.json()) as GetTableContextSuccessResponse
  expect(tableContextBody.restaurant.serviceMode).toBe('WAITER')

  const createSessionResponse = await customerApiContext.post('/api/v1/customer/table-sessions', {
    data: {
      participationMode: 'SHARED_ORDER',
      tableId: table.id,
    },
  })
  expect([200, 201]).toContain(createSessionResponse.status())
  const createSessionBody = (await createSessionResponse.json()) as CreateTableSessionProbeResponse
  const tableSessionId = expectNonEmptyString(
    createSessionBody.tableSession?.id,
    'Created proof table session id',
  )

  const createOrderResponse = await customerApiContext.post('/api/v1/orders', {
    data: {
      items: [
        {
          menuItemId: menuItem.itemId,
          quantity: 1,
          selectedExtras: [],
        },
      ],
      participationMode: 'SHARED_ORDER',
      tableId: table.id,
      tableSessionId,
    },
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': `sprint24-history-${table.id}-${Date.now()}`,
      'X-Trace-ID': `trace-sprint24-history-${Date.now()}`,
    },
  })

  expect(createOrderResponse.status()).toBe(201)
  const createOrderBody = (await createOrderResponse.json()) as CreateOrderProbeResponse
  expect(createOrderBody.status).toBe('PENDING')
  expect(createOrderBody.tableId).toBe(table.id)
  expect(createOrderBody.tableSessionId).toBe(tableSessionId)
  expect(createOrderBody.totalPrice).toBe(menuItem.price)

  return createOrderBody
}

async function completeOrderLifecycle(
  waiterApiContext: APIRequestContext,
  chefApiContext: APIRequestContext,
  order: CreateOrderProbeResponse,
  table: CreatedProofTable,
): Promise<ServedOrderProof> {
  const acceptOrderResponse = await waiterApiContext.post(
    `/api${WAITER_ORDERS_ENDPOINTS.accept(order.id)}`,
    { data: {} },
  )
  expect(acceptOrderResponse.status()).toBe(200)

  const prepareOrderResponse = await chefApiContext.post(
    `/api${KITCHEN_ENDPOINTS.prepare(order.id)}`,
    { data: {} },
  )
  expect(prepareOrderResponse.status()).toBe(200)

  const readyOrderResponse = await chefApiContext.post(
    `/api${KITCHEN_ENDPOINTS.readyAction(order.id)}`,
    { data: {} },
  )
  expect(readyOrderResponse.status()).toBe(200)

  const serveOrderResponse = await waiterApiContext.post(
    `/api${WAITER_ORDERS_ENDPOINTS.serve(order.id)}`,
    { data: {} },
  )
  expect(serveOrderResponse.status()).toBe(200)

  const serveOrderBody = (await serveOrderResponse.json()) as WaiterServeOrderResponse
  expect(serveOrderBody.status).toBe('SERVED')
  expect(serveOrderBody.tableNumber).toBe(table.number)

  return {
    id: order.id,
    servedAt: serveOrderBody.served_at,
    table,
    totalPrice: serveOrderBody.totalPrice,
  }
}

test('waiter completed history stays since-bounded, uses real totals, and shows friendly table metadata on the compose-backed lane', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  await assertSprint24RemediationReplayReady()
  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)
  await ensureAcceptedChefRolePickerState(browser)

  let managerRestore: { managerContext: BrowserContext; managerPage: Page }
  try {
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  } catch {
    await provisionAcceptedManagerRolePickerState(browser, page, workerStorageState)
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  }

  const customerRestore = await restoreAcceptedManagerRolePickerState(browser)

  let waiterRestore: { waiterContext: BrowserContext; waiterPage: Page }
  try {
    waiterRestore = await restoreAcceptedWaiterRolePickerState(browser)
  } catch {
    await provisionAcceptedWaiterRolePickerState(browser, page, workerStorageState)
    waiterRestore = await restoreAcceptedWaiterRolePickerState(browser)
  }

  let chefRestore: { chefContext: BrowserContext; chefPage: Page }
  try {
    chefRestore = await restoreAcceptedChefRolePickerState(browser)
  } catch {
    await provisionAcceptedChefRolePickerState(browser)
    chefRestore = await restoreAcceptedChefRolePickerState(browser)
  }

  const { managerContext, managerPage } = managerRestore
  const { managerContext: customerContext, managerPage: customerPage } = customerRestore
  const { waiterContext, waiterPage } = waiterRestore
  const { chefContext, chefPage } = chefRestore

  try {
    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')

    await selectRole(customerPage, /CUSTOMER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(customerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('CUSTOMER')

    await selectWaiterRole(waiterPage)
    await expect
      .poll(
        async () => (await readStoredAuthSession(waiterPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('WAITER')

    await selectChefRole(chefPage)
    await expect
      .poll(
        async () => (await readStoredAuthSession(chefPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('CHEF')

    const managerApiContext = await createActiveRoleApiContext(managerPage)
    const customerApiContext = await createActiveRoleApiContext(customerPage)
    const waiterApiContext = await createActiveRoleApiContext(waiterPage)
    const chefApiContext = await createActiveRoleApiContext(chefPage)

    try {
      await ensureWaiterServiceMode(managerApiContext)

      const olderTable = await createProofTable(managerApiContext, 'History-A')
      const recentTable = await createProofTable(managerApiContext, 'History-B')

      const olderMenuItem = await createOrderableMenuItem(
        managerApiContext,
        `Sprint 24 history item A ${Date.now()}`,
        18.5,
      )
      const recentMenuItem = await createOrderableMenuItem(
        managerApiContext,
        `Sprint 24 history item B ${Date.now()}`,
        32,
      )

      const olderOrder = await createCustomerOrder(customerApiContext, olderTable, olderMenuItem)
      const servedOlderOrder = await completeOrderLifecycle(
        waiterApiContext,
        chefApiContext,
        olderOrder,
        olderTable,
      )

      await page.waitForTimeout(2500)

      const recentOrder = await createCustomerOrder(customerApiContext, recentTable, recentMenuItem)
      const servedRecentOrder = await completeOrderLifecycle(
        waiterApiContext,
        chefApiContext,
        recentOrder,
        recentTable,
      )

      const sinceAfterOlderOrder = new Date(
        new Date(servedOlderOrder.servedAt).getTime() + 1000,
      ).toISOString()

      const filteredHistoryResponse = await waiterApiContext.get(
        `/api${WAITER_ORDERS_ENDPOINTS.collection}?tab=completed&since=${encodeURIComponent(sinceAfterOlderOrder)}`,
      )
      expect(filteredHistoryResponse.status()).toBe(200)

      const filteredHistoryBody = (await filteredHistoryResponse.json()) as WaiterOrdersResponse
      expect(
        filteredHistoryBody.orders.some((order) => order.id === servedOlderOrder.id),
        'Completed waiter history must exclude rows finished before the since boundary.',
      ).toBe(false)
      expect(
        filteredHistoryBody.orders.some((order) => order.id === servedRecentOrder.id),
        'Completed waiter history must include rows finished after the since boundary.',
      ).toBe(true)

      const filteredRecentOrder = filteredHistoryBody.orders.find(
        (order) => order.id === servedRecentOrder.id,
      )
      expect(filteredRecentOrder?.tableNumber).toBe(recentTable.number)
      expect(filteredRecentOrder?.totalPrice).toBe(32)

      const uiSince = new Date(new Date(servedOlderOrder.servedAt).getTime() - 1).toISOString()
      const historyPage = await waiterContext.newPage()

      try {
        await historyPage.route('**/api/v1/waiter/orders*', async (route) => {
          const requestUrl = new URL(route.request().url())
          if (requestUrl.searchParams.get('tab') === 'completed') {
            requestUrl.searchParams.set('since', uiSince)
            await route.continue({ url: requestUrl.toString() })
            return
          }

          await route.continue()
        })

        await historyPage.goto('/waiter/orders')
        await expect(historyPage.getByRole('heading', { name: 'Orders' })).toBeVisible({
          timeout: 20_000,
        })

        const completedResponsePromise = historyPage.waitForResponse((response) => {
          const responseUrl = new URL(response.url())
          return (
            response.request().method() === 'GET' &&
            responseUrl.pathname.endsWith('/api/v1/waiter/orders') &&
            responseUrl.searchParams.get('tab') === 'completed'
          )
        })

        await historyPage.getByRole('button', { name: /^Completed/ }).click()

        const completedResponse = await completedResponsePromise
        expect(completedResponse.status()).toBe(200)

        await expect(
          historyPage.getByText(`Table ${olderTable.number}`, { exact: true }).first(),
        ).toBeVisible({
          timeout: 20_000,
        })
        await expect(
          historyPage.getByText(`Table ${recentTable.number}`, { exact: true }).first(),
        ).toBeVisible({
          timeout: 20_000,
        })
        await expect(historyPage.getByText('Today', { exact: true })).toBeVisible({
          timeout: 20_000,
        })
        await expect(historyPage.getByText('2', { exact: true }).last()).toBeVisible({
          timeout: 20_000,
        })
        await expect(historyPage.getByText('50.50 DT', { exact: true })).toBeVisible({
          timeout: 20_000,
        })
        await expect(historyPage.getByText('25.25 DT', { exact: true })).toBeVisible({
          timeout: 20_000,
        })
      } finally {
        await historyPage.close().catch(() => {})
      }
    } finally {
      await managerApiContext.dispose()
      await customerApiContext.dispose()
      await waiterApiContext.dispose()
      await chefApiContext.dispose()
    }
  } finally {
    await managerContext.close().catch(() => {})
    await customerContext.close().catch(() => {})
    await waiterContext.close().catch(() => {})
    await chefContext.close().catch(() => {})
  }
})
