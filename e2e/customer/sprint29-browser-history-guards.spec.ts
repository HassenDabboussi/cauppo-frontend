import { expect, test } from '@playwright/test'

import {
  createSprint29ApiOnlyCustomerSession,
  createSprint29TableFixture,
  disposeSprint29CustomerSession,
  disposeSprint29TableFixture,
  sprint29TableOrderingTimeoutMs,
} from './sprint29-table-ordering-proof'

test.describe.configure({ mode: 'serial', timeout: sprint29TableOrderingTimeoutMs })

test('direct navigation to scanner redirects to active table workspace', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-BackGuard')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')

  try {
    await organizer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await organizer.page.goto('/scanner')
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
    await expect(organizer.page).not.toHaveURL(/\/scanner/)
  } finally {
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})

test('browser back to scanner is blocked when an active table session exists', async ({
  browser,
}) => {
  const fixture = await createSprint29TableFixture(browser, 'Sprint29-BackGuard-Scanner')
  const organizer = await createSprint29ApiOnlyCustomerSession(browser, 'primary')

  try {
    await organizer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await organizer.page.goBack()
    await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })
    await expect(organizer.page).not.toHaveURL(/\/scanner/)
  } finally {
    await disposeSprint29CustomerSession(organizer)
    await disposeSprint29TableFixture(fixture)
  }
})
