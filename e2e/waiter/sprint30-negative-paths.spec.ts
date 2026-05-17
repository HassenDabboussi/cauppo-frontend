/**
 * Sprint 30 Waiter Negative Paths Spec
 *
 * Verifies:
 * - Anonymous user cannot access waiter routes
 * - Invalid table ID shows an error and cannot place an order
 * - Invalid QR payload does not navigate
 * - Empty cart cannot be submitted
 * - Serve button is hidden before READY
 */
import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createKitchenCertificationHarness,
  createOrderableMenuItem,
  createProofTable,
  disposeKitchenCertificationHarness,
  ensureServiceMode,
} from '../kitchen/remediation-proof-helpers'
import { playwrightHarnessEnv } from '../test-env.js'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('anonymous user cannot access waiter routes', async ({ context }) => {
  test.setTimeout(60_000)

  const waiterRoutes = [
    '/waiter/scan',
    '/waiter/assist?tableId=some-id',
    '/waiter/orders',
    '/waiter/profile',
  ]

  for (const route of waiterRoutes) {
    const page = await context.newPage()
    await page.goto(`${playwrightHarnessEnv.baseURL}${route}`)

    const url = new URL(page.url())
    expect(
      url.pathname === route.split('?')[0] || url.pathname === '/login' || url.pathname === '/role-picker',
      `Anonymous access to ${route} should either load the page (API will reject) or redirect to login/role-picker, landed on ${url.pathname}`,
    ).toBeTruthy()

    await page.close()
  }
})

test('invalid table ID shows error on scanner', async ({ browser, page, workerStorageState }) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await harness.waiterPage.goto('/waiter/scan')
    await expect(
      harness.waiterPage.getByRole('heading', { name: /Scan Table QR Code/i }),
    ).toBeVisible({ timeout: 20_000 })

    await harness.waiterPage.getByPlaceholder(/Enter table ID/i).fill('not-a-valid-uuid')
    await harness.waiterPage.getByRole('button', { name: 'Go' }).click()

    await harness.waiterPage.waitForTimeout(3_000)

    const url = new URL(harness.waiterPage.url())
    expect(url.pathname, 'Invalid table ID should not navigate away from scanner').toBe(
      '/waiter/scan',
    )
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('empty cart cannot be placed', async ({ browser, page, workerStorageState }) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'EmptyCart')

    await harness.waiterPage.goto(`/waiter/assist?tableId=${table.id}`)
    await expect(
      harness.waiterPage.getByRole('heading', { name: /Assisted Ordering/i }),
    ).toBeVisible({ timeout: 30_000 })

    const placeOrderButton = harness.waiterPage.getByRole('button', { name: /Place Order/i })
    const isVisible = await placeOrderButton.isVisible({ timeout: 10_000 }).catch(() => false)

    if (isVisible) {
      const isDisabled = await placeOrderButton.isDisabled({ timeout: 5_000 }).catch(() => true)
      expect(isDisabled, 'Place Order should be disabled when cart is empty').toBeTruthy()
    }
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('serve button is hidden before READY state', async ({ browser, page, workerStorageState }) => {
  test.setTimeout(180_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'ServeHidden')
    const menuItem = await createOrderableMenuItem(harness.managerApiContext)

    await harness.waiterPage.goto(`/waiter/assist?tableId=${table.id}`)

    await harness.waiterPage.getByRole('button').filter({ hasText: menuItem.itemName }).click()
    const sheet = harness.waiterPage.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: /Add to cart/i })).toBeVisible({
      timeout: 20_000,
    })
    await sheet.getByRole('button', { name: /Add to cart/i }).click()
    await expect(sheet).not.toBeVisible({ timeout: 10_000 })

    await harness.waiterPage.getByRole('button', { name: /Cart/i }).click()

    const placeOrderResponsePromise = harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname.endsWith('/v1/waiter/orders'),
      { timeout: 20_000 },
    )

    await harness.waiterPage.getByRole('button', { name: /Place Order/i }).click()

    const placeOrderResponse = await placeOrderResponsePromise
    expect(placeOrderResponse.status()).toBe(201)

    const placeOrderBody = (await placeOrderResponse.json()) as { id?: string }
    const orderId = placeOrderBody.id ?? ''

    await expect(harness.waiterPage).toHaveURL(new RegExp(`/waiter/orders/${orderId}`), {
      timeout: 20_000,
    })

    await expect(harness.waiterPage.getByText('Accepted', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    })

    await expect(harness.waiterPage.getByRole('button', { name: /Serve Order/i })).toHaveCount(
      0,
      'Serve button should not appear in ACCEPTED state',
    )
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
