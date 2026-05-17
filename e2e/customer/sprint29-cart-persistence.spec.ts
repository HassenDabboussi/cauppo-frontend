import { expect, test } from '@playwright/test'

import type { CustomerSharedCartResponse } from '../../contracts/rest/customer-cart.contract'
import type { JoinTableSessionSuccessResponse } from '../../contracts/rest/menu.contract'
import {
  createSprint29ApiOnlyCustomerSession,
  createSprint29TableFixture,
  disposeSprint29CustomerSession,
  disposeSprint29TableFixture,
  sprint29TableOrderingTimeoutMs,
} from './sprint29-table-ordering-proof'

test.describe.configure({ mode: 'serial', timeout: sprint29TableOrderingTimeoutMs })

type CustomerApiSession = Awaited<ReturnType<typeof createSprint29ApiOnlyCustomerSession>>

const readActiveWorkspace = async (session: CustomerApiSession) =>
  session.page.evaluate(() => {
    const rawValue = window.localStorage.getItem('cauppo_customer_active_workspace_v1')

    return rawValue ? JSON.parse(rawValue) : null
  }) as Promise<{
    tableId?: string
    tableNumber?: string
    tableSessionId?: string
  } | null>

const createSharedSession = async (session: CustomerApiSession, tableId: string) => {
  const response = await session.apiContext.post('/api/v1/customer/table-sessions', {
    data: {
      participationMode: 'SHARED_ORDER',
      tableId,
    },
  })

  expect(response.status(), 'create shared table session').toBe(201)

  return (await response.json()) as JoinTableSessionSuccessResponse
}

const readCustomerMenuItem = async (session: CustomerApiSession, tableId: string) => {
  const contextResponse = await session.apiContext.get(`/api/v1/tables/${tableId}/context`)
  expect(contextResponse.status(), 'table context').toBe(200)
  const context = (await contextResponse.json()) as { menuId?: string }

  expect(context.menuId, 'menu id').toBeTruthy()

  const menuResponse = await session.apiContext.get(`/api/v1/menus/${context.menuId}`)
  expect(menuResponse.status(), 'menu read').toBe(200)
  const menu = (await menuResponse.json()) as {
    categories?: Array<{ items?: Array<{ id: string; isAvailable: boolean; name: string }> }>
  }
  const item = menu.categories
    ?.flatMap((category) => category.items ?? [])
    .find((candidate) => candidate.isAvailable)

  expect(item?.id, 'available menu item').toBeTruthy()

  return {
    id: item?.id ?? '',
    name: item?.name ?? '',
  }
}

const addSharedCartLine = async (
  session: CustomerApiSession,
  tableSessionId: string,
  menuItemId: string,
  quantity: number,
) => {
  const response = await session.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
    {
      data: { menuItemId, quantity, selectedExtras: [] },
    },
  )
  const responseText = await response.text()

  expect(
    response.status(),
    `add shared-cart line returned ${response.status()} with ${responseText}`,
  ).toBe(201)

  return JSON.parse(responseText) as CustomerSharedCartResponse
}

const readSharedCart = async (session: CustomerApiSession, tableSessionId: string) => {
  const response = await session.apiContext.get(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
  )

  expect(response.status(), 'read shared cart').toBe(200)

  return (await response.json()) as CustomerSharedCartResponse
}

test('shared cart persists across menu/cart refresh and does not leak across table sessions', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Cart-Persist')
  const isolatedFixture = await createSprint29TableFixture(browser, 'Sprint29-Cart-Isolated')
  const customer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')

  try {
    const createdSession = await createSharedSession(customer, fixture.table.id)
    const menuItem = await readCustomerMenuItem(customer, fixture.table.id)
    const tableSessionId = createdSession.tableSession.id
    const cart = await addSharedCartLine(customer, tableSessionId, menuItem.id, 2)
    const participantLine = cart.participants
      .flatMap((participant) => participant.lines)
      .find((line) => line.menuItemId === menuItem.id)

    expect(participantLine?.quantity).toBe(2)

    await customer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/menu`)
    await expect(customer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
    await expect
      .poll(async () => (await readActiveWorkspace(customer))?.tableSessionId ?? null, {
        timeout: 30_000,
      })
      .toBe(tableSessionId)

    await customer.page.reload()
    await expect(customer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
    await expect
      .poll(async () => (await readActiveWorkspace(customer))?.tableSessionId ?? null, {
        timeout: 30_000,
      })
      .toBe(tableSessionId)

    await customer.page.goto(`/table/${fixture.table.id}/cart`)
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/cart`)
    await expect(customer.page.getByText('Shared cart', { exact: true })).toBeVisible({
      timeout: 30_000,
    })
    await expect(customer.page.getByText(menuItem.name).first()).toBeVisible({ timeout: 30_000 })

    await customer.page.reload()
    await expect(customer.page.getByText('Shared cart', { exact: true })).toBeVisible({
      timeout: 30_000,
    })
    await expect(customer.page.getByText(menuItem.name).first()).toBeVisible({ timeout: 30_000 })

    await customer.page.getByRole('button', { name: /^hub$/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe('/profile/active-orders')
    await customer.page
      .getByRole('button', { name: /back to table/i })
      .first()
      .click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe(`/table/${fixture.table.id}/menu`)

    const isolatedSession = await createSharedSession(customer, isolatedFixture.table.id)
    const isolatedCart = await readSharedCart(customer, isolatedSession.tableSession.id)

    expect(isolatedCart.tableSessionId).toBe(isolatedSession.tableSession.id)
    expect(isolatedCart.tableTotal).toBe(0)
    expect(isolatedCart.participants.flatMap((participant) => participant.lines)).toHaveLength(0)

    const originalCart = await readSharedCart(customer, tableSessionId)
    const originalLine = originalCart.participants
      .flatMap((participant) => participant.lines)
      .find((line) => line.id === participantLine?.id)

    expect(originalLine?.quantity).toBe(2)
    expect(originalCart.tableTotal).toBe(cart.tableTotal)
  } finally {
    await disposeSprint29CustomerSession(customer)
    await disposeSprint29TableFixture(isolatedFixture)
    await disposeSprint29TableFixture(fixture)
  }
})
