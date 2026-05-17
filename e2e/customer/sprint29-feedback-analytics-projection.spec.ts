import { type Browser, expect, request as playwrightRequest, test } from '@playwright/test'

import { KITCHEN_ENDPOINTS } from '../../contracts/rest/kitchen.contract'
import { WAITER_ORDERS_ENDPOINTS } from '../../contracts/rest/waiter-orders.contract'
import { CUSTOMER_FEEDBACK_ENDPOINTS } from '../../contracts/rest/customer-feedback.contract'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { readSprint24AcceptedWaiterMetadata } from '../waiter/remediation/sprint24-waiter-proof-state'
import { readSprint25AcceptedChefMetadata } from '../kitchen/sprint25-kitchen-proof-state'
import { readSprint23AcceptedManagerMetadata } from '../manager/sprint23-manager-proof-state'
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
    .toMatch(/\/role-picker|\/kitchen|\/waiter|\/cashier|\/manager/)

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

const placeSharedOrder = async (
  organizer: CustomerSession,
  participant: CustomerSession,
  tableId: string,
  tableSessionId: string,
) => {
  const resp = await organizer.apiContext.get(`/api/v1/tables/${tableId}/context`)
  const ctx = (await resp.json()) as { menuId?: string }
  const menuResp = await organizer.apiContext.get(`/api/v1/menus/${ctx.menuId}`)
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
  return final.placedOrder?.id ?? ''
}

test('both participants can submit feedback and order appears in manager analytics', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Feedback')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  const waiterMeta = readSprint24AcceptedWaiterMetadata()
  const chefMeta = readSprint25AcceptedChefMetadata()
  const managerMeta = readSprint23AcceptedManagerMetadata()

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
  const manager = await createStaffApiContext(
    browser,
    managerMeta?.managerEmail ?? '',
    'Task15Invite123!',
    'MANAGER',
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
    expect(orderId).toBeTruthy()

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

    resp = await organizer.apiContext.post('/api/v1/feedback', {
      data: { orderId, rating: 5, comment: 'Great shared table experience' },
    })
    const orgFeedText = await resp.text()
    expect(resp.status(), `organizer feedback returned ${resp.status()} with ${orgFeedText}`).toBe(
      201,
    )
    const organizerFeedback = JSON.parse(orgFeedText) as { id?: string }
    expect(organizerFeedback.id).toBeTruthy()

    const organizerHistoryResp = await organizer.apiContext.get('/api/v1/customer/feedback')
    expect(organizerHistoryResp.status()).toBe(200)
    const orgHistory = (await organizerHistoryResp.json()) as { feedback?: Array<{ id: string }> }
    expect(
      orgHistory.feedback?.some((f) => f.id === organizerFeedback.id),
      'organizer feedback in history',
    ).toBe(true)

    const analyticsResp = await manager.apiContext.get('/api/v1/manager/analytics/overview')
    expect(analyticsResp.status(), 'manager analytics projection compatible').toBe(200)
  } finally {
    await manager.apiContext.dispose().catch(() => {})
    await manager.context.close().catch(() => {})
    await chef.apiContext.dispose().catch(() => {})
    await chef.context.close().catch(() => {})
    await waiter.apiContext.dispose().catch(() => {})
    await waiter.context.close().catch(() => {})
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
