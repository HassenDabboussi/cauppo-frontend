import { expect, test } from '@playwright/test'

import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import {
  createSprint29CustomerSession,
  createSprint29TableFixture,
  disposeSprint29CustomerSession,
  disposeSprint29TableFixture,
  resolveSprint29CustomerCredentials,
  sprint29TableOrderingTimeoutMs,
} from './sprint29-table-ordering-proof'

test.describe.configure({ mode: 'serial', timeout: sprint29TableOrderingTimeoutMs })

const joinSharedButtonName = /join shared (?:order|session)/i
const browseOnlyOption = (page: import('@playwright/test').Page) =>
  page
    .getByRole('button')
    .filter({ hasText: /browse the menu without placing an order/i })
    .first()
const readActiveWorkspace = async (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const rawValue = window.localStorage.getItem('cauppo_customer_active_workspace_v1')

    return rawValue ? JSON.parse(rawValue) : null
  }) as Promise<{
    participantRole?: string | null
    tableId?: string
    tableSessionId?: string
  } | null>

test('sprint 29 scanner and hub entry use single-role customer auth without role picker', async ({
  page,
}) => {
  const credentials = resolveSprint29CustomerCredentials('primary')

  await completeAppOwnedLogin(page, credentials)

  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/scanner')
  expect(new URL(page.url()).pathname).not.toBe('/role-picker')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((role) => role.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  await expect(page.getByRole('heading', { name: /scan your table qr/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /open customer hub/i })).toBeVisible()

  await page.getByRole('button', { name: /open customer hub/i }).click()
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 20_000 })
    .toBe('/profile/active-orders')
  await expect(page.getByText('Customer Hub', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Live Now', exact: true }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: /order history/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /feedbacks/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /account/i })).toBeVisible()

  await page
    .getByRole('button', { name: /scan to order/i })
    .first()
    .click()
  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 20_000 }).toBe('/scanner')
})

test('sprint 29 table entry auto-starts one shared session and offers only shared or browse-only joins', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-Table-Entry')
  const organizer = await createSprint29CustomerSession(browser, 'primary')
  const sharedParticipant = await createSprint29CustomerSession(browser, 'secondary')
  const browseParticipant = await createSprint29CustomerSession(browser, 'third')

  try {
    await organizer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect
      .poll(async () => new URL(organizer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/menu`)
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
    await expect
      .poll(async () => (await readActiveWorkspace(organizer.page))?.participantRole ?? null, {
        timeout: 30_000,
      })
      .toBe('ORGANIZER')
    await expect
      .poll(async () => (await readActiveWorkspace(organizer.page))?.tableSessionId ?? null, {
        timeout: 30_000,
      })
      .toBeTruthy()
    await expect(organizer.page.getByText(/independent/i)).toHaveCount(0)
    await expect(organizer.page.getByRole('button', { name: /independent/i })).toHaveCount(0)

    await sharedParticipant.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(
      sharedParticipant.page.getByText(/choose once how you want to participate/i),
    ).toBeVisible({
      timeout: 30_000,
    })
    await expect(
      sharedParticipant.page.getByRole('button', { name: joinSharedButtonName }),
    ).toBeVisible()
    await expect(browseOnlyOption(sharedParticipant.page)).toBeVisible()
    await expect(sharedParticipant.page.getByText(/independent/i)).toHaveCount(0)
    await expect(sharedParticipant.page.getByRole('button', { name: /independent/i })).toHaveCount(
      0,
    )
    await sharedParticipant.page.getByRole('button', { name: joinSharedButtonName }).click()
    await expect
      .poll(async () => new URL(sharedParticipant.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/menu`)
    await expect
      .poll(
        async () => (await readActiveWorkspace(sharedParticipant.page))?.participantRole ?? null,
        {
          timeout: 30_000,
        },
      )
      .toBe('PARTICIPANT')
    await expect(sharedParticipant.page.getByPlaceholder('Search menu…')).toBeVisible({
      timeout: 30_000,
    })

    await browseParticipant.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(
      browseParticipant.page.getByText(/choose once how you want to participate/i),
    ).toBeVisible({
      timeout: 30_000,
    })
    await expect(
      browseParticipant.page.getByRole('button', { name: joinSharedButtonName }),
    ).toBeVisible()
    await expect(browseOnlyOption(browseParticipant.page)).toBeVisible()
    await expect(browseParticipant.page.getByText(/independent/i)).toHaveCount(0)
    await expect(browseParticipant.page.getByRole('button', { name: /independent/i })).toHaveCount(
      0,
    )
    await browseOnlyOption(browseParticipant.page).click()
    await expect
      .poll(async () => new URL(browseParticipant.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/menu`)
    await expect(browseParticipant.page.getByPlaceholder('Search menu…')).toBeVisible({
      timeout: 30_000,
    })
    await expect(browseParticipant.page.getByText(/browse only/i).first()).toBeVisible({
      timeout: 30_000,
    })
    await expect(browseParticipant.page.getByRole('button', { name: /add to cart/i })).toHaveCount(
      0,
    )
  } finally {
    await disposeSprint29CustomerSession(browseParticipant)
    await disposeSprint29CustomerSession(sharedParticipant)
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
