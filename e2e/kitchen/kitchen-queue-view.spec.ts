/**
 * Sprint 25 Remediation Task 7 Spec 1: Queue Behavior
 *
 * Verifies: a live WAITER-mode order reaches ACCEPTED state, renders in the chef queue,
 * and the kitchen fetch carries the active-role session ref instead of a structural-only load.
 */
import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  expect,
  request as playwrightRequest,
  test as base,
} from '@playwright/test'

import { MANAGER_MENU_ENDPOINTS } from '../../contracts/rest/manager-menu.contract'
import {
  MANAGER_RESTAURANT_ENDPOINTS,
  type ManagerServiceMode,
} from '../../contracts/rest/manager-settings.contract'
import { MANAGER_TABLE_ENDPOINTS } from '../../contracts/rest/manager-table.contract'
import type { GetTableContextSuccessResponse } from '../../contracts/rest/menu.contract'
import { WAITER_ORDERS_ENDPOINTS } from '../../contracts/rest/waiter-orders.contract'
import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  ensureAcceptedChefRolePickerState,
  provisionAcceptedChefRolePickerState,
  restoreAcceptedChefRolePickerState,
  selectChefRole,
  waitForAcceptedChefRolePicker,
} from './accepted-chef-proof'
import {
  ensureAcceptedManagerRolePickerState,
  provisionAcceptedManagerRolePickerState,
  waitForAcceptedManagerRolePicker,
} from '../manager/accepted-manager-proof'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from '../manager/sprint23-manager-proof-state'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import {
  ensureAcceptedWaiterRolePickerState,
  provisionAcceptedWaiterRolePickerState,
  restoreAcceptedWaiterRolePickerState,
  selectWaiterRole,
  waitForAcceptedWaiterRolePicker,
} from '../waiter/remediation/accepted-waiter-proof'
import {
  readSprint24AcceptedWaiterMetadata,
  sprint24AcceptedWaiterStorageStatePath,
} from '../waiter/remediation/sprint24-waiter-proof-state'
import {
  readSprint25AcceptedChefMetadata,
  sprint25AcceptedChefStorageStatePath,
} from './sprint25-kitchen-proof-state'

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

function expectNonEmptyString(value: unknown, label: string): string {
  expect(typeof value, `${label} should be a string`).toBe('string')
  expect((value as string).trim(), `${label} should not be empty`).not.toBe('')
  return value as string
}

async function selectRole(page: Page, roleName: RegExp) {
  const roleOption = page.getByRole('radio', { name: roleName }).first()
  const roleCard = page.locator('label').filter({ has: roleOption }).first()
  const continueButton = page.getByRole('button', { name: /^continue$/i }).first()

  await expect(roleCard).toBeVisible({ timeout: 20_000 })
  await roleCard.click()
  await expect(roleOption).toHaveAttribute('aria-checked', 'true')
  await continueButton.click()
}

