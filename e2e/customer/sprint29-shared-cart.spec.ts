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

const joinSession = async (
  session: CustomerApiSession,
  tableSessionId: string,
  participationMode: 'SHARED_ORDER' | 'BROWSE_ONLY',
) => {
  const response = await session.apiContext.post(
    `/api/v1/customer/table-sessions/${tableSessionId}/participants`,
    {
      data: { participationMode },
    },
  )
  const body = (await response.json()) as JoinTableSessionSuccessResponse

  expect(response.status(), `join ${participationMode} response`).toBe(200)

  return body
}

const readSharedCart = async (session: CustomerApiSession, tableSessionId: string) => {
  const response = await session.apiContext.get(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
  )

  expect(response.status(), 'GET shared cart').toBe(200)

  return (await response.json()) as CustomerSharedCartResponse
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
    `POST shared cart line returned ${response.status()} with ${responseText}`,
  ).toBe(201)

  return JSON.parse(responseText) as CustomerSharedCartResponse
}

const updateSharedCartLine = async (
  session: CustomerApiSession,
  tableSessionId: string,
  lineId: string,
  quantity: number,
) =>
  session.apiContext.patch(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart/lines/${lineId}`,
    {
      data: { quantity, selectedExtras: [] },
    },
  )

const deleteSharedCartLine = async (
  session: CustomerApiSession,
  tableSessionId: string,
  lineId: string,
) =>
  session.apiContext.delete(
    `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart/lines/${lineId}`,
  )

const findOwnedLine = (cart: CustomerSharedCartResponse, participantId: string) => {
  const section = cart.participants.find(
    (participant) => participant.participantId === participantId,
  )

  expect(section, `participant section ${participantId}`).toBeTruthy()
  expect(section?.lines.length, `participant ${participantId} line count`).toBeGreaterThan(0)

  return section?.lines[0]
}

const resolveCustomerVisibleMenuItem = async (session: CustomerApiSession, tableId: string) => {
  const contextResponse = await session.apiContext.get(`/api/v1/tables/${tableId}/context`)

  expect(contextResponse.status(), 'customer table context').toBe(200)

  const context = (await contextResponse.json()) as { menuId?: string }

  expect(context.menuId, 'customer table context menu id').toBeTruthy()

  const menuResponse = await session.apiContext.get(`/api/v1/menus/${context.menuId}`)

  expect(menuResponse.status(), 'customer menu read').toBe(200)

  const menu = (await menuResponse.json()) as {
    categories?: Array<{
      items?: Array<{
        id: string
        isAvailable: boolean
        name: string
      }>
    }>
  }
  const candidates =
    menu.categories
      ?.flatMap((category) => category.items ?? [])
      .filter((candidate) => candidate.isAvailable) ?? []

  for (const candidate of candidates) {
    const detailResponse = await session.apiContext.get(
      `/api/v1/menus/${context.menuId}/items/${candidate.id}`,
    )

    if (detailResponse.status() === 200) {
      const detail = (await detailResponse.json()) as { id?: string; name?: string }

      return {
        id: detail.id ?? candidate.id,
        name: detail.name ?? candidate.name,
      }
    }
  }

  throw new Error(
    'No available customer-visible menu item resolved through the item-detail endpoint.',
  )
}

test('shared cart enforces participant ownership and browse-only restrictions', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Shared-Cart')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')
  const sharedParticipant = await createSprint29ApiOnlyCustomerSession(browser, 'secondary')
  const browseOnlyParticipant = await createSprint29ApiOnlyCustomerSession(browser, 'third')

  try {
    const createResponse = await organizer.apiContext.post('/api/v1/customer/table-sessions', {
      data: {
        participationMode: 'SHARED_ORDER',
        tableId: fixture.table.id,
      },
    })
    const createdSession = (await createResponse.json()) as JoinTableSessionSuccessResponse

    expect(createResponse.status(), 'first diner creates shared session').toBe(201)
    expect(createdSession.participant.role).toBe('ORGANIZER')
    expect(createdSession.participant.participationMode).toBe('SHARED_ORDER')

    const tableSessionId = createdSession.tableSession.id
    const organizerParticipantId = createdSession.participant.id
    const menuItem = await resolveCustomerVisibleMenuItem(organizer, fixture.table.id)
    const joinedShared = await joinSession(sharedParticipant, tableSessionId, 'SHARED_ORDER')
    const joinedBrowseOnly = await joinSession(browseOnlyParticipant, tableSessionId, 'BROWSE_ONLY')

    expect(joinedShared.participant.participationMode).toBe('SHARED_ORDER')
    expect(joinedBrowseOnly.participant.participationMode).toBe('BROWSE_ONLY')

    const organizerCart = await addSharedCartLine(organizer, tableSessionId, menuItem.id, 1)
    const organizerLine = findOwnedLine(organizerCart, organizerParticipantId)

    expect(organizerLine?.canEdit).toBe(true)
    expect(organizerLine?.canRemove).toBe(true)
    expect(organizerLine?.menuItemName).toBe(menuItem.name)

    const participantCart = await addSharedCartLine(
      sharedParticipant,
      tableSessionId,
      menuItem.id,
      2,
    )
    const participantLine = findOwnedLine(participantCart, joinedShared.participant.id)
    const organizerLineForParticipant = findOwnedLine(participantCart, organizerParticipantId)

    expect(participantLine?.canEdit).toBe(true)
    expect(participantLine?.canRemove).toBe(true)
    expect(organizerLineForParticipant?.canEdit).toBe(false)
    expect(organizerLineForParticipant?.canRemove).toBe(false)

    const crossEdit = await updateSharedCartLine(
      sharedParticipant,
      tableSessionId,
      organizerLine?.id ?? '',
      3,
    )
    const crossEditBody = (await crossEdit.json()) as { error?: { code?: string } }

    expect(crossEdit.status(), 'participant cannot edit organizer line').toBe(403)
    expect(crossEditBody.error?.code).toBe('CART_LINE_OWNERSHIP_FORBIDDEN')

    const editOwnLine = await updateSharedCartLine(
      sharedParticipant,
      tableSessionId,
      participantLine?.id ?? '',
      3,
    )
    const editedCart = (await editOwnLine.json()) as CustomerSharedCartResponse

    expect(editOwnLine.status(), 'participant can edit own line').toBe(200)
    expect(findOwnedLine(editedCart, joinedShared.participant.id)?.quantity).toBe(3)

    const crossDelete = await deleteSharedCartLine(
      sharedParticipant,
      tableSessionId,
      organizerLine?.id ?? '',
    )
    const crossDeleteBody = (await crossDelete.json()) as { error?: { code?: string } }

    expect(crossDelete.status(), 'participant cannot delete organizer line').toBe(403)
    expect(crossDeleteBody.error?.code).toBe('CART_LINE_OWNERSHIP_FORBIDDEN')

    const deleteOwnLine = await deleteSharedCartLine(
      sharedParticipant,
      tableSessionId,
      participantLine?.id ?? '',
    )
    const deletedCart = (await deleteOwnLine.json()) as CustomerSharedCartResponse
    const participantSectionAfterDelete = deletedCart.participants.find(
      (participant) => participant.participantId === joinedShared.participant.id,
    )

    expect(deleteOwnLine.status(), 'participant can delete own line').toBe(200)
    expect(participantSectionAfterDelete?.lines).toHaveLength(0)

    const browseOnlyAdd = await browseOnlyParticipant.apiContext.post(
      `/api/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
      {
        data: { menuItemId: menuItem.id, quantity: 1, selectedExtras: [] },
      },
    )
    const browseOnlyBody = (await browseOnlyAdd.json()) as { error?: { code?: string } }

    expect(browseOnlyAdd.status(), 'browse-only cannot add shared-cart line').toBe(409)
    expect(browseOnlyBody.error?.code).toBe('PARTICIPATION_MODE_BLOCKED')

    await browseOnlyParticipant.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(browseOnlyParticipant.page.getByText(/browse only/i).first()).toBeVisible({
      timeout: 30_000,
    })
    await expect(
      browseOnlyParticipant.page.getByRole('button', { name: /add to cart/i }),
    ).toHaveCount(0)

    const finalCart = await readSharedCart(organizer, tableSessionId)
    const finalOrganizerLine = findOwnedLine(finalCart, organizerParticipantId)

    expect(finalOrganizerLine?.id).toBe(organizerLine?.id)
    expect(finalCart.tableTotal).toBeGreaterThan(0)
  } finally {
    await disposeSprint29CustomerSession(browseOnlyParticipant)
    await disposeSprint29CustomerSession(sharedParticipant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
