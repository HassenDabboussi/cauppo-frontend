import { expect } from '@playwright/test'

import {
  acceptCustomerOrder,
  createActiveCodePromotion,
  createSprint27CustomerJourneyHarness,
  createSprint27WaiterTableAndMenu,
  disposeSprint27CustomerJourneyHarness,
  expectCurrentTimelineStep,
  navigateScannerToTable,
  openPlacedOrderFromConfirmation,
  placeSharedOrderThroughUi,
  readCustomerActiveOrder,
  sprint27CustomerTimeoutMs,
  waitForCustomerOrderStatus,
  test,
} from './sprint27-customer-proof'

test.describe.configure({ mode: 'serial', timeout: sprint27CustomerTimeoutMs })

test('sprint 27 customer can apply promo, place a real order, and cancel while it remains pending', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)

  try {
    const { menuItem, table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Order-Cancel',
    )
    const promotion = await createActiveCodePromotion(harness.managerApiContext)

    await navigateScannerToTable(harness.customerPage, table.id)
    await placeSharedOrderThroughUi(harness.customerPage, menuItem.itemName, promotion.code)
    const orderId = await openPlacedOrderFromConfirmation(harness.customerPage)

    await expectCurrentTimelineStep(harness.customerPage, 'PENDING')
    await expect(
      harness.customerPage.getByRole('button', { name: /cancel order/i }),
    ).toBeVisible()

    await harness.customerPage.getByRole('button', { name: /cancel order/i }).click()
    await harness.customerPage.getByRole('button', { name: /^cancel order$/i }).click()

    await expect(harness.customerPage).toHaveURL(new RegExp(`/table/${table.id}$`), {
      timeout: 20_000,
    })

    const cancelledOrder = await waitForCustomerOrderStatus(
      harness.customerApiContext,
      orderId,
      'CANCELLED',
    )
    expect(cancelledOrder.status).toBe('CANCELLED')

    const activeOrder = await readCustomerActiveOrder(harness.customerApiContext, table.id)
    expect(activeOrder.order).toBeNull()
  } finally {
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})

test('sprint 27 customer cancellation stays locked once the waiter accepts the order', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)

  try {
    const { menuItem, table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Order-Accepted',
    )

    await navigateScannerToTable(harness.customerPage, table.id)
    await placeSharedOrderThroughUi(harness.customerPage, menuItem.itemName)
    const orderId = await openPlacedOrderFromConfirmation(harness.customerPage)

    await acceptCustomerOrder(harness.waiterApiContext, orderId)
    await waitForCustomerOrderStatus(harness.customerApiContext, orderId, 'ACCEPTED')

    await expectCurrentTimelineStep(harness.customerPage, 'ACCEPTED')
    await expect(
      harness.customerPage.getByRole('button', { name: /cancel order/i }),
    ).toHaveCount(0)
    await expect(
      harness.customerPage.getByRole('button', { name: /contact restaurant/i }),
    ).toBeVisible({ timeout: 20_000 })
  } finally {
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})
