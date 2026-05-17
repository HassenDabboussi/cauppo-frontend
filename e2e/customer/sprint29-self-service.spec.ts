import {
  type APIRequestContext,
  type Browser,
  expect,
  request as playwrightRequest,
  test,
} from '@playwright/test'

import { KITCHEN_ENDPOINTS } from '../../contracts/rest/kitchen.contract'
import {
  MANAGER_RESTAURANT_ENDPOINTS,
  type ManagerServiceMode,
} from '../../contracts/rest/manager-settings.contract'
import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { readSprint23AcceptedManagerMetadata } from '../manager/sprint23-manager-proof-state'
import { readSprint25AcceptedChefMetadata } from '../kitchen/sprint25-kitchen-proof-state'
import {
  createSprint29ApiOnlyCustomerSession,
  createSprint29TableFixture,
  disposeSprint29CustomerSession,
  disposeSprint29TableFixture,
  sprint29TableOrderingTimeoutMs,
} from './sprint29-table-ordering-proof'

test.describe.configure({ mode: 'serial', timeout: sprint29TableOrderingTimeoutMs })

type CustomerSession = Awaited<ReturnType<typeof createSprint29ApiOnlyCustomerSession>>

const readActiveWorkspace = async (session: CustomerSession) =>
  session.page.evaluate(() => {
    const rawValue = window.localStorage.getItem('cauppo_customer_active_workspace_v1')
    return rawValue ? JSON.parse(rawValue) : null
  }) as Promise<{ tableSessionId?: string } | null>

const startOrganizerSession = async (session: CustomerSession, tableId: string) => {
  await session.page.goto(`/table/${tableId}/menu`)
  await expect(session.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await readActiveWorkspace(session))?.tableSessionId ?? null, {
      timeout: 30_000,
    })
    .not.toBeNull()
  return (await readActiveWorkspace(session))?.tableSessionId ?? ''
}

const joinSharedSession = async (session: CustomerSession, tableId: string) => {
  await session.page.goto(`/table/${tableId}/menu`)
  await expect(
    session.page.getByRole('button', { name: /join shared (?:order|session)/i }),
  ).toBeVisible({ timeout: 30_000 })
  await session.page.getByRole('button', { name: /join shared (?:order|session)/i }).click()
  await expect(session.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
}

const readMenuItemId = async (session: CustomerSession, tableId: string) => {
  const resp = await session.apiContext.get(`/api/v1/tables/${tableId}/context`)
  expect(resp.status()).toBe(200)
  const ctx = (await resp.json()) as { menuId?: string }
  const menuResp = await session.apiContext.get(`/api/v1/menus/${ctx.menuId}`)
  expect(menuResp.status()).toBe(200)
  const menu = (await menuResp.json()) as {
    categories?: Array<{ items?: Array<{ id: string; isAvailable: boolean }> }>
  }
  const item = menu.categories?.flatMap((c) => c.items ?? []).find((c) => c.isAvailable)
  expect(item?.id).toBeTruthy()
  return item?.id ?? ''
}

const placeSharedOrder = async (
  organizer: CustomerSession,
  participant: CustomerSession,
  tableId: string,
  tableSessionId: string,
) => {
  const menuItemId = await readMenuItemId(organizer, tableId)

  let resp = await organizer.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId, quantity: 1, selectedExtras: [] },
    },
  )
  expect(resp.status()).toBe(201)

  resp = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId, quantity: 1, selectedExtras: [] },
    },
  )
  expect(resp.status()).toBe(201)

  resp = await organizer.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready: true },
    },
  )
  expect(resp.status()).toBe(200)

  resp = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready: true },
    },
  )
  expect(resp.status()).toBe(200)

  const final = (await resp.json()) as { placedOrder?: { id?: string; status?: string } | null }
  expect(final.placedOrder?.id).toBeTruthy()
  return final.placedOrder?.id ?? ''
}