async function restoreAcceptedManagerRolePickerState(
  browser: Browser,
): Promise<{ managerContext: BrowserContext; managerPage: Page }> {
  const deadline = Date.now() + 20_000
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
      await waitForAcceptedManagerRolePicker(managerPage)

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
    `Accepted manager role-picker state could not be restored within 20000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

async function restoreAcceptedWaiterRolePickerStateFast(
  browser: Browser,
): Promise<{ waiterContext: BrowserContext; waiterPage: Page }> {
  const deadline = Date.now() + 20_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const waiterMetadata = readSprint24AcceptedWaiterMetadata()

    if (!waiterMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const waiterContext = await browser.newContext({
      storageState: sprint24AcceptedWaiterStorageStatePath,
    })
    const waiterPage = await waiterContext.newPage()

    try {
      await waiterPage.goto('/role-picker')
      await waitForAcceptedWaiterRolePicker(waiterPage)

      const waiterSession = await readStoredAuthSession(waiterPage)

      if (waiterSession.user?.email !== waiterMetadata.waiterEmail) {
        throw new Error(
          `Accepted waiter state belongs to ${waiterSession.user?.email ?? 'unknown'} instead of ${waiterMetadata.waiterEmail}.`,
        )
      }

      if (waiterSession.activeRole !== null) {
        throw new Error(
          'Accepted waiter handoff should still be at role-picker without an active role.',
        )
      }

      return {
        waiterContext,
        waiterPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await waiterContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Accepted waiter role-picker state could not be restored within 20000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

async function restoreAcceptedChefRolePickerStateFast(
  browser: Browser,
): Promise<{ chefContext: BrowserContext; chefPage: Page }> {
  const deadline = Date.now() + 20_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const chefMetadata = readSprint25AcceptedChefMetadata()

    if (!chefMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const chefContext = await browser.newContext({
      storageState: sprint25AcceptedChefStorageStatePath,
    })
    const chefPage = await chefContext.newPage()

    try {
      await chefPage.goto('/role-picker')
      await waitForAcceptedChefRolePicker(chefPage)

      const chefSession = await readStoredAuthSession(chefPage)

      if (chefSession.user?.email !== chefMetadata.chefEmail) {
        throw new Error(
          `Accepted chef state belongs to ${chefSession.user?.email ?? 'unknown'} instead of ${chefMetadata.chefEmail}.`,
        )
      }

      if (chefSession.activeRole !== null) {
        throw new Error(
          'Accepted chef handoff should still be at role-picker without an active role.',
        )
      }

      return {
        chefContext,
        chefPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await chefContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Accepted chef role-picker state could not be restored within 20000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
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

async function ensureServiceMode(
  managerApiContext: APIRequestContext,
  expectedServiceMode: ManagerServiceMode,
) {
  const serviceModeResponse = await managerApiContext.get(
    `/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`,
  )
  expect(serviceModeResponse.status()).toBe(200)

  const serviceModeBody = (await serviceModeResponse.json()) as {
    serviceMode?: ManagerServiceMode
  }

  if (serviceModeBody.serviceMode === expectedServiceMode) {
    return
  }

  const updateServiceModeResponse = await managerApiContext.put(
    `/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`,
    {
      data: {
        serviceMode: expectedServiceMode,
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
      location: 'Sprint 25 remediation kitchen proof',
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
): Promise<CreatedMenuProof> {
  const workspaceResponse = await managerApiContext.get(`/api${MANAGER_MENU_ENDPOINTS.workspace}`)
  expect(workspaceResponse.status()).toBe(200)

  const workspaceBody = (await workspaceResponse.json()) as {
    items?: Array<{
      id: string
      name: string
      price: number
      isAvailable: boolean
    }>
  }

  const existingAvailableItem = workspaceBody.items?.find((item) => item.isAvailable)

  if (existingAvailableItem) {
    return {
      itemId: existingAvailableItem.id,
      itemName: existingAvailableItem.name,
      price: existingAvailableItem.price,
    }
  }

  const categorySuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const createdCategoryResponse = await managerApiContext.post(
    `/api${MANAGER_MENU_ENDPOINTS.categories}`,
    {
      data: {
        name: `S25 Queue ${categorySuffix}`,
        sortOrder: 1,
      },
    },
  )
  const createdCategoryRawBody = await createdCategoryResponse.text()
  expect(
    [200, 201],
    `Manager category seed returned ${createdCategoryResponse.status()} with body ${createdCategoryRawBody}`,
  ).toContain(createdCategoryResponse.status())
  const createdCategoryBody = JSON.parse(createdCategoryRawBody) as Record<string, unknown>
  const categoryId = expectNonEmptyString(createdCategoryBody.id, 'Created proof menu category id')

  const itemName = `Sprint 25 queue proof ${Date.now()}`
  const price = 12.5
  const createdItemResponse = await managerApiContext.post(`/api${MANAGER_MENU_ENDPOINTS.items}`, {
    data: {
      categoryId,
      description: 'Compose-backed Sprint 25 queue proof item.',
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
      'Idempotency-Key': `sprint25-queue-${table.id}-${Date.now()}`,
      'X-Trace-ID': `trace-sprint25-queue-${Date.now()}`,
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

test('kitchen queue renders a live accepted waiter order through the active-role boundary', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)
  await ensureAcceptedWaiterRolePickerState(browser, page, workerStorageState)
  await ensureAcceptedChefRolePickerState(browser)

  let managerRestore: { managerContext: BrowserContext; managerPage: Page }

  try {
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  } catch {
    await provisionAcceptedManagerRolePickerState(browser, page, workerStorageState)
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  }

  const { managerContext, managerPage } = managerRestore

  let customerRestore: { waiterContext: BrowserContext; waiterPage: Page }
  try {
    customerRestore = await restoreAcceptedWaiterRolePickerStateFast(browser)
  } catch {
    await provisionAcceptedWaiterRolePickerState(browser, page, workerStorageState)
    customerRestore = await restoreAcceptedWaiterRolePickerStateFast(browser)
  }

  let waiterRestore: { waiterContext: BrowserContext; waiterPage: Page }
  try {
    waiterRestore = await restoreAcceptedWaiterRolePickerStateFast(browser)
  } catch {
    await provisionAcceptedWaiterRolePickerState(browser, page, workerStorageState)
    waiterRestore = await restoreAcceptedWaiterRolePickerStateFast(browser)
  }

  let chefRestore: { chefContext: BrowserContext; chefPage: Page }
  try {
    chefRestore = await restoreAcceptedChefRolePickerStateFast(browser)
  } catch {
    await provisionAcceptedChefRolePickerState(browser)
    chefRestore = await restoreAcceptedChefRolePickerStateFast(browser)
  }

  const { waiterContext: customerContext, waiterPage: customerPage } = customerRestore
  const { waiterContext, waiterPage } = waiterRestore
  const { chefContext, chefPage } = chefRestore

  let managerApiContext: APIRequestContext | null = null
  let customerApiContext: APIRequestContext | null = null
  let waiterApiContext: APIRequestContext | null = null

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

    managerApiContext = await createActiveRoleApiContext(managerPage)
    customerApiContext = await createActiveRoleApiContext(customerPage)
    waiterApiContext = await createActiveRoleApiContext(waiterPage)

    await ensureServiceMode(managerApiContext, 'WAITER')
    const table = await createProofTable(managerApiContext, 'Queue')
    const menuItem = await createOrderableMenuItem(managerApiContext)
    const createdOrder = await createCustomerOrder(customerApiContext, table, menuItem)

    const acceptOrderResponse = await waiterApiContext.post(
      `/api${WAITER_ORDERS_ENDPOINTS.accept(createdOrder.id)}`,
      { data: {} },
    )
    expect(acceptOrderResponse.status()).toBe(200)

    const kitchenQueueRequestPromise = chefPage.waitForRequest(
      (request) =>
        request.method() === 'GET' &&
        new URL(request.url()).pathname.endsWith('/v1/kitchen/orders/queue'),
      { timeout: 20_000 },
    )

    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    const chefSession = await readStoredAuthSession(chefPage)
    const kitchenQueueRequest = await kitchenQueueRequestPromise

    expect(chefSession.activeRole?.selectedRole.role).toBe('CHEF')
    expect(kitchenQueueRequest.headers()['x-cauppo-active-role']).toBe(
      chefSession.activeRole?.activeRoleSessionRef,
    )

    await expect(chefPage.getByRole('main').getByText('Queue', { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await expect(chefPage.getByRole('main').getByText(table.number, { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await expect(
      chefPage.getByRole('main').getByText(menuItem.itemName, { exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(chefPage.getByText('Nothing queued')).toHaveCount(0)
  } finally {
    await managerApiContext?.dispose().catch(() => {})
    await customerApiContext?.dispose().catch(() => {})
    await waiterApiContext?.dispose().catch(() => {})
    await managerContext.close().catch(() => {})
    await customerContext.close().catch(() => {})
    await waiterContext.close().catch(() => {})
    await chefContext.close().catch(() => {})
  }
})
