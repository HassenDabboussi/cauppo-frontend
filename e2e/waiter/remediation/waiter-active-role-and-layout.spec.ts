import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  expect,
  request as playwrightRequest,
  test as base,
} from '@playwright/test'

import { MANAGER_MENU_ENDPOINTS } from '../../../contracts/rest/manager-menu.contract'
import {
  MANAGER_RESTAURANT_ENDPOINTS,
  type ManagerServiceMode,
} from '../../../contracts/rest/manager-settings.contract'
import { MANAGER_TABLE_ENDPOINTS } from '../../../contracts/rest/manager-table.contract'
import type { GetTableContextSuccessResponse } from '../../../contracts/rest/menu.contract'
import { createOwnerStorageStateFixtures } from '../../owner-auth'
import {
  ensureAcceptedManagerRolePickerState,
  provisionAcceptedManagerRolePickerState,
} from '../../manager/accepted-manager-proof'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from '../../manager/sprint23-manager-proof-state'
import {
  readStoredAuthSession,
  waitForApiRequest,
  waitForApiResponse,
} from '../../phase-3-auth-proof'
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

type CreateTableSessionProbeResponse = {
  tableSession: {
    id: string
  }
}

type CreatedMenuProof = {
  itemId: string
  itemName: string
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
    `Sprint 24 active-role/layout proof could not restore the accepted manager role-picker state within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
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

async function createCustomerApiContext(page: Page): Promise<APIRequestContext> {
  const session = await readStoredAuthSession(page)

  if (!session.activeRole) {
    throw new Error(
      'Active-role session was not established before authenticated customer-path setup.',
    )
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

async function ensureProofTable(managerApiContext: APIRequestContext) {
  const createdNumber = `Sprint 24 active-role ${Date.now()}`
  const createResponse = await managerApiContext.post(`/api${MANAGER_TABLE_ENDPOINTS.tables}`, {
    data: {
      capacity: 4,
      location: 'Sprint 24 waiter active-role proof',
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

async function ensureOrderableMenuItem(
  managerApiContext: APIRequestContext,
): Promise<CreatedMenuProof> {
  const proofSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const createdCategoryResponse = await managerApiContext.post(
    `/api${MANAGER_MENU_ENDPOINTS.categories}`,
    {
      data: {
        name: `Sprint 24 active-role menu ${proofSuffix}`,
        sortOrder: 1,
      },
    },
  )
  expect([200, 201]).toContain(createdCategoryResponse.status())
  const createdCategoryBody = (await createdCategoryResponse.json()) as Record<string, unknown>
  const categoryId = expectNonEmptyString(createdCategoryBody.id, 'Created proof menu category id')

  const itemName = `Sprint 24 active-role item ${proofSuffix}`
  const createdItemResponse = await managerApiContext.post(`/api${MANAGER_MENU_ENDPOINTS.items}`, {
    data: {
      categoryId,
      description: 'Compose-backed waiter active-role proof item.',
      name: itemName,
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

  return {
    itemId,
    itemName,
  }
}

async function createWaiterTableSession(customerApiContext: APIRequestContext, tableId: string) {
  const createSessionResponse = await customerApiContext.post('/api/v1/customer/table-sessions', {
    data: {
      participationMode: 'SHARED_ORDER',
      tableId,
    },
  })
  const createSessionRawBody = await createSessionResponse.text()

  expect([200, 201]).toContain(createSessionResponse.status())

  const createSessionBody = JSON.parse(createSessionRawBody) as CreateTableSessionProbeResponse

  return expectNonEmptyString(createSessionBody.tableSession?.id, 'Created proof table session id')
}

async function addItemToCart(page: Page, itemName: string) {
  const itemCard = page
    .locator('button')
    .filter({ has: page.getByText(itemName, { exact: true }) })
    .first()

  await expect(itemCard).toBeVisible({ timeout: 20_000 })
  await itemCard.click()

  const addButton = itemCard.locator('button').last()
  await expect(addButton).toBeVisible({ timeout: 10_000 })
  await addButton.click()
}

test('waiter assisted ordering carries the active role and waiter routes stay available while stats degrade', async ({
  browser,
  page,
  workerStorageState,
}) => {
  await assertSprint24RemediationReplayReady()
  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)

  let managerRestore: { managerContext: BrowserContext; managerPage: Page }
  try {
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  } catch {
    await provisionAcceptedManagerRolePickerState(browser, page, workerStorageState)
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  }

  let customerRestore: { waiterContext: BrowserContext; waiterPage: Page }
  let waiterRestore: { waiterContext: BrowserContext; waiterPage: Page }
  try {
    customerRestore = await restoreAcceptedWaiterRolePickerState(browser)
    waiterRestore = await restoreAcceptedWaiterRolePickerState(browser)
  } catch {
    await provisionAcceptedWaiterRolePickerState(browser, page, workerStorageState)
    customerRestore = await restoreAcceptedWaiterRolePickerState(browser)
    waiterRestore = await restoreAcceptedWaiterRolePickerState(browser)
  }

  const { managerContext, managerPage } = managerRestore
  const { waiterContext: customerContext, waiterPage: customerPage } = customerRestore
  const { waiterContext, waiterPage } = waiterRestore

  try {
    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')

    const managerApiContext = await createActiveRoleApiContext(managerPage)

    let proofTable: { id: string; number: string }
    let proofMenuItem: CreatedMenuProof

    try {
      await ensureWaiterServiceMode(managerApiContext)
      proofTable = await ensureProofTable(managerApiContext)
      proofMenuItem = await ensureOrderableMenuItem(managerApiContext)
    } finally {
      await managerApiContext.dispose()
    }

    await selectRole(customerPage, /CUSTOMER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(customerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('CUSTOMER')

    const customerApiContext = await createCustomerApiContext(customerPage)
    try {
      const tableContextResponse = await customerApiContext.get(
        `/api/v1/tables/${proofTable.id}/context`,
      )
      expect(tableContextResponse.status()).toBe(200)

      const tableContextBody = (await tableContextResponse.json()) as GetTableContextSuccessResponse
      expect(tableContextBody.restaurant.serviceMode).toBe('WAITER')

      await createWaiterTableSession(customerApiContext, proofTable.id)

      await selectWaiterRole(waiterPage)
      await expect
        .poll(
          async () =>
            (await readStoredAuthSession(waiterPage)).activeRole?.selectedRole.role ?? null,
        )
        .toBe('WAITER')

      const waiterSession = await readStoredAuthSession(waiterPage)
      const activeRoleSessionRef = waiterSession.activeRole?.activeRoleSessionRef
      expect(activeRoleSessionRef).toBeTruthy()

      await waiterPage.goto('/waiter/assist')
      await expect(waiterPage.getByRole('heading', { name: 'Assisted Ordering' })).toBeVisible()

      const tableContextRequestPromise = waitForApiRequest(
        waiterPage,
        'GET',
        /\/v1\/tables\/[^/]+\/context$/,
      )
      const tableContextResponsePromise = waitForApiResponse(
        waiterPage,
        'GET',
        /\/v1\/tables\/[^/]+\/context$/,
      )
      const menuRequestPromise = waitForApiRequest(waiterPage, 'GET', /\/v1\/menus\/[^/]+$/)
      const menuResponsePromise = waitForApiResponse(waiterPage, 'GET', /\/v1\/menus\/[^/]+$/)

      await waiterPage.getByLabel('Table ID').fill(proofTable.id)
      await waiterPage.getByRole('button', { name: 'Continue', exact: true }).click()

      const tableContextRequest = await tableContextRequestPromise
      expect(tableContextRequest.headers()['x-cauppo-active-role']).toBe(activeRoleSessionRef)

      const tableContextUiResponse = await tableContextResponsePromise
      expect(tableContextUiResponse.status()).toBe(200)

      const menuRequest = await menuRequestPromise
      expect(menuRequest.headers()['x-cauppo-active-role']).toBe(activeRoleSessionRef)

      const menuResponse = await menuResponsePromise
      expect(menuResponse.status()).toBe(200)

      await expect(waiterPage.getByText(proofMenuItem.itemName, { exact: true })).toBeVisible({
        timeout: 20_000,
      })

      await addItemToCart(waiterPage, proofMenuItem.itemName)
      await waiterPage.getByRole('button', { name: /View Cart \(1\)/ }).click()

      const createOrderRequestPromise = waitForApiRequest(waiterPage, 'POST', /\/v1\/orders$/)
      const createOrderResponsePromise = waitForApiResponse(waiterPage, 'POST', /\/v1\/orders$/)

      await waiterPage.getByRole('button', { name: /Place Order/ }).click()

      const createOrderRequest = await createOrderRequestPromise
      expect(createOrderRequest.headers()['x-cauppo-active-role']).toBe(activeRoleSessionRef)

      const createOrderBody = createOrderRequest.postDataJSON() as {
        items: Array<{ menuItemId: string }>
        participationMode: string
        tableId: string
      }

      expect(createOrderBody.items).toHaveLength(1)
      expect(createOrderBody.items[0]?.menuItemId).toBe(proofMenuItem.itemId)
      expect(createOrderBody.participationMode).toBe('SHARED_ORDER')
      expect(createOrderBody.tableId).toBe(proofTable.id)

      const createOrderResponse = await createOrderResponsePromise
      expect(createOrderResponse.status()).toBe(201)

      await expect(waiterPage.getByRole('heading', { name: 'Order Placed!' })).toBeVisible({
        timeout: 20_000,
      })

      const loadingPage = await waiterContext.newPage()
      try {
        let releaseStatsRequest: (() => void) | null = null
        const statsReleased = new Promise<void>((resolve) => {
          releaseStatsRequest = resolve
        })
        let heldStatsRequest = false

        await loadingPage.route('**/api/v1/waiter/stats', async (route) => {
          if (!heldStatsRequest) {
            heldStatsRequest = true
            await statsReleased
          }
          await route.continue()
        })

        await loadingPage.goto('/waiter/orders')

        await expect(loadingPage.getByRole('heading', { name: 'Orders' })).toBeVisible({
          timeout: 20_000,
        })
        await expect(loadingPage.getByRole('link', { name: 'Scan' })).toBeVisible()
        await expect(
          loadingPage.getByText(`Table ${proofTable.number}`, { exact: true }),
        ).toBeVisible({ timeout: 20_000 })
        await expect(loadingPage.getByText('Checking mode', { exact: true }).first()).toBeVisible({
          timeout: 20_000,
        })

        releaseStatsRequest?.()
      } finally {
        await loadingPage.close().catch(() => {})
      }

      const degradedPage = await waiterContext.newPage()
      try {
        await degradedPage.route('**/api/v1/waiter/stats', async (route) => {
          await route.abort()
        })

        await degradedPage.goto('/waiter/orders')

        await expect(degradedPage.getByRole('heading', { name: 'Orders' })).toBeVisible({
          timeout: 20_000,
        })
        await expect(
          degradedPage.getByText('Service-mode status is temporarily unavailable', {
            exact: true,
          }),
        ).toBeVisible({ timeout: 20_000 })
        await expect(
          degradedPage.getByText(`Table ${proofTable.number}`, { exact: true }),
        ).toBeVisible({ timeout: 20_000 })
        await expect(
          degradedPage.getByText('Mode unavailable', { exact: true }).first(),
        ).toBeVisible({ timeout: 20_000 })
      } finally {
        await degradedPage.close().catch(() => {})
      }
    } finally {
      await customerApiContext.dispose()
    }
  } finally {
    await managerContext.close().catch(() => {})
    await customerContext.close().catch(() => {})
    await waiterContext.close().catch(() => {})
  }
})
