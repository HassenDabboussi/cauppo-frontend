import { expect } from '@playwright/test'

import {
  createAdditionalSprint27CustomerSession,
  createSprint27CustomerJourneyHarness,
  createSprint27WaiterTableAndMenu,
  disposeSprint27CustomerJourneyHarness,
  joinExistingSession,
  navigateScannerToTable,
  openMenuFromSession,
  sprint27CustomerTimeoutMs,
  startSharedSession,
  test,
} from './sprint27-customer-proof'

test.describe.configure({ mode: 'serial', timeout: sprint27CustomerTimeoutMs })

test('sprint 27 customer table session supports organizer create and second-phone shared join flow', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)
  const secondCustomer = await createAdditionalSprint27CustomerSession(
    browser,
    'sprint27.customer.shared',
  )

  try {
    const { table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Session-Shared',
    )

    await navigateScannerToTable(harness.customerPage, table.id)
    await startSharedSession(harness.customerPage)
    await expect(
      harness.customerPage.getByRole('main').getByText('Organizer', { exact: true }).first(),
    ).toBeVisible()
    await expect(
      harness.customerPage
        .getByRole('main')
        .getByText(/1 participant/i)
        .first(),
    ).toBeVisible()

    await navigateScannerToTable(secondCustomer.page, table.id)
    await expect(
      secondCustomer.page.getByRole('button', { name: 'Join Existing Session', exact: true }),
    ).toBeVisible()
    await joinExistingSession(secondCustomer.page, 'SHARED_ORDER')

    await expect(secondCustomer.page.getByText(/2 participants/i).first()).toBeVisible({
      timeout: 20_000,
    })
    await expect(
      secondCustomer.page.getByText('Organizer is managing the shared order', { exact: true }),
    ).toBeVisible()
    await expect(secondCustomer.page.getByText('SHARED_ORDER', { exact: true })).toBeVisible()
  } finally {
    await secondCustomer.context.close().catch(() => {})
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})

test('sprint 27 customer table session allows browse-only join while keeping ordering read-only', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)
  const secondCustomer = await createAdditionalSprint27CustomerSession(
    browser,
    'sprint27.customer.browse',
  )

  try {
    const { menuItem, table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Session-Browse',
    )

    await navigateScannerToTable(harness.customerPage, table.id)
    await startSharedSession(harness.customerPage)

    await navigateScannerToTable(secondCustomer.page, table.id)
    await joinExistingSession(secondCustomer.page, 'BROWSE_ONLY')
    await expect(secondCustomer.page.getByText(/you're browsing only/i)).toBeVisible({
      timeout: 20_000,
    })

    await openMenuFromSession(secondCustomer.page)
    await expect(secondCustomer.page.getByText(/browse-only mode/i)).toBeVisible({
      timeout: 20_000,
    })
    await secondCustomer.page.getByPlaceholder('Search menu…').fill(menuItem.itemName)
    await secondCustomer.page
      .getByRole('button', { name: new RegExp(`View ${menuItem.itemName}`, 'i') })
      .first()
      .click()
    await expect(secondCustomer.page.getByRole('button', { name: /add to cart/i })).toBeDisabled()
  } finally {
    await secondCustomer.context.close().catch(() => {})
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})
