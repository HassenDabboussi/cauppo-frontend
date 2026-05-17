import { type Browser, expect, request as playwrightRequest, test } from '@playwright/test'
import { WAITER_ORDERS_ENDPOINTS } from '../../contracts/rest/waiter-orders.contract'
import { KITCHEN_ENDPOINTS } from '../../contracts/rest/kitchen.contract'
import { CASHIER_ENDPOINTS } from '../../contracts/rest/cashier.contract'
import { readStoredAuthSession, decodeJwtPayload } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { readSprint24AcceptedWaiterMetadata } from '../waiter/remediation/sprint24-waiter-proof-state'
import { readSprint25AcceptedChefMetadata } from '../kitchen/sprint25-kitchen-proof-state'
import { readSprint26AcceptedCashierMetadata } from './sprint26-cashier-proof-state'
import {
  createSprint29ApiOnlyCustomerSession,
  createSprint29TableFixture,
  disposeSprint29CustomerSession,
  disposeSprint29TableFixture,
  sprint29TableOrderingTimeoutMs,
} from '../customer/sprint29-table-ordering-proof'
import { completeAppOwnedLogin } from '../final-auth-proof'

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

const placeSharedOrder = async (
  organizer: CustomerSession,
  participant: CustomerSession,
  tableId: string,
  tableSessionId: string,
) => {
  const resp = await organizer.apiContext.get(`/api/v1/tables/${tableId}/context`)
  expect(resp.status()).toBe(200)
  const ctx = (await resp.json()) as { menuId?: string }

  const menuResp = await organizer.apiContext.get(`/api/v1/menus/${ctx.menuId}`)
  expect(menuResp.status()).toBe(200)
  const menu = (await menuResp.json()) as {
    categories?: Array<{ items?: Array<{ id: string; isAvailable: boolean }> }>
  }
  const item = menu.categories?.flatMap((c) => c.items ?? []).find((c) => c.isAvailable)
  expect(item?.id).toBeTruthy()

  let r = await organizer.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId: item?.id ?? '', quantity: 1, selectedExtras: [] },
    },
  )
  expect(r.status()).toBe(201)

  r = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId: item?.id ?? '', quantity: 1, selectedExtras: [] },
    },
  )
  expect(r.status()).toBe(201)

  r = await organizer.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    { data: { ready: true } },
  )
  expect(r.status()).toBe(200)

  r = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    { data: { ready: true } },
  )
  expect(r.status()).toBe(200)

  const final = (await r.json()) as { placedOrder?: { id?: string } | null }
  expect(final.placedOrder?.id).toBeTruthy()
  return final.placedOrder?.id ?? ''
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
    .toMatch(/\/role-picker|\/kitchen|\/waiter|\/cashier/)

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
  return {
    apiContext,
    context,
    userId: (decodeJwtPayload(session.tokenSet.accessToken).sub as string) ?? '',
  }
}

test('cashier sees served table order with participant sections and can mark it paid', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Cashier')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  const waiterMeta = readSprint24AcceptedWaiterMetadata()
  const chefMeta = readSprint25AcceptedChefMetadata()
  const cashierMeta = readSprint26AcceptedCashierMetadata()

  const waiter = await createStaffApiContext(
    browser,
    waiterMeta?.waiterEmail ?? '',
    'Task6Waiter123!',
    'WAITER',
  )
  const chef = await createStaffApiContext(
    browser,
    chefMeta?.chefEmail ?? '',
    'Task11Chef123!',
    'CHEF',
  )
  const cashier = await createStaffApiContext(
    browser,
    cashierMeta?.cashierEmail ?? '',
    'Task10Cashier123!',
    'CASHIER',
  )

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)

    await participant.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(participant.page.getByRole('button', { name: /join shared/i })).toBeVisible({
      timeout: 30_000,
    })
    await participant.page.getByRole('button', { name: /join shared/i }).click()
    await expect(participant.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    const orderId = await placeSharedOrder(organizer, participant, fixture.table.id, tableSessionId)

    let resp = await waiter.apiContext.post(`/api${WAITER_ORDERS_ENDPOINTS.accept(orderId)}`, {
      data: {},
    })
    expect([200, 409]).toContain(resp.status())

    resp = await chef.apiContext.post(`/api${KITCHEN_ENDPOINTS.prepare(orderId)}`, { data: {} })
    expect(resp.status()).toBe(200)

    resp = await chef.apiContext.post(`/api${KITCHEN_ENDPOINTS.readyAction(orderId)}`, { data: {} })
    expect(resp.status()).toBe(200)

    resp = await waiter.apiContext.post(`/api${WAITER_ORDERS_ENDPOINTS.serve(orderId)}`, {
      data: {},
    })
    expect(resp.status()).toBe(200)

    await expect
      .poll(
        async () => {
          const r = await organizer.apiContext.get(`/api/v1/customer/orders/${orderId}`)
          return r.status() === 200 ? (((await r.json()) as { status?: string }).status ?? '') : ''
        },
        { timeout: 30_000 },
      )
      .toBe('SERVED')

    const collectionResp = await cashier.apiContext.get(`/api${CASHIER_ENDPOINTS.collection}`)
    expect(collectionResp.status()).toBe(200)
    const collection = (await collectionResp.json()) as {
      orders?: Array<{
        id: string
        participantSections?: Array<{ role: string; displayName: string }>
      }>
    }
    const order = collection.orders?.find((o) => o.id === orderId)
    expect(order, 'order visible to cashier').toBeTruthy()
    expect(order?.participantSections?.length, 'participant sections').toBe(2)

    resp = await cashier.apiContext.post(`/api${CASHIER_ENDPOINTS.pay(orderId)}`, {
      data: { paid_by: cashier.userId },
    })
    const payRespText = await resp.text()
    expect(resp.status(), `cashier pay returned ${resp.status()} with ${payRespText}`).toBe(200)

    const paidResp = await cashier.apiContext.get(`/api${CASHIER_ENDPOINTS.collection}?status=PAID`)
    expect(paidResp.status()).toBe(200)
    const paid = (await paidResp.json()) as { orders?: Array<{ id: string }> }
    expect(
      paid.orders?.some((o) => o.id === orderId),
      'order in paid history',
    ).toBe(true)
  } finally {
    await cashier.apiContext.dispose().catch(() => {})
    await cashier.context.close().catch(() => {})
    await chef.apiContext.dispose().catch(() => {})
    await chef.context.close().catch(() => {})
    await waiter.apiContext.dispose().catch(() => {})
    await waiter.context.close().catch(() => {})
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
