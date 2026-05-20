import { type APIRequestContext, type Browser, type BrowserContext, type Page, expect, request } from '@playwright/test'

import { CASHIER_ENDPOINTS } from '../contracts/rest/cashier.contract'
import { KITCHEN_ENDPOINTS } from '../contracts/rest/kitchen.contract'
import { WAITER_ORDERS_ENDPOINTS } from '../contracts/rest/waiter-orders.contract'
import { completeAppOwnedLogin } from './final-auth-proof'
import {
  createActiveRoleApiContext,
  createOrderableMenuItem,
  createProofTable,
  ensureServiceMode,
  type CreatedMenuProof,
  type CreatedProofTable,
} from './kitchen/remediation-proof-helpers'
import {
  createSprint32AcceptedManagerSession,
  ensureSprint32AcceptedManagerRolePickerState,
} from './manager/sprint32-manager-proof'
import { decodeJwtPayload, readStoredAuthSession } from './phase-3-auth-proof'
import { playwrightHarnessEnv } from './test-env.js'
import { readSprint25AcceptedChefMetadata } from './kitchen/sprint25-kitchen-proof-state'
import { readSprint24AcceptedWaiterMetadata } from './waiter/remediation/sprint24-waiter-proof-state'
import { readSprint26AcceptedCashierMetadata } from './cashier/sprint26-cashier-proof-state'
import { resolveSprint32CustomerCredentialsFromReadiness } from './sprint32-all-issues-fixtures.js'

type CustomerSession = {
  apiContext: APIRequestContext
  context: BrowserContext
  page: Page
}

type ManagerFixture = {
  manager: Awaited<ReturnType<typeof createSprint32AcceptedManagerSession>>
  menuItem: CreatedMenuProof
  table: CreatedProofTable
}

export type Sprint32StaffRole = 'WAITER' | 'CHEF' | 'CASHIER'

export type Sprint32StaffSession = {
  apiContext: APIRequestContext
  context: BrowserContext
  userId: string
}

export type Sprint32AnalyticsSeedHarness = {
  cashier: Sprint32StaffSession
  chef: Sprint32StaffSession
  fixture: ManagerFixture
  organizer: CustomerSession
  participant: CustomerSession
  waiter: Sprint32StaffSession
}

const sprint24WaiterPassword = 'Task6Waiter123!'
const sprint25ChefPassword = 'Task11Chef123!'
const sprint26CashierPassword = 'Task10Cashier123!'

const waitForActiveCustomerWorkspace = async (session: CustomerSession) =>
  session.page.evaluate(() => {
    const rawValue = window.localStorage.getItem('cauppo_customer_active_workspace_v1')
    return rawValue ? JSON.parse(rawValue) : null
  }) as Promise<{ tableSessionId?: string } | null>

function resolveSharedStaffRestaurant() {
  const waiterMetadata = readSprint24AcceptedWaiterMetadata()
  const chefMetadata = readSprint25AcceptedChefMetadata()
  const cashierMetadata = readSprint26AcceptedCashierMetadata()
  const sharedRestaurantId = waiterMetadata?.restaurantId
  const sharedRestaurantName = waiterMetadata?.restaurantName

  expect(sharedRestaurantId, 'Sprint 32 waiter metadata must expose the shared proof restaurant id.').toBeTruthy()
  expect(sharedRestaurantName, 'Sprint 32 waiter metadata must expose the shared proof restaurant name.').toBeTruthy()
  expect(chefMetadata?.restaurantId).toBe(sharedRestaurantId)
  expect(cashierMetadata?.restaurantId).toBe(sharedRestaurantId)

  return {
    restaurantId: sharedRestaurantId ?? '',
    restaurantName: sharedRestaurantName ?? '',
  }
}

export async function prepareSprint32AlignedManagerFixture(
  browser: Browser,
  page: Page,
  workerStorageState: string,
  label = 'Sprint32-Analytics',
) {
  const targetRestaurant = resolveSharedStaffRestaurant()

  await ensureSprint32AcceptedManagerRolePickerState(browser, page, workerStorageState, targetRestaurant)

  const manager = await createSprint32AcceptedManagerSession(browser)
  await ensureServiceMode(manager.apiContext, 'WAITER')

  const table = await createProofTable(manager.apiContext, label)
  const menuItem = await createOrderableMenuItem(manager.apiContext)

  return {
    manager,
    menuItem,
    table,
  }
}

