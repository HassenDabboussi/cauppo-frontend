import { expect, test } from '@playwright/test'

import type { CustomerSharedCartResponse } from '../../contracts/rest/customer-cart.contract'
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
  await expect
    .poll(async () => await readActiveWorkspace(session), { timeout: 30_000 })
    .toMatchObject({ participantRole: 'PARTICIPANT', tableId })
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

const readSession = async (session: CustomerApiSession, tableSessionId: string) => {
  const response = await session.apiContext.get(`/api/v1/customer/table-sessions/${tableSessionId}`)

  expect(response.status(), 'read customer table session').toBe(200)

  return (await response.json()) as {
    placedOrder: {
      id: string
      participantSections: Array<{ participantId: string; ready?: boolean }>
      totalPrice: number
    } | null
    sharedCart: {
      participants: Array<{
        participantId: string
        ready: boolean
        role: TableSessionParticipantRole
      }>
    }
    tableSession: { status: string }
  }
}

const readParticipantIdByRole = async (
  session: CustomerApiSession,
  tableSessionId: string,
  role: TableSessionParticipantRole,
) => {
  const snapshot = await readSession(session, tableSessionId)
  const participant = snapshot.sharedCart.participants.find((candidate) => candidate.role === role)

  expect(participant?.participantId, `${role} participant id`).toBeTruthy()

  return participant?.participantId ?? ''
}

const expectParticipantReady = async (
  session: CustomerApiSession,
  tableSessionId: string,
  participantId: string,
  ready: boolean,
) => {
  await expect
    .poll(
      async () => {
        const snapshot = await readSession(session, tableSessionId)

        return (
          snapshot.sharedCart.participants.find(
            (participant) => participant.participantId === participantId,
          )?.ready ?? null
        )
      },
      { timeout: 30_000 },
    )
    .toBe(ready)
}

const openAttachedCart = async (session: CustomerApiSession, tableId: string) => {
  const notificationSocketPromise = session.page.waitForEvent('websocket', {
    predicate: (websocket) => new URL(websocket.url()).pathname === '/v1/ws',
    timeout: 30_000,
  })

  await session.page.goto(`/table/${tableId}/cart`)
  await notificationSocketPromise
  await expect(session.page.getByText('Shared cart')).toBeVisible({ timeout: 30_000 })
  await expect(session.page.getByRole('button', { name: /ready to order/i })).toBeVisible()
}

const expectOrderConfirmation = async (
  session: CustomerApiSession,
  tableId: string,
  placedOrderId: string,
) => {
  await expect(session.page).toHaveURL(new RegExp(`/table/${tableId}/(?:cart|menu)$`))
  await expect(session.page.getByRole('heading', { name: /you're all set/i })).toBeVisible({
    timeout: 30_000,
  })
  await expect(
    session.page.getByRole('link', { name: 'Track Order', exact: true }),
  ).toHaveAttribute('href', `/order/${placedOrderId}`)
}

const markReadyFromCart = async (session: CustomerApiSession, tableSessionId: string) => {
  const readinessResponsePromise = session.page.waitForResponse((response) => {
    const request = response.request()

    return (
      request.method() === 'POST' &&
      response.url().includes(`/table-sessions/${tableSessionId}/readiness`)
    )
  })

  await session.page.getByRole('button', { name: /ready to order/i }).click()

  const response = await readinessResponsePromise
  const responseText = await response.text()

  expect(
    response.status(),
    `browser readiness returned ${response.status()} with ${responseText}`,
  ).toBe(200)

  return JSON.parse(responseText) as UpdateCustomerSessionReadinessSuccessResponse
}

test('readiness is non-final until all shared participants are ready and final readiness places one table order', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Readiness')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const participant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')

  try {
    const tableSessionId = await startOrganizerSessionFromUi(organizer, fixture.table.id)
    await joinSharedSessionFromUi(participant, fixture.table.id)

    const organizerParticipantId = await readParticipantIdByRole(
      organizer,
      tableSessionId,
      'ORGANIZER',
    )
    const participantId = await readParticipantIdByRole(participant, tableSessionId, 'PARTICIPANT')
    const menuItem = await readCustomerMenuItem(organizer, fixture.table.id)

    await addSharedCartLine(organizer, tableSessionId, menuItem.id, 1)
    await addSharedCartLine(participant, tableSessionId, menuItem.id, 1)

    const organizerReady = await markReady(organizer, tableSessionId, true)

    expect(organizerReady.ready).toBe(true)
    expect(organizerReady.placedOrder).toBeNull()
    await expectParticipantReady(organizer, tableSessionId, organizerParticipantId, true)
    await expectParticipantReady(organizer, tableSessionId, participantId, false)

    await addSharedCartLine(organizer, tableSessionId, menuItem.id, 1)
    await expectParticipantReady(organizer, tableSessionId, organizerParticipantId, false)
    await expectParticipantReady(organizer, tableSessionId, participantId, false)

    const organizerReadyAgain = await markReady(organizer, tableSessionId, true)

    expect(organizerReadyAgain.placedOrder).toBeNull()

    await openAttachedCart(organizer, fixture.table.id)
    await openAttachedCart(participant, fixture.table.id)

    const finalReady = await markReadyFromCart(participant, tableSessionId)

    expect(finalReady.ready).toBe(true)
    expect(finalReady.placedOrder?.id, 'placed order id').toBeTruthy()
    expect(finalReady.placedOrder?.participantSections).toHaveLength(2)

    const placedOrderId = finalReady.placedOrder?.id ?? ''
    const organizerSession = await readSession(organizer, tableSessionId)
    const participantSession = await readSession(participant, tableSessionId)

    expect(organizerSession.tableSession.status).toBe('COMPLETED')
    expect(participantSession.tableSession.status).toBe('COMPLETED')
    expect(organizerSession.placedOrder?.id).toBe(placedOrderId)
    expect(participantSession.placedOrder?.id).toBe(placedOrderId)

    await expectOrderConfirmation(organizer, fixture.table.id, placedOrderId)
    await expectOrderConfirmation(participant, fixture.table.id, placedOrderId)
  } finally {
    await disposeSprint29CustomerSession(participant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
