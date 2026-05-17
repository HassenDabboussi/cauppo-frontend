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
  serveCustomerOrder,
  sprint27CustomerTimeoutMs,
  waitForCustomerOrderStatus,
  test,
} from './sprint27-customer-proof'

test.describe.configure({ mode: 'serial', timeout: sprint27CustomerTimeoutMs })

test('sprint 27 customer profile account page saves real customer details', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)
  const updatedName = `Sprint 27 Profile ${Date.now()}`

  try {
    await harness.customerPage.goto('/profile/account')
    await expect(harness.customerPage.getByText('Account info', { exact: true })).toBeVisible()

    await harness.customerPage.getByRole('button', { name: /personal details/i }).click()
    await harness.customerPage.getByLabel('Full name').fill(updatedName)
    await harness.customerPage.getByLabel('Province').fill('West Java')
    await harness.customerPage.getByRole('button', { name: 'Save changes', exact: true }).click()

    await expect(harness.customerPage.getByText('Profile updated.', { exact: true })).toBeVisible({
      timeout: 20_000,
    })

    await harness.customerPage.reload()
    await expect(harness.customerPage.getByLabel('Full name')).toHaveValue(updatedName)
    await expect(harness.customerPage.getByLabel('Province')).toHaveValue('West Java')
  } finally {
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})

test('sprint 27 customer profile surfaces active orders, completed history, and order detail after live progression', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)

  try {
    const { menuItem, table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Profile-Order',
    )

    await navigateScannerToTable(harness.customerPage, table.id)
    await placeSharedOrderThroughUi(harness.customerPage, menuItem.itemName)
    const orderId = await openPlacedOrderFromConfirmation(harness.customerPage)

    await acceptCustomerOrder(harness.waiterApiContext, orderId)
    await prepareCustomerOrder(harness.chefApiContext, orderId)
    await waitForCustomerOrderStatus(harness.customerApiContext, orderId, 'PREPARING')

    await harness.customerPage.goto('/profile/active-orders')
    await expect(
      harness.customerPage.getByText('Live kitchen update', { exact: true }),
    ).toBeVisible({
      timeout: 20_000,
    })
    await expect(harness.customerPage.getByText('PREPARING', { exact: true })).toBeVisible()

    await markCustomerOrderReady(harness.chefApiContext, orderId)
    await serveCustomerOrder(harness.waiterApiContext, orderId)
    await waitForCustomerOrderStatus(harness.customerApiContext, orderId, 'SERVED')

    await harness.customerPage.goto('/profile/orders')
    await expect(harness.customerPage.getByText('Completed', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    })

    await harness.customerPage.locator(`a[href="/profile/orders/${orderId}"]`).first().click()
    await expect(harness.customerPage).toHaveURL(new RegExp(`/profile/orders/${orderId}$`), {
      timeout: 20_000,
    })
    await expect(harness.customerPage.getByText('Status journey', { exact: true })).toBeVisible()
    await expect(harness.customerPage.getByText('SERVED', { exact: true }).first()).toBeVisible()
  } finally {
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})
