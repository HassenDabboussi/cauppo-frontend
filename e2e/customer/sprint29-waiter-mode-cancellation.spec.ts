import {
  type APIRequestContext,
  type Browser,
  expect,
  request as playwrightRequest,
  test,
} from '@playwright/test'

import { WAITER_ORDERS_ENDPOINTS } from '../../contracts/rest/waiter-orders.contract'
import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { readSprint24AcceptedWaiterMetadata } from '../waiter/remediation/sprint24-waiter-proof-state'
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
  expect(resp.status(), 'organizer cart line').toBe(201)

  resp = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId, quantity: 1, selectedExtras: [] },
    },
  )
  expect(resp.status(), 'participant cart line').toBe(201)

  resp = await organizer.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready: true },
    },
  )
  expect(resp.status(), 'organizer ready').toBe(200)

  resp = await participant.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready: true },
    },
  )
  expect(resp.status(), 'participant ready').toBe(200)

  const final = (await resp.json()) as { placedOrder?: { id?: string } | null }
  expect(final.placedOrder?.id, 'placed order id').toBeTruthy()
  return final.placedOrder?.id ?? ''
}

const readOrderStatus = async (session: CustomerSession, orderId: string) => {
  const resp = await session.apiContext.get(`/api/v1/customer/orders/${orderId}`)
  expect(resp.status()).toBe(200)
  const body = (await resp.json()) as { status?: string }
  return body.status ?? ''
}

const createWaiterApiContext = async (browser: Browser) => {
  const metadata = readSprint24AcceptedWaiterMetadata()
  expect(metadata?.waiterEmail, 'waiter metadata').toBeTruthy()

  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()
  await completeAppOwnedLogin(page, {
    email: metadata?.waiterEmail ?? '',
    password: 'Task6Waiter123!',
  })
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 60_000 })
    .toMatch(/\/role-picker|\/waiter/)

  if (new URL(page.url()).pathname === '/role-picker') {
    await page
      .locator('label')
      .filter({ has: page.getByRole('radio', { name: /waiter/i }) })
      .first()
      .click()
    await page.getByRole('button', { name: /^continue$/i }).click()
  }
  await expect
    .poll(async () => (await readStoredAuthSession(page)).activeRole?.selectedRole.role ?? null, {
      timeout: 60_000,
    })
    .toBe('WAITER')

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

const cancelOrder = async (session: CustomerSession, orderId: string) => {
  const resp = await session.apiContext.post(`/api/v1/orders/${orderId}/cancel`, { data: {} })
  return { status: resp.status(), body: (await resp.json()) as { error?: { message?: string } } }
}

test('organizer can cancel pending waiter-mode order', async ({ browser }) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Cancel')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)
    await joinSharedSession(participant, fixture.table.id)
    const orderId = await placeSharedOrder(organizer, participant, fixture.table.id, tableSessionId)

    expect(await readOrderStatus(organizer, orderId)).toBe('PENDING')

    const cancelResult = await cancelOrder(organizer, orderId)
    expect(cancelResult.status, 'organizer cancel').toBe(200)
    expect(await readOrderStatus(organizer, orderId)).toBe('CANCELLED')
  } finally {
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})

test('non-organizer participant is forbidden from cancelling table order', async ({ browser }) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-CancelNonOrg')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)
    await joinSharedSession(participant, fixture.table.id)
    const orderId = await placeSharedOrder(organizer, participant, fixture.table.id, tableSessionId)

    const cancelResult = await cancelOrder(participant, orderId)
    expect(cancelResult.status, 'participant cancel forbidden').toBe(403)
    expect(cancelResult.body.error?.message).toMatch(/organizer can cancel/i)
    expect(await readOrderStatus(organizer, orderId)).toBe('PENDING')
  } finally {
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})

test('accepted order cannot be cancelled by the organizer', async ({ browser }) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-CancelPostAccept')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')
  const waiter = await createWaiterApiContext(browser)

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)
    await joinSharedSession(participant, fixture.table.id)
    const orderId = await placeSharedOrder(organizer, participant, fixture.table.id, tableSessionId)

    const acceptResp = await waiter.apiContext.post(
      `/api${WAITER_ORDERS_ENDPOINTS.accept(orderId)}`,
      { data: {} },
    )
    expect([200, 409], 'waiter accept').toContain(acceptResp.status())

    await expect
      .poll(async () => readOrderStatus(organizer, orderId), { timeout: 30_000 })
      .toBe('ACCEPTED')

    const cancelResult = await cancelOrder(organizer, orderId)
    expect(cancelResult.status, 'post-accept cancel rejected').toBe(409)
  } finally {
    await waiter.apiContext.dispose().catch(() => {})
    await waiter.context.close().catch(() => {})
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