export async function createSprint32StaffApiContext(
  browser: Browser,
  email: string,
  password: string,
  expectedRole: Sprint32StaffRole,
): Promise<Sprint32StaffSession> {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()

  await completeAppOwnedLogin(page, { email, password })
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 60_000 })
    .toMatch(/\/role-picker|\/waiter|\/kitchen|\/cashier/)

  if (new URL(page.url()).pathname === '/role-picker') {
    await page
      .locator('label')
      .filter({ has: page.getByRole('radio', { name: new RegExp(expectedRole, 'i') }) })
      .first()
      .click()
    await page.getByRole('button', { name: /^continue$/i }).click()
  }

  await expect
    .poll(async () => (await readStoredAuthSession(page)).activeRole?.selectedRole.role ?? null, {
      timeout: 60_000,
    })
    .toBe(expectedRole)

  const session = await readStoredAuthSession(page)
  const apiContext = await request.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
      Authorization: `Bearer ${session.tokenSet.accessToken}`,
      'X-Cauppo-Active-Role': session.activeRole?.activeRoleSessionRef ?? '',
    },
  })

  return {
    apiContext,
    context,
    userId: (decodeJwtPayload(session.tokenSet.accessToken).sub as string) ?? '',
  }
}

export async function createSprint32AnalyticsSeedHarness(
  browser: Browser,
  page: Page,
  workerStorageState: string,
  label = 'Sprint32-Analytics',
): Promise<Sprint32AnalyticsSeedHarness> {
  const fixture = await prepareSprint32AlignedManagerFixture(browser, page, workerStorageState, label)
  const organizer = await createSprint32CustomerSession(browser, 'primary')
  const participant = await createSprint32CustomerSession(browser, 'secondary')

  const waiterMetadata = readSprint24AcceptedWaiterMetadata()
  const chefMetadata = readSprint25AcceptedChefMetadata()
  const cashierMetadata = readSprint26AcceptedCashierMetadata()

  const waiter = await createSprint32StaffApiContext(
    browser,
    waiterMetadata?.waiterEmail ?? '',
    sprint24WaiterPassword,
    'WAITER',
  )
  const chef = await createSprint32StaffApiContext(
    browser,
    chefMetadata?.chefEmail ?? '',
    sprint25ChefPassword,
    'CHEF',
  )
  const cashier = await createSprint32StaffApiContext(
    browser,
    cashierMetadata?.cashierEmail ?? '',
    sprint26CashierPassword,
    'CASHIER',
  )

  return {
    cashier,
    chef,
    fixture,
    organizer,
    participant,
    waiter,
  }
}

export async function disposeSprint32AnalyticsSeedHarness(
  harness: Sprint32AnalyticsSeedHarness,
) {
  await harness.cashier.apiContext.dispose().catch(() => {})
  await harness.cashier.context.close().catch(() => {})
  await harness.chef.apiContext.dispose().catch(() => {})
  await harness.chef.context.close().catch(() => {})
  await harness.waiter.apiContext.dispose().catch(() => {})
  await harness.waiter.context.close().catch(() => {})
  await harness.participant.apiContext.dispose().catch(() => {})
  await harness.participant.context.close().catch(() => {})
  await harness.organizer.apiContext.dispose().catch(() => {})
  await harness.organizer.context.close().catch(() => {})
  await harness.fixture.manager.apiContext.dispose().catch(() => {})
  await harness.fixture.manager.context.close().catch(() => {})
}

export async function createSprint32CustomerSession(
  browser: Browser,
  role: 'primary' | 'secondary' | 'third',
): Promise<CustomerSession> {
  const credentials = resolveSprint32CustomerCredentialsFromReadiness(role)
  expect(
    credentials.email,
    `Sprint 32 ${role} customer email must come from Sprint 32 readiness or fixed env values.`,
  ).toBeTruthy()
  expect(
    credentials.password,
    `Sprint 32 ${role} customer password must come from Sprint 32 readiness or fixed env values.`,
  ).toBeTruthy()

  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()

  await completeAppOwnedLogin(page, credentials)
  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/scanner')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((storedRole) => storedRole.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  const apiContext = await request.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
      Authorization: `Bearer ${session.tokenSet.accessToken}`,
      'X-Cauppo-Active-Role': session.activeRole?.activeRoleSessionRef ?? '',
    },
  })

  return {
    apiContext,
    context,
    page,
  }
}

export async function startSprint32OrganizerSession(
  organizer: CustomerSession,
  tableId: string,
) {
  await organizer.page.goto(`/table/${tableId}/menu`)
  await expect(organizer.page.getByPlaceholder(/Search menu/i)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await waitForActiveCustomerWorkspace(organizer))?.tableSessionId ?? null, {
      timeout: 30_000,
    })
    .not.toBeNull()

  return (await waitForActiveCustomerWorkspace(organizer))?.tableSessionId ?? ''
}

