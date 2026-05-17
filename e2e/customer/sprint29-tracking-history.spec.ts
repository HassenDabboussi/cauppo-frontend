import {
  type APIRequestContext,
  type Browser,
  expect,
  request as playwrightRequest,
  test,
} from '@playwright/test'

import { KITCHEN_ENDPOINTS } from '../../contracts/rest/kitchen.contract'
import { WAITER_ORDERS_ENDPOINTS } from '../../contracts/rest/waiter-orders.contract'
import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { readSprint24AcceptedWaiterMetadata } from '../waiter/remediation/sprint24-waiter-proof-state'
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

const joinSharedButtonName = /join shared (?:order|session)/i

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
  await expect(session.page.getByRole('button', { name: joinSharedButtonName })).toBeVisible({
    timeout: 30_000,
  })
  await session.page.getByRole('button', { name: joinSharedButtonName }).click()
  await expect(session.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
}

const readMenuItemId = async (session: CustomerSession, tableId: string) => {
  const contextResponse = await session.apiContext.get(`/api/v1/tables/${tableId}/context`)
  expect(contextResponse.status(), 'table context').toBe(200)
  const context = (await contextResponse.json()) as { menuId?: string }

  expect(context.menuId, 'menu id').toBeTruthy()

  const menuResponse = await session.apiContext.get(`/api/v1/menus/${context.menuId}`)
  expect(menuResponse.status(), 'menu read').toBe(200)
  const menu = (await menuResponse.json()) as {
    categories?: Array<{ items?: Array<{ id: string; isAvailable: boolean }> }>
  }
  const item = menu.categories
    ?.flatMap((category) => category.items ?? [])
    .find((candidate) => candidate.isAvailable)

  expect(item?.id, 'available menu item').toBeTruthy()

  return item?.id ?? ''
}

const addSharedCartLine = async (
  session: CustomerSession,
  tableSessionId: string,
  menuItemId: string,
) => {
  const response = await session.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId, quantity: 1, selectedExtras: [] },
    },
  )
  const responseText = await response.text()

  expect(
    response.status(),
    `add shared-cart line returned ${response.status()} with ${responseText}`,
  ).toBe(201)
}

const markReady = async (session: CustomerSession, tableSessionId: string) => {
  const response = await session.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready: true },
    },
  )
  const responseText = await response.text()

  expect(response.status(), `readiness returned ${response.status()} with ${responseText}`).toBe(
    200,
  )

  return JSON.parse(responseText) as { placedOrder?: { id?: string } | null }
}

const expectTrackingPage = async (session: CustomerSession, orderId: string) => {
  await expect(session.page).toHaveURL(new RegExp(`/order/${orderId}$`), { timeout: 30_000 })
  await expect(session.page.getByText(`Order #${orderId.slice(-6).toUpperCase()}`)).toBeAttached({
    timeout: 30_000,
  })
  await expect(session.page.getByText('PENDING', { exact: true })).toBeAttached({ timeout: 30_000 })
}

const expectHistoryDetail = async (session: CustomerSession, orderId: string) => {
  await session.page.goto('/profile/orders')
  await expect(session.page.getByRole('link', { name: /order history/i })).toBeVisible({
    timeout: 30_000,
  })
  const orderLink = session.page.locator(`a[href="/profile/orders/${orderId}"]`).first()
  await expect(orderLink).toBeVisible({ timeout: 30_000 })
  await expect(session.page.getByText('Completed', { exact: true }).first()).toBeVisible({
    timeout: 30_000,
  })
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
      'X-Cauppo-Active-Role': session.activeRole?.activeRoleSessionRef,
    },
  })

  return { apiContext, context }
}

test('track order and order history show the same table order for all attached participants', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Tracking')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  const waiterMetadata = readSprint24AcceptedWaiterMetadata()
  const chefMetadata = readSprint25AcceptedChefMetadata()

  expect(waiterMetadata?.waiterEmail, 'waiter metadata').toBeTruthy()
  expect(chefMetadata?.chefEmail, 'chef metadata').toBeTruthy()

  const waiter = await createStaffApiContext(
    browser,
    waiterMetadata?.waiterEmail ?? '',
    'Task6Waiter123!',
    'WAITER',
  )
  const chef = await createStaffApiContext(
    browser,
    chefMetadata?.chefEmail ?? '',
    'Task11Chef123!',
    'CHEF',
  )

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)
    await joinSharedSession(participant, fixture.table.id)
    const menuItemId = await readMenuItemId(organizer, fixture.table.id)

    await addSharedCartLine(organizer, tableSessionId, menuItemId)
    await addSharedCartLine(participant, tableSessionId, menuItemId)
    await markReady(organizer, tableSessionId)
    const finalReady = await markReady(participant, tableSessionId)
    const orderId = finalReady.placedOrder?.id ?? ''

    expect(orderId, 'placed order id').toBeTruthy()

    await organizer.page.getByRole('link', { name: 'Track Order', exact: true }).click()
    await expectTrackingPage(organizer, orderId)

    await participant.page.getByRole('link', { name: 'Track Order', exact: true }).click()
    await expectTrackingPage(participant, orderId)

    const acceptResponse = await waiter.apiContext.post(
      `/api${WAITER_ORDERS_ENDPOINTS.accept(orderId)}`,
      { data: {} },
    )
    expect([200, 409], `waiter accept returned ${acceptResponse.status()}`).toContain(
      acceptResponse.status(),
    )

    const prepareResponse = await chef.apiContext.post(
      `/api${KITCHEN_ENDPOINTS.prepare(orderId)}`,
      { data: {} },
    )
    expect(prepareResponse.status(), `chef prepare returned ${prepareResponse.status()}`).toBe(200)

    const readyResponse = await chef.apiContext.post(
      `/api${KITCHEN_ENDPOINTS.readyAction(orderId)}`,
      { data: {} },
    )
    expect(readyResponse.status(), `chef ready returned ${readyResponse.status()}`).toBe(200)

    const serveResponse = await waiter.apiContext.post(
      `/api${WAITER_ORDERS_ENDPOINTS.serve(orderId)}`,
      { data: {} },
    )
    expect(serveResponse.status(), `waiter serve returned ${serveResponse.status()}`).toBe(200)

    await expect
      .poll(
        async () => {
          const response = await organizer.apiContext.get(`/api/v1/customer/orders/${orderId}`)
          if (response.status() !== 200) {
            return null
          }
          const body = (await response.json()) as { status?: string }

          return body.status ?? null
        },
        { timeout: 30_000 },
      )
      .toBe('SERVED')

    await expectHistoryDetail(organizer, orderId)
    await expectHistoryDetail(participant, orderId)
  } finally {
    await waiter.apiContext.dispose().catch(() => {})
    await chef.apiContext.dispose().catch(() => {})
    await waiter.context.close().catch(() => {})
    await chef.context.close().catch(() => {})
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
