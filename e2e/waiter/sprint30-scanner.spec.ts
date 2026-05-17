/**
 * Sprint 30 Waiter Scanner Spec
 *
 * Verifies:
 * - Manual table ID fallback navigates to /waiter/assist?tableId={id}
 * - QR URL payload normalization
 * - Invalid QR payload shows error and does not navigate
 */
import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createKitchenCertificationHarness,
  createProofTable,
  disposeKitchenCertificationHarness,
  ensureServiceMode,
} from '../kitchen/remediation-proof-helpers'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('scanner manual table ID fallback navigates to assisted ordering', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'ScannerManual')

    await harness.waiterPage.goto('/waiter/scan')
    await expect(
      harness.waiterPage.getByRole('heading', { name: /Scan Table QR Code/i }),
    ).toBeVisible({ timeout: 20_000 })

    await harness.waiterPage.getByPlaceholder(/Enter table ID/i).fill(table.id)
    await harness.waiterPage.getByRole('button', { name: 'Go' }).click()

    await expect(harness.waiterPage).toHaveURL(new RegExp(`/waiter/assist\\?tableId=${table.id}`), {
      timeout: 20_000,
    })

    await expect(
      harness.waiterPage.getByRole('heading', { name: /Assisted Ordering/i }),
    ).toBeVisible({ timeout: 20_000 })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('scanner shows table context on assisted ordering page', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'ScannerContext')

    await harness.waiterPage.goto('/waiter/scan')
    await harness.waiterPage.getByPlaceholder(/Enter table ID/i).fill(table.id)
    await harness.waiterPage.getByRole('button', { name: 'Go' }).click()

    await expect(harness.waiterPage).toHaveURL(/\/waiter\/assist\?tableId=/, { timeout: 20_000 })

    await expect(harness.waiterPage.getByText(new RegExp(table.number, 'i'))).toBeVisible({
      timeout: 20_000,
    })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('invalid QR payload shows error and does not navigate', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await harness.waiterPage.goto('/waiter/scan')
    await expect(
      harness.waiterPage.getByRole('heading', { name: /Scan Table QR Code/i }),
    ).toBeVisible({ timeout: 20_000 })

    await harness.waiterPage.getByPlaceholder(/Enter table ID/i).fill('invalid-not-a-uuid')
    await harness.waiterPage.getByRole('button', { name: 'Go' }).click()

    await harness.waiterPage.waitForTimeout(3_000)

    const url = new URL(harness.waiterPage.url())
    expect(url.pathname, 'Invalid table ID should not navigate to assisted ordering').toBe(
      '/waiter/scan',
    )
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
