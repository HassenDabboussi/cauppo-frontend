import { expect, test } from '@playwright/test'

import {
  createSprint29ApiOnlyCustomerSession,
  createSprint29TableFixture,
  disposeSprint29CustomerSession,
  disposeSprint29TableFixture,
  sprint29TableOrderingTimeoutMs,
} from './sprint29-table-ordering-proof'

test.describe.configure({ mode: 'serial', timeout: sprint29TableOrderingTimeoutMs })

test('bottom nav scan-again shows exit dialog during active session', async ({ browser }) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-ExitNav')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')

  try {
    await organizer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await organizer.page.getByRole('button', { name: /scan again/i }).click()
    await expect(organizer.page.getByRole('heading', { name: /scan another table/i })).toBeVisible({
      timeout: 10_000,
    })
    await organizer.page.getByRole('button', { name: /stay here/i }).click()
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 10_000 })
  } finally {
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})

test('hub scan-to-order shows exit dialog during active session', async ({ browser }) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-ExitHub')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')

  try {
    await organizer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await organizer.page.getByRole('button', { name: /hub/i }).click()
    await expect(organizer.page).toHaveURL('/profile/active-orders', { timeout: 10_000 })
    await expect(organizer.page.getByRole('button', { name: /scan to order/i })).toBeVisible({
      timeout: 10_000,
    })

    await organizer.page.getByRole('button', { name: /scan to order/i }).click()
    await expect(organizer.page.getByRole('heading', { name: /scan another table/i })).toBeVisible({
      timeout: 10_000,
    })
    await organizer.page.getByRole('button', { name: /stay here/i }).click()
    await expect(organizer.page).toHaveURL('/profile/active-orders', { timeout: 10_000 })
  } finally {
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})

test('logout shows exit dialog during active session', async ({ browser }) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-ExitLogout')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')

  try {
    await organizer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await organizer.page.getByRole('button', { name: /hub/i }).click()
    await expect(organizer.page).toHaveURL('/profile/active-orders', { timeout: 10_000 })

    await organizer.page.getByRole('button', { name: /log out/i }).click()
    await expect(
      organizer.page.getByRole('heading', { name: /log out and leave this session/i }),
    ).toBeVisible({ timeout: 10_000 })
    await organizer.page.getByRole('button', { name: /stay here/i }).click()
    await expect(organizer.page).toHaveURL('/profile/active-orders', { timeout: 10_000 })
  } finally {
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
