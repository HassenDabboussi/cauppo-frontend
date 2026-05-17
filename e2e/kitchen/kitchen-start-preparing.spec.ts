/**
 * Sprint 25 Remediation Task 7 Spec 2: Start Preparing
 *
 * Verifies: a live accepted WAITER-mode order can be moved from Queue to Cooking
 * through the kitchen card action on the compose-backed isolated-test lane.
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

test('chef can start cooking a live queued order and move it into the preparing column', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    const { table, menuItem } = await seedAcceptedWaiterOrder(harness, 'Prep')

    await openChefKitchenPage(harness.chefPage)

    const queuedCard = harness.chefPage
      .locator('div[role="button"]')
      .filter({
        hasText: table.number,
      })
      .first()

    await expect(queuedCard).toContainText(menuItem.itemName, { timeout: 20_000 })
    const startCookingButton = queuedCard
      .locator('button')
      .filter({ hasText: /Start Cooking/i })
      .first()
    await expect(startCookingButton).toBeVisible({ timeout: 20_000 })
    await startCookingButton.click()

    await expect(queuedCard.locator('button').filter({ hasText: /Start Cooking/i })).toHaveCount(
      0,
      { timeout: 20_000 },
    )

    const preparingCard = harness.chefPage
      .locator('div[role="button"]')
      .filter({
        hasText: table.number,
      })
      .first()

    await expect(preparingCard).toContainText(menuItem.itemName, { timeout: 20_000 })
    await expect(
      preparingCard
        .locator('button')
        .filter({ hasText: /Mark Ready/i })
        .first(),
    ).toBeVisible({ timeout: 20_000 })
    await expect(harness.chefPage.getByText('Nothing cooking')).toHaveCount(0)
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
