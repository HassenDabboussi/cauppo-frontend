import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createCashierCertificationHarness,
  disposeCashierCertificationHarness,
  payCashierOrder,
  readCashierSummary,
  seedServedCashierOrder,
  waitForCashierQueueOrder,
} from './cashier-certification-harness'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

test('paid tab shows settled orders and refreshed cashier summary KPIs', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createCashierCertificationHarness(browser, page, workerStorageState)

  try {
    const beforeSummary = await readCashierSummary(harness.cashierApiContext)
    const proof = await seedServedCashierOrder(harness, 'Cashier Paid Tab')

    await payCashierOrder(harness.cashierApiContext, proof.orderId, harness.cashierActorId)
    await waitForCashierQueueOrder(harness.cashierApiContext, proof.orderId, 'PAID')

    await harness.cashierPage.goto('/cashier')
    await expect(harness.cashierPage).toHaveURL(/\/cashier(?:\/|$)/, { timeout: 20_000 })
    await harness.cashierPage.getByRole('button', { name: /Paid Today \(/i }).click()

    await expect(
      harness.cashierPage.getByRole('heading', { name: "Today's summary", exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(harness.cashierPage.getByText(proof.orderId, { exact: true })).toBeVisible()
    await expect(harness.cashierPage.getByText(proof.table.number, { exact: true })).toBeVisible()
    await expect(
      harness.cashierPage.getByRole('button', {
        name: new RegExp(`Paid Today \\(${beforeSummary.collectedToday + 1}\\)`),
      }),
    ).toBeVisible()
    await expect(
      harness.cashierPage
        .getByText(formatCurrency(beforeSummary.totalRevenue + proof.totalPrice))
        .first(),
    ).toBeVisible()
  } finally {
    await disposeCashierCertificationHarness(harness)
  }
})
