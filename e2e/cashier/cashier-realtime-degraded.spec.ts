import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createCashierCertificationHarness,
  disposeCashierCertificationHarness,
  payCashierOrder,
  seedServedCashierOrder,
  waitForCashierQueueOrder,
} from './cashier-certification-harness'
import { readSprint26CashierLaneReadiness } from './cashier-realtime-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('cashier reconnect converges through authoritative REST refetch when replaySafe=false', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const readiness = readSprint26CashierLaneReadiness()
  test.skip(
    readiness.replaySafe,
    'Sprint 26 degraded reconnect proof only runs when notification-service reports replaySafe=false.',
  )

  const harness = await createCashierCertificationHarness(browser, page, workerStorageState)

  try {
    const proof = await seedServedCashierOrder(harness, 'Cashier Degraded')

    await harness.cashierPage.goto('/cashier')
    await expect(harness.cashierPage.getByText(proof.table.number, { exact: true })).toBeVisible({
      timeout: 20_000,
    })

    await harness.cashierContext.setOffline(true)
    await payCashierOrder(harness.cashierApiContext, proof.orderId, harness.cashierActorId)
    await harness.cashierContext.setOffline(false)

    await expect
      .poll(
        async () => {
          return await harness.cashierPage
            .getByText(`#${proof.orderId}`)
            .isVisible()
            .catch(() => false)
        },
        { timeout: 30_000 },
      )
      .toBe(false)

    await waitForCashierQueueOrder(harness.cashierApiContext, proof.orderId, 'PAID')
    await harness.cashierPage.getByRole('button', { name: /Paid Today \(/i }).click()
    await expect(harness.cashierPage.getByText(proof.orderId, { exact: true })).toBeVisible({
      timeout: 20_000,
    })
  } finally {
    await harness.cashierContext.setOffline(false).catch(() => {})
    await disposeCashierCertificationHarness(harness)
  }
})
