import { expect } from '@playwright/test'

import {
  acceptCustomerOrder,
  createSprint27CustomerJourneyHarness,
  createSprint27WaiterTableAndMenu,
  disposeSprint27CustomerJourneyHarness,
  expectCurrentTimelineStep,
  markCustomerOrderReady,
  navigateScannerToTable,
  openPlacedOrderFromConfirmation,
  placeSharedOrderThroughUi,
  prepareCustomerOrder,
  serveCustomerOrder,
  sprint27CustomerTimeoutMs,
  test,
} from './sprint27-customer-proof'

test.describe.configure({ mode: 'serial', timeout: sprint27CustomerTimeoutMs })

test('sprint 27 customer active order page tracks realtime waiter-mode status progression', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)

  try {
    const { menuItem, table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Active-Order',
    )

    await navigateScannerToTable(harness.customerPage, table.id)
    await placeSharedOrderThroughUi(harness.customerPage, menuItem.itemName)
    const orderId = await openPlacedOrderFromConfirmation(harness.customerPage)

    await expectCurrentTimelineStep(harness.customerPage, 'PENDING')

    await acceptCustomerOrder(harness.waiterApiContext, orderId)
    await expectCurrentTimelineStep(harness.customerPage, 'ACCEPTED')

    await prepareCustomerOrder(harness.chefApiContext, orderId)
    await expectCurrentTimelineStep(harness.customerPage, 'PREPARING')

    await markCustomerOrderReady(harness.chefApiContext, orderId)
    await expectCurrentTimelineStep(harness.customerPage, 'READY')

    await serveCustomerOrder(harness.waiterApiContext, orderId)
    await expectCurrentTimelineStep(harness.customerPage, 'SERVED')
    await expect(
      harness.customerPage.getByRole('link', { name: /rate your experience/i }),
    ).toBeVisible({ timeout: 20_000 })
  } finally {
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})
