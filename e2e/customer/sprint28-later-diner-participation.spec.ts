import { expect, test } from '@playwright/test'

import {
  createSprint28CustomerSession,
  createSprint28TableFixture,
  disposeSprint28CustomerSession,
  disposeSprint28ManagerSession,
  resolveSprint28SecondaryCustomerCredentials,
  sprint28CustomerProductTimeoutMs,
} from './sprint28-customer-product-proof'

type ParticipationMode = 'BROWSE_ONLY' | 'SHARED_ORDER'

test.describe.configure({ mode: 'serial', timeout: sprint28CustomerProductTimeoutMs })

async function createTableWithOrganizer(
  browser: Parameters<typeof test>[0]['browser'],
  label: string,
) {
  const fixture = await createSprint28TableFixture(browser, label)
  const organizer = await createSprint28CustomerSession(browser)

  await organizer.page.goto(`/table/${fixture.table.id}/menu`)
  await expect(organizer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

  return {
    manager: fixture.manager,
    organizer,
    table: fixture.table,
  }
}

async function proveLaterDinerMode(
  browser: Parameters<typeof test>[0]['browser'],
  mode: ParticipationMode,
) {
  const label = `Sprint28-Later-${mode.toLowerCase().replace(/_/g, '-')}`
  const harness = await createTableWithOrganizer(browser, label)
  const secondCustomer = await createSprint28CustomerSession(
    browser,
    resolveSprint28SecondaryCustomerCredentials(),
  )

  try {
    await secondCustomer.page.goto(`/table/${harness.table.id}/menu`)

    await expect(
      secondCustomer.page.getByText(/choose once how you want to participate/i),
    ).toBeVisible({ timeout: 30_000 })

    if (mode === 'SHARED_ORDER') {
      await secondCustomer.page.getByRole('button', { name: /join shared session/i }).click()
    } else {
      await secondCustomer.page.getByRole('button', { name: /browse only/i }).click()
    }

    await expect
      .poll(async () => new URL(secondCustomer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${harness.table.id}/menu`)
    await expect(secondCustomer.page.getByPlaceholder('Search menu…')).toBeVisible({
      timeout: 30_000,
    })
    await expect(
      secondCustomer.page.getByText(/choose once how you want to participate/i),
    ).toHaveCount(0)

    if (mode === 'SHARED_ORDER') {
      await expect(secondCustomer.page.getByText(/shared order/i).first()).toBeVisible({
        timeout: 30_000,
      })
    } else {
      await expect(secondCustomer.page.getByText(/browse-only/i).first()).toBeVisible({
        timeout: 30_000,
      })
      await expect(secondCustomer.page.getByRole('button', { name: /add to cart/i })).toHaveCount(0)
    }
  } finally {
    await disposeSprint28CustomerSession(secondCustomer)
    await disposeSprint28CustomerSession(harness.organizer)
    await disposeSprint28ManagerSession(harness.manager)
  }
}

test('sprint 28 later diner chooses shared participation once and lands directly in menu', async ({
  browser,
}) => {
  await proveLaterDinerMode(browser, 'SHARED_ORDER')
})

test('sprint 28 later diner chooses browse-only once and lands directly in read-only menu', async ({
  browser,
}) => {
  await proveLaterDinerMode(browser, 'BROWSE_ONLY')
})
