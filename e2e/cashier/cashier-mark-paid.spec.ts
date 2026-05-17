import { expect, test as base } from '@playwright/test'

import {
  CASHIER_ENDPOINTS,
  type CashierPayOrderResponse,
} from '../../contracts/rest/cashier.contract'
import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createCashierCertificationHarness,
  disposeCashierCertificationHarness,
  readCashierQueue,
  seedServedCashierOrder,
  waitForCashierQueueOrder,
} from './cashier-certification-harness'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('cashier settlement records the canonical paid_by actor and removes the order from awaiting payment', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createCashierCertificationHarness(browser, page, workerStorageState)

  try {
    const proof = await seedServedCashierOrder(harness, 'Cashier Pay')

    await harness.cashierPage.goto('/cashier')
    await expect(harness.cashierPage).toHaveURL(/\/cashier(?:\/|$)/, { timeout: 20_000 })
    await waitForCashierQueueOrder(harness.cashierApiContext, proof.orderId)
    const seededOrderCard = harness.cashierPage
      .getByRole('button')
      .filter({ hasText: `#${proof.orderId}` })
      .first()

    await expect(seededOrderCard).toBeVisible({ timeout: 20_000 })
    await seededOrderCard.click()
    await expect(
      harness.cashierPage.getByRole('button', { name: 'Mark paid', exact: true }),
    ).toBeVisible()

    const payResponsePromise = harness.cashierPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname.endsWith(CASHIER_ENDPOINTS.pay(proof.orderId)),
      { timeout: 20_000 },
    )

    await harness.cashierPage.getByRole('button', { name: 'Mark paid', exact: true }).click()
    await expect(
      harness.cashierPage.getByRole('button', { name: 'Confirm mark paid', exact: true }),
    ).toBeVisible()
    await harness.cashierPage
      .getByRole('button', { name: 'Confirm mark paid', exact: true })
      .click()

    const payResponse = await payResponsePromise
    expect(payResponse.status()).toBe(200)
    expect((await payResponse.json()) as CashierPayOrderResponse).toMatchObject({
      id: proof.orderId,
      status: 'PAID',
      paid_by: harness.cashierActorId,
    })

    await waitForCashierQueueOrder(harness.cashierApiContext, proof.orderId, 'PAID')

    const awaitingQueue = await readCashierQueue(harness.cashierApiContext)
    expect(awaitingQueue.orders.some((order) => order.id === proof.orderId)).toBe(false)
  } finally {
    await disposeCashierCertificationHarness(harness)
  }
})