export async function joinSprint32SharedSession(
  participant: CustomerSession,
  tableId: string,
) {
  await participant.page.goto(`/table/${tableId}/menu`)
  await expect(
    participant.page.getByRole('button', { name: /join shared (?:order|session)/i }),
  ).toBeVisible({ timeout: 30_000 })
  await participant.page.getByRole('button', { name: /join shared (?:order|session)/i }).click()
  await expect(participant.page.getByPlaceholder(/Search menu/i)).toBeVisible({ timeout: 30_000 })
}

export async function placeSprint32SharedOrder(
  organizer: CustomerSession,
  participant: CustomerSession,
  tableId: string,
  tableSessionId: string,
) {
  const tableContextResponse = await organizer.apiContext.get(`/api/v1/tables/${tableId}/context`)
  expect(tableContextResponse.status()).toBe(200)

  const tableContextBody = (await tableContextResponse.json()) as { menuId?: string }
  const menuResponse = await organizer.apiContext.get(`/api/v1/menus/${tableContextBody.menuId}`)
  expect(menuResponse.status()).toBe(200)

  const menuBody = (await menuResponse.json()) as {
    categories?: Array<{ items?: Array<{ id: string; isAvailable: boolean }> }>
  }
  const menuItem = menuBody.categories
    ?.flatMap((category) => category.items ?? [])
    .find((item) => item.isAvailable)

  expect(menuItem?.id).toBeTruthy()

  let response = await organizer.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId: menuItem?.id ?? '', quantity: 1, selectedExtras: [] },
    },
  )
  expect(response.status()).toBe(201)

  response = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId: menuItem?.id ?? '', quantity: 1, selectedExtras: [] },
    },
  )
  expect(response.status()).toBe(201)

  response = await organizer.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready: true },
    },
  )
  expect(response.status()).toBe(200)

  response = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready: true },
    },
  )
  expect(response.status()).toBe(200)

  const finalBody = (await response.json()) as { placedOrder?: { id?: string } | null }
  expect(finalBody.placedOrder?.id).toBeTruthy()

  return finalBody.placedOrder?.id ?? ''
}

export async function waitForSprint32CustomerOrderStatus(
  customerApiContext: APIRequestContext,
  orderId: string,
  expectedStatus: string,
) {
  await expect
    .poll(
      async () => {
        const response = await customerApiContext.get(`/api/v1/customer/orders/${orderId}`)

        if (response.status() !== 200) {
          return ''
        }

        const body = (await response.json()) as { status?: string }
        return body.status ?? ''
      },
      { timeout: 30_000 },
    )
    .toBe(expectedStatus)
}

export async function seedSprint32PaidSharedOrder(harness: Sprint32AnalyticsSeedHarness) {
  const tableSessionId = await startSprint32OrganizerSession(
    harness.organizer,
    harness.fixture.table.id,
  )

  await joinSprint32SharedSession(harness.participant, harness.fixture.table.id)

  const orderId = await placeSprint32SharedOrder(
    harness.organizer,
    harness.participant,
    harness.fixture.table.id,
    tableSessionId,
  )

  let response = await harness.waiter.apiContext.post(
    `/api${WAITER_ORDERS_ENDPOINTS.accept(orderId)}`,
    { data: {} },
  )
  expect([200, 409]).toContain(response.status())
  await waitForSprint32CustomerOrderStatus(harness.organizer.apiContext, orderId, 'ACCEPTED')

  response = await harness.chef.apiContext.post(`/api${KITCHEN_ENDPOINTS.prepare(orderId)}`, {
    data: {},
  })
  expect(response.status()).toBe(200)

  response = await harness.chef.apiContext.post(`/api${KITCHEN_ENDPOINTS.readyAction(orderId)}`, {
    data: {},
  })
  expect(response.status()).toBe(200)

  response = await harness.waiter.apiContext.post(`/api${WAITER_ORDERS_ENDPOINTS.serve(orderId)}`, {
    data: {},
  })
  expect(response.status()).toBe(200)
  await waitForSprint32CustomerOrderStatus(harness.organizer.apiContext, orderId, 'SERVED')

  response = await harness.cashier.apiContext.post(`/api${CASHIER_ENDPOINTS.pay(orderId)}`, {
    data: { paid_by: harness.cashier.userId },
  })
  expect(response.status()).toBe(200)

  await expect
    .poll(
      async () => {
        const paidResponse = await harness.cashier.apiContext.get(
          `/api${CASHIER_ENDPOINTS.collection}?status=PAID`,
        )

        if (paidResponse.status() !== 200) {
          return false
        }

        const paidBody = (await paidResponse.json()) as {
          orders?: Array<{ id: string }>
        }

        return paidBody.orders?.some((order) => order.id === orderId) ?? false
      },
      { timeout: 30_000 },
    )
    .toBe(true)

  return {
    orderId,
    tableId: harness.fixture.table.id,
    tableSessionId,
  }
}
