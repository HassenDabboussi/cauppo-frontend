import { expect, test } from '@playwright/test'

import type { TableSessionParticipantRole } from '../../contracts/rest/menu.contract'
import type { UpdateCustomerSessionReadinessSuccessResponse } from '../../contracts/rest/customer-session.contract'
import {
  createSprint29ApiOnlyCustomerSession,
  createSprint29TableFixture,
  disposeSprint29CustomerSession,
  disposeSprint29TableFixture,
  sprint29TableOrderingTimeoutMs,
} from './sprint29-table-ordering-proof'

test.describe.configure({ mode: 'serial', timeout: sprint29TableOrderingTimeoutMs })

type CustomerApiSession = Awaited<ReturnType<typeof createSprint29ApiOnlyCustomerSession>>

const joinSharedButtonName = /join shared (?:order|session)/i

const readActiveWorkspace = async (session: CustomerApiSession) =>
  session.page.evaluate(() => {
    const rawValue = window.localStorage.getItem('cauppo_customer_active_workspace_v1')

    return rawValue ? JSON.parse(rawValue) : null
  }) as Promise<{
    participantRole?: TableSessionParticipantRole | null
    tableId?: string
    tableSessionId?: string
  } | null>

const startOrganizerSessionFromUi = async (session: CustomerApiSession, tableId: string) => {
  await session.page.goto(`/table/${tableId}/menu`)
  await expect(session.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

  await expect
    .poll(async () => await readActiveWorkspace(session), { timeout: 30_000 })
    .toMatchObject({ participantRole: 'ORGANIZER', tableId })

  const workspace = await readActiveWorkspace(session)

  expect(workspace?.tableSessionId, 'organizer table session id').toBeTruthy()

  return workspace?.tableSessionId ?? ''
}

const joinSharedSessionFromUi = async (session: CustomerApiSession, tableId: string) => {
  await session.page.goto(`/table/${tableId}/menu`)
  await expect(session.page.getByRole('button', { name: joinSharedButtonName })).toBeVisible({
    timeout: 30_000,
  })
  await session.page.getByRole('button', { name: joinSharedButtonName }).click()
  await expect(session.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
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

  return { id: item?.id ?? '', name: item?.name ?? '' }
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
}

const markReady = async (session: CustomerApiSession, tableSessionId: string, ready: boolean) => {
  const response = await session.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/readiness`,
    {
      data: { ready },
    },
  )
  const responseText = await response.text()

  expect(response.status(), `readiness returned ${response.status()} with ${responseText}`).toBe(
    200,
  )

  return JSON.parse(responseText) as UpdateCustomerSessionReadinessSuccessResponse
}

test('completed workspace is cleared after placement and cannot be re-entered', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Workspace')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    const tableSessionId = await startOrganizerSessionFromUi(organizer, fixture.table.id)
    await joinSharedSessionFromUi(participant, fixture.table.id)
    const menuItem = await readCustomerMenuItem(organizer, fixture.table.id)

    await addSharedCartLine(organizer, tableSessionId, menuItem.id, 1)
    await addSharedCartLine(participant, tableSessionId, menuItem.id, 1)
    await markReady(organizer, tableSessionId, true)
    const finalReady = await markReady(participant, tableSessionId, true)

    expect(finalReady.ready).toBe(true)
    expect(finalReady.placedOrder?.id, 'placed order id').toBeTruthy()

    await expect(organizer.page.getByRole('heading', { name: /you're all set/i })).toBeVisible({
      timeout: 30_000,
    })
    await expect(participant.page.getByRole('heading', { name: /you're all set/i })).toBeVisible({
      timeout: 30_000,
    })

    expect(await readActiveWorkspace(organizer), 'organizer workspace cleared').toBeNull()
    expect(await readActiveWorkspace(participant), 'participant workspace cleared').toBeNull()

    await organizer.page.goto(`/table/${fixture.table.id}/cart`)
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    const organizerWorkspace = await readActiveWorkspace(organizer)
    expect(organizerWorkspace?.tableSessionId, 'organizer new session id').toBeTruthy()
    expect(organizerWorkspace?.tableSessionId).not.toBe(tableSessionId)
    expect(organizerWorkspace?.participantRole).toBe('ORGANIZER')
  } finally {
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
