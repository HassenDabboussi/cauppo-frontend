/**
 * Sprint 25 Remediation Task 7 Spec 4: Ready And Completion Panels
 *
 * Verifies: a live WAITER-mode order reaches SERVED state and refreshes the chef
 * completion panel with real Done-card content on the compose-backed lane.
 */
import { expect, test as base } from '@playwright/test'

import { WAITER_ORDERS_ENDPOINTS } from '../../contracts/rest/waiter-orders.contract'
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

test('kitchen done panel refreshes when a ready waiter-mode order is served', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)
  let chefApiContext = null as Awaited<ReturnType<typeof createActiveRoleApiContext>> | null

  try {
    const { table, menuItem, order } = await seedAcceptedWaiterOrder(harness, 'Done')

    await openChefKitchenPage(harness.chefPage)
    chefApiContext = await createActiveRoleApiContext(harness.chefPage)

    const orderCard = harness.chefPage
      .locator('div[role="button"]')
      .filter({
        hasText: table.number,
      })
      .first()

    await orderCard
      .locator('button')
      .filter({ hasText: /Start Cooking/i })
      .first()
      .click()
    await expect(
      orderCard
        .locator('button')
        .filter({ hasText: /Mark Ready/i })
        .first(),
    ).toBeVisible({ timeout: 20_000 })
    await orderCard
      .locator('button')
      .filter({ hasText: /Mark Ready/i })
      .first()
      .click()

    const serveOrderResponse = await harness.waiterApiContext.post(
      `/api${WAITER_ORDERS_ENDPOINTS.serve(order.id)}`,
      { data: {} },
    )
    expect(serveOrderResponse.status()).toBe(200)

    await expect
      .poll(
        async () => {
          const completedResponse = await chefApiContext.get('/api/v1/kitchen/orders/completed')
          if (completedResponse.status() !== 200) {
            return false
          }

          const completedBody = (await completedResponse.json()) as {
            orders?: Array<{ id: string; status: string }>
          }

          return (
            completedBody.orders?.some(
              (currentOrder) => currentOrder.id === order.id && currentOrder.status === 'SERVED',
            ) ?? false
          )
        },
        { timeout: 20_000 },
      )
      .toBe(true)

    await expect
      .poll(
        async () => {
          const mainText = (await harness.chefPage.getByRole('main').textContent()) ?? ''
          return (
            mainText.includes(table.number) &&
            mainText.includes('1 item') &&
            mainText.includes('Served at') &&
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
