import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createCashierCertificationHarness,
  disposeCashierCertificationHarness,
  readCashierSummary,
  seedServedCashierOrder,
} from './cashier-certification-harness'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('cashier dashboard renders the awaiting-payment queue from live backend data', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createCashierCertificationHarness(browser, page, workerStorageState)

  try {
    const proof = await seedServedCashierOrder(harness, 'Cashier Dashboard')
    const summary = await readCashierSummary(harness.cashierApiContext)

    await harness.cashierPage.goto('/cashier')
    await expect(harness.cashierPage).toHaveURL(/\/cashier(?:\/|$)/, { timeout: 20_000 })
    await expect(
      harness.cashierPage.getByRole('button', { name: /Awaiting Payment \(/i }),
    ).toHaveText(`Awaiting Payment (${summary.awaitingPayment})`, { timeout: 20_000 })
    await expect(harness.cashierPage.getByText(`#${proof.orderId}`)).toBeVisible({
      timeout: 20_000,
    })
    await expect(harness.cashierPage.getByText('SERVED', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    })
    await expect(
      harness.cashierPage.getByRole('button', { name: 'Open ticket to pay', exact: true }).first(),
    ).toBeVisible()
  } finally {
    await disposeCashierCertificationHarness(harness)
  }
})
