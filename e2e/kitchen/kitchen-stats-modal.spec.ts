/**
 * Sprint 25 Remediation Task 7 Spec 6: Kitchen Stats And Detail Modal
 *
 * Verifies: a live queued order updates the kitchen header stats and opens the
 * real detail modal with seeded order data on the compose-backed lane.
 */
import { expect, test as base } from '@playwright/test'

import { KITCHEN_ENDPOINTS } from '../../contracts/rest/kitchen.contract'
import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createActiveRoleApiContext,
  createKitchenCertificationHarness,
  disposeKitchenCertificationHarness,
  openChefKitchenPage,
  seedAcceptedWaiterOrder,
} from './remediation-proof-helpers'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('kitchen header stats and order detail modal reflect a live queued order', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    const { table, menuItem } = await seedAcceptedWaiterOrder(harness, 'Modal')

    await openChefKitchenPage(harness.chefPage)

    const chefApiContext = await createActiveRoleApiContext(harness.chefPage)
    const statsResponse = await chefApiContext.get(`/api${KITCHEN_ENDPOINTS.stats}`)
    expect(statsResponse.status()).toBe(200)
    const statsBody = (await statsResponse.json()) as { queueCount: number }

    await expect
      .poll(async () => (await harness.chefPage.getByRole('banner').textContent()) ?? '', {
        timeout: 20_000,
      })
      .toMatch(new RegExp(`${statsBody.queueCount}\\s*Queue`))

    const queuedCard = harness.chefPage
      .locator('div[role="button"]')
      .filter({
        hasText: table.number,
      })
      .first()

    await expect(queuedCard).toContainText(menuItem.itemName, { timeout: 20_000 })
    await queuedCard.click()

    const orderModal = harness.chefPage.getByRole('dialog')
    await expect(orderModal).toBeVisible({ timeout: 20_000 })
    await expect(orderModal).toContainText(table.number)
    await expect(orderModal).toContainText('Queue')
    await expect(orderModal).toContainText(menuItem.itemName)

    await orderModal.getByRole('button', { name: /close modal/i }).click()
    await expect(orderModal).toHaveCount(0, { timeout: 20_000 })

    await chefApiContext.dispose().catch(() => {})
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
