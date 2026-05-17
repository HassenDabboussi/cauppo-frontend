/**
 * Sprint 25 Remediation Task 7 Spec 3: Mark Ready
 *
 * Verifies: a live WAITER-mode order can be moved from Cooking to Ready on the
 * compose-backed isolated-test lane and picks up the Ready helper copy.
 */
import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createKitchenCertificationHarness,
  disposeKitchenCertificationHarness,
  openChefKitchenPage,
  seedAcceptedWaiterOrder,
} from './remediation-proof-helpers'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('chef can mark a live cooking order ready and move it into the ready column', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    const { table, menuItem } = await seedAcceptedWaiterOrder(harness, 'Ready')

    await openChefKitchenPage(harness.chefPage)

    const orderCard = harness.chefPage
      .locator('div[role="button"]')
      .filter({
        hasText: table.number,
      })
      .first()

    const startCookingButton = orderCard
      .locator('button')
      .filter({ hasText: /Start Cooking/i })
      .first()
    await expect(startCookingButton).toBeVisible({ timeout: 20_000 })
    await startCookingButton.click()

    const markReadyButton = orderCard
      .locator('button')
      .filter({ hasText: /Mark Ready/i })
      .first()
    await expect(markReadyButton).toBeVisible({ timeout: 20_000 })
    await markReadyButton.click()

    await expect(orderCard.locator('button').filter({ hasText: /Mark Ready/i })).toHaveCount(0, {
      timeout: 20_000,
    })
    await expect(orderCard).toContainText(menuItem.itemName, { timeout: 20_000 })
    await expect(orderCard).toContainText('Ready for pickup', { timeout: 20_000 })
    await expect(harness.chefPage.getByText('All caught up!')).toHaveCount(0)
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