const readOrderStatus = async (session: CustomerSession, orderId: string) => {
  const resp = await session.apiContext.get(`/api/v1/customer/orders/${orderId}`)
  expect(resp.status()).toBe(200)
  return ((await resp.json()) as { status?: string }).status ?? ''
}

const createStaffApiContext = async (
  browser: Browser,
  email: string,
  password: string,
  expectedRole: string,
) => {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()
  await completeAppOwnedLogin(page, { email, password })
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 60_000 })
    .toMatch(/\/role-picker|\/scanner|\/manager|\/kitchen|\/waiter/)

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
  const apiContext = await playwrightRequest.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
      Authorization: `Bearer ${session.tokenSet.accessToken}`,
      'X-Cauppo-Active-Role': session.activeRole?.activeRoleSessionRef ?? '',
    },
  })

  return { apiContext, context }
}

const setServiceMode = async (managerApiContext: APIRequestContext, mode: ManagerServiceMode) => {
  const resp = await managerApiContext.put(`/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`, {
    data: { serviceMode: mode },
  })
  expect(resp.status(), `set service mode to ${mode}`).toBe(200)
}

test('self-service placement auto-accepts and prevents customer cancellation', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-SelfService')

  const managerMeta = readSprint23AcceptedManagerMetadata()
  expect(managerMeta?.managerEmail).toBeTruthy()
  const manager = await createStaffApiContext(
    browser,
    managerMeta?.managerEmail,
    'Task15Invite123!',
    'MANAGER',
  )

  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    await setServiceMode(manager.apiContext, 'SELF_SERVICE')

    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)
    await joinSharedSession(participant, fixture.table.id)
    const orderId = await placeSharedOrder(organizer, participant, fixture.table.id, tableSessionId)

    expect(await readOrderStatus(organizer, orderId)).toBe('ACCEPTED')

    const cancelResp = await organizer.apiContext.post(`/api/v1/orders/${orderId}/cancel`, {
      data: {},
    })
    expect(cancelResp.status(), 'cancel rejected for accepted order').toBeGreaterThanOrEqual(400)
  } finally {
    await setServiceMode(manager.apiContext, 'WAITER')
    await manager.apiContext.dispose().catch(() => {})
    await manager.context.close().catch(() => {})
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})

test('self-service order is visible in kitchen queue', async ({ browser }) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-SSKitchen')

  const managerMeta = readSprint23AcceptedManagerMetadata()
  expect(managerMeta?.managerEmail).toBeTruthy()
  const manager = await createStaffApiContext(
    browser,
    managerMeta?.managerEmail,
    'Task15Invite123!',
    'MANAGER',
  )

  const chefMeta = readSprint25AcceptedChefMetadata()
  expect(chefMeta?.chefEmail).toBeTruthy()
  const chef = await createStaffApiContext(browser, chefMeta?.chefEmail, 'Task11Chef123!', 'CHEF')

  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    await setServiceMode(manager.apiContext, 'SELF_SERVICE')

    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)
    await joinSharedSession(participant, fixture.table.id)
    const orderId = await placeSharedOrder(organizer, participant, fixture.table.id, tableSessionId)

    expect(await readOrderStatus(organizer, orderId)).toBe('ACCEPTED')

    const queueResp = await chef.apiContext.get(`/api${KITCHEN_ENDPOINTS.queue}`)
    expect(queueResp.status()).toBe(200)
    const queueBody = (await queueResp.json()) as { orders?: Array<{ id: string }> }
    expect(
      queueBody.orders?.some((o) => o.id === orderId),
      'order in kitchen queue',
    ).toBe(true)
  } finally {
    await setServiceMode(manager.apiContext, 'WAITER')
    await manager.apiContext.dispose().catch(() => {})
    await manager.context.close().catch(() => {})
    await chef.apiContext.dispose().catch(() => {})
    await chef.context.close().catch(() => {})
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
