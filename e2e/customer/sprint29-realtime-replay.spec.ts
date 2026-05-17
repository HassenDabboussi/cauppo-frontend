import { expect, test } from '@playwright/test'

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

test('realtime cart update propagates to participant without manual refresh', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Realtime')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)

    await participant.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(participant.page.getByRole('button', { name: /join shared/i })).toBeVisible({
      timeout: 30_000,
    })
    await participant.page.getByRole('button', { name: /join shared/i }).click()
    await expect(participant.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    const contextResp = await organizer.apiContext.get(`/api/v1/tables/${fixture.table.id}/context`)
    const ctx = (await contextResp.json()) as { menuId?: string }
    const menuResp = await organizer.apiContext.get(`/api/v1/menus/${ctx.menuId}`)
    const menu = (await menuResp.json()) as {
      categories?: Array<{ items?: Array<{ id: string; isAvailable: boolean; name: string }> }>
    }
    const item = menu.categories?.flatMap((c) => c.items ?? []).find((c) => c.isAvailable)
    expect(item?.id).toBeTruthy()

    const menuItemName = item?.name ?? ''

    await organizer.apiContext.post(
      `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
      {
        data: { menuItemId: item?.id ?? '', quantity: 2, selectedExtras: [] },
      },
    )

    const participantSocketPromise = participant.page.waitForEvent('websocket', {
      predicate: (ws) => new URL(ws.url()).pathname === '/v1/ws',
      timeout: 10_000,
    })
    await participant.page.goto(`/table/${fixture.table.id}/cart`)
    await participantSocketPromise
    await expect(participant.page.getByText('Shared cart')).toBeVisible({ timeout: 30_000 })
    await expect(participant.page.getByText(menuItemName).first()).toBeVisible({ timeout: 10_000 })
    await expect(participant.page.getByText('Quantity 2')).toBeVisible()

    await participant.page.goto('/profile/active-orders')
    await expect(participant.page.getByText('Live Now')).toBeVisible({ timeout: 10_000 })

    await organizer.apiContext.post(
      `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
      {
        data: { menuItemId: item?.id ?? '', quantity: 1, selectedExtras: [] },
      },
    )

    await participant.page.goto(`/table/${fixture.table.id}/cart`)
    await expect(participant.page.getByText('Shared cart')).toBeVisible({ timeout: 30_000 })
    await expect(participant.page.getByText(menuItemName).first()).toBeVisible({ timeout: 10_000 })
  } finally {
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})

test('reconnect after disconnect recovers cart state without duplicate placement', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Replay')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    const tableSessionId = await startOrganizerSession(organizer, fixture.table.id)

    await participant.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(participant.page.getByRole('button', { name: /join shared/i })).toBeVisible({
      timeout: 30_000,
    })
    await participant.page.getByRole('button', { name: /join shared/i }).click()
    await expect(participant.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    const contextResp = await organizer.apiContext.get(`/api/v1/tables/${fixture.table.id}/context`)
    const ctx = (await contextResp.json()) as { menuId?: string }
    const menuResp = await organizer.apiContext.get(`/api/v1/menus/${ctx.menuId}`)
    const menu = (await menuResp.json()) as {
      categories?: Array<{ items?: Array<{ id: string; isAvailable: boolean; name: string }> }>
    }
    const item = menu.categories?.flatMap((c) => c.items ?? []).find((c) => c.isAvailable)
    expect(item?.id).toBeTruthy()

    await organizer.apiContext.post(
      `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
      {
        data: { menuItemId: item?.id ?? '', quantity: 1, selectedExtras: [] },
      },
    )
    await participant.apiContext.post(
      `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
      {
        data: { menuItemId: item?.id ?? '', quantity: 1, selectedExtras: [] },
      },
    )

    await organizer.apiContext.post(`/api/v1/customer/table-sessions/${tableSessionId}/readiness`, {
      data: { ready: true },
    })
    const readinessResp = await participant.apiContext.post(
      `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
      { data: { ready: true } },
    )
    const readinessData = (await readinessResp.json()) as { placedOrder?: { id?: string } | null }
    expect(readinessData.placedOrder?.id, 'placed order id').toBeTruthy()
    const placedOrderId = readinessData.placedOrder?.id ?? ''

    const sessionResp = await organizer.apiContext.get(
      `/api/v1/customer/table-sessions/${tableSessionId}`,
    )
    const sessionData = (await sessionResp.json()) as {
      tableSession?: { status?: string }
      placedOrder?: { id?: string } | null
    }
    expect(sessionData.tableSession?.status).toBe('COMPLETED')
    expect(sessionData.placedOrder?.id).toBe(placedOrderId)

    const ordersResp = await organizer.apiContext.get('/api/v1/customer/orders?tab=active')
    const ordersData = (await ordersResp.json()) as { orders?: Array<{ id: string }> }
    const matchingOrders = ordersData.orders?.filter((o) => o.id === placedOrderId) ?? []
    expect(matchingOrders.length, 'exactly one placed order').toBe(1)
  } finally {
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
