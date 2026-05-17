import { type Browser, expect, request as playwrightRequest, test } from '@playwright/test'

import { WAITER_ORDERS_ENDPOINTS } from '../../contracts/rest/waiter-orders.contract'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { readSprint24AcceptedWaiterMetadata } from '../waiter/remediation/sprint24-waiter-proof-state'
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

  const final = (await resp.json()) as { placedOrder?: { id?: string } | null }
  expect(final.placedOrder?.id).toBeTruthy()
  return final.placedOrder?.id ?? ''
}

const createWaiterSession = async (browser: Browser) => {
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

  return { apiContext, context, page }
}

test('waiter sees shared table order with grouping, participant sections, and accepts it', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Waiter')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')
  const waiter = await createWaiterSession(browser)

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)
    await joinSharedSession(participant, fixture.table.id)
    const orderId = await placeSharedOrder(organizer, participant, fixture.table.id, tableSessionId)

    await waiter.page.goto('/waiter/orders')
    await expect(waiter.page.getByRole('heading', { name: 'Orders' })).toBeVisible({
      timeout: 30_000,
    })

    const orderButton = waiter.page
      .getByRole('button', { name: new RegExp(orderId.slice(0, 8)) })
      .first()
    await expect(orderButton).toBeVisible({ timeout: 30_000 })

    await expect(orderButton.getByText('Shared table order')).toBeVisible()
    await expect(orderButton.getByText(/2 diners/)).toBeVisible()
    await expect(orderButton.getByText('Table total')).toBeVisible()

    const waiterOrdersResp = await waiter.apiContext.get('/api/v1/waiter/orders?tab=active')
    expect(waiterOrdersResp.status()).toBe(200)
    const waiterOrders = (await waiterOrdersResp.json()) as {
      orders?: Array<{
        id: string
        participantSections?: Array<{ role: string; displayName: string }>
      }>
    }
    const order = waiterOrders.orders?.find((o) => o.id === orderId)
    expect(order?.participantSections?.length, 'participant sections').toBe(2)
    expect(order.participantSections?.some((s) => s.role === 'ORGANIZER')).toBe(true)
    expect(order.participantSections?.some((s) => s.role === 'PARTICIPANT')).toBe(true)

    const acceptResp = await waiter.apiContext.post(
      `/api${WAITER_ORDERS_ENDPOINTS.accept(orderId)}`,
      { data: {} },
    )
    expect([200, 409], 'waiter accept').toContain(acceptResp.status())
  } finally {
    await waiter.apiContext.dispose().catch(() => {})
    await waiter.context.close().catch(() => {})
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
