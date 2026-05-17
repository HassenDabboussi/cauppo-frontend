/**
 * Sprint 25 Remediation Task 7 Spec 8: SELF_SERVICE Completion Empty State
 *
 * Verifies: a live SELF_SERVICE kitchen session with no completed orders shows
 * the compose-backed Done-panel empty copy through the real chef entry path.
 */
import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  clearCompletedOrdersForProofRestaurant,
  createActiveRoleApiContext,
  createCustomerOrder,
  createKitchenCertificationHarness,
  createOrderableMenuItem,
  createProofTable,
  disposeKitchenCertificationHarness,
  ensureServiceMode,
  openChefKitchenPage,
} from './remediation-proof-helpers'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('kitchen done panel shows self-service empty copy when completed orders are empty', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)
  let chefApiContext = null as Awaited<ReturnType<typeof createActiveRoleApiContext>> | null

  try {
    await ensureServiceMode(harness.managerApiContext, 'SELF_SERVICE')
    clearCompletedOrdersForProofRestaurant()

    const table = await createProofTable(harness.managerApiContext, 'SelfServiceEmpty')
    const menuItem = await createOrderableMenuItem(harness.managerApiContext)
    const order = await createCustomerOrder(
      harness.customerApiContext,
      table,
      menuItem,
      'SELF_SERVICE',
    )

    expect(order.status).toBe('ACCEPTED')

    await openChefKitchenPage(harness.chefPage)
    chefApiContext = await createActiveRoleApiContext(harness.chefPage)

    await expect
      .poll(
        async () => {
          const completedResponse = await chefApiContext.get('/api/v1/kitchen/orders/completed')
          if (completedResponse.status() !== 200) {
            return -1
          }

          const completedBody = (await completedResponse.json()) as {
            count?: number
          }

          return completedBody.count ?? -1
        },
        { timeout: 20_000 },
      )
      .toBe(0)

    const queuedCard = harness.chefPage
      .locator('div[role="button"]')
      .filter({
        hasText: table.number,
      })
      .first()
    await expect(queuedCard).toContainText(menuItem.itemName, { timeout: 20_000 })

    await expect
      .poll(
        async () => {
          const mainText = (await harness.chefPage.getByRole('main').textContent()) ?? ''
          return (
            mainText.includes('No orders completed yet') &&
            !mainText.includes('No orders served yet')
          )
        },
        { timeout: 20_000 },
      )
      .toBe(true)
  } finally {
    await chefApiContext?.dispose().catch(() => {})
    await disposeKitchenCertificationHarness(harness)
  }
})
