import { expect } from '@playwright/test'

import {
  acceptCustomerOrder,
  createSprint27CustomerJourneyHarness,
  createSprint27WaiterTableAndMenu,
  disposeSprint27CustomerJourneyHarness,
  markCustomerOrderReady,
  navigateScannerToTable,
  openPlacedOrderFromConfirmation,
  placeSharedOrderThroughUi,
  prepareCustomerOrder,
  readCustomerFeedbackHistory,
  serveCustomerOrder,
  sprint27CustomerTimeoutMs,
  waitForCustomerOrderStatus,
  test,
} from './sprint27-customer-proof'

test.describe.configure({ mode: 'serial', timeout: sprint27CustomerTimeoutMs })

test('sprint 27 customer can submit feedback for a served order and see it in feedback history', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)

  try {
    const { menuItem, table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Feedback',
    )

    await navigateScannerToTable(harness.customerPage, table.id)
    await placeSharedOrderThroughUi(harness.customerPage, menuItem.itemName)
    const orderId = await openPlacedOrderFromConfirmation(harness.customerPage)

    await acceptCustomerOrder(harness.waiterApiContext, orderId)
    await prepareCustomerOrder(harness.chefApiContext, orderId)
    await markCustomerOrderReady(harness.chefApiContext, orderId)
    await serveCustomerOrder(harness.waiterApiContext, orderId)
    await waitForCustomerOrderStatus(harness.customerApiContext, orderId, 'SERVED')

    await harness.customerPage.goto(`/order/${orderId}/feedback`)
    await expect(
      harness.customerPage.getByRole('heading', { name: /rate your order/i }),
    ).toBeVisible()

    await harness.customerPage.getByRole('button', { name: /rate 5 stars/i }).click()
    await harness.customerPage.getByRole('button', { name: 'Great food', exact: true }).click()
    await harness.customerPage
      .getByPlaceholder('What made it great?')
      .fill('Sprint 27 customer feedback proof comment.')
    await harness.customerPage.getByRole('button', { name: /submit detailed review/i }).click()

    await expect(harness.customerPage.getByText('Thank you!', { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await harness.customerPage.getByRole('link', { name: /view my feedbacks/i }).click()

    await expect(harness.customerPage).toHaveURL(/\/profile\/feedbacks$/, { timeout: 20_000 })
    await expect(
      harness.customerPage.getByText('Sprint 27 customer feedback proof comment.').first(),
    ).toBeVisible({
      timeout: 20_000,
    })

    const feedbackHistory = await readCustomerFeedbackHistory(harness.customerApiContext)
    expect(
      feedbackHistory.feedback?.some((entry) => entry.orderId === orderId && entry.rating === 5),
    ).toBe(true)
  } finally {
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})
