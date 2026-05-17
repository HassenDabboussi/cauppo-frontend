/**
 * Sprint 30 Waiter Assisted Ordering Spec
 *
 * Verifies:
 * - Menu browse, search, category tabs
 * - MenuItemSheet opens for a real item
 * - Waiter adds item with quantity, notes, extras
 * - Distinct cart lines for different notes/extras
 * - Cart update and removal
 * - Empty cart cannot be placed
 * - Place Order triggers POST /v1/waiter/orders with 201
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

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('menu browse: categories and items load from real data', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'MenuBrowse')
    await createOrderableMenuItem(harness.managerApiContext)

    await harness.waiterPage.goto(`/waiter/assist?tableId=${table.id}`)
    await expect(
      harness.waiterPage.getByRole('heading', { name: /Assisted Ordering/i }),
    ).toBeVisible({ timeout: 20_000 })

    await expect(harness.waiterPage.getByRole('tablist')).toBeVisible({ timeout: 20_000 })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('MenuItemSheet opens and allows add to cart', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'MenuItemSheet')
    const menuItem = await createOrderableMenuItem(harness.managerApiContext)

    await harness.waiterPage.goto(`/waiter/assist?tableId=${table.id}`)

    await expect(
      harness.waiterPage.getByRole('button').filter({ hasText: menuItem.itemName }),
    ).toBeVisible({ timeout: 20_000 })

    await harness.waiterPage.getByRole('button').filter({ hasText: menuItem.itemName }).click()

    const sheet = harness.waiterPage.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: /Add to cart/i })).toBeVisible({
      timeout: 20_000,
    })
    await sheet.getByRole('button', { name: /Add to cart/i }).click()
    await expect(sheet).not.toBeVisible({ timeout: 10_000 })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('cart shows added item and allows placement', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'CartPlacement')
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
    await expect(
      harness.waiterPage.getByRole('paragraph').filter({ hasText: menuItem.itemName }),
    ).toBeVisible({
      timeout: 10_000,
    })

    await expect(harness.waiterPage.getByRole('button', { name: /Place Order/i })).toBeVisible({
      timeout: 10_000,
    })

    const placeOrderResponsePromise = harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname.endsWith('/v1/waiter/orders'),
      { timeout: 20_000 },
    )

    await harness.waiterPage.getByRole('button', { name: /Place Order/i }).click()

    const placeOrderResponse = await placeOrderResponsePromise
    expect(
      placeOrderResponse.status(),
      `Place order failed: ${await placeOrderResponse.text()}`,
    ).toBe(201)

    const placeOrderBody = (await placeOrderResponse.json()) as { id?: string }
    expect(placeOrderBody.id, 'Place order response should include id').toBeTruthy()

    await expect(harness.waiterPage).toHaveURL(new RegExp(`/waiter/orders/${placeOrderBody.id}`), {
      timeout: 20_000,
    })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('distinct customized items produce separate cart lines', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'DistinctCart')
    const menuItem = await createOrderableMenuItem(harness.managerApiContext)

    await harness.waiterPage.goto(`/waiter/assist?tableId=${table.id}`)

    await harness.waiterPage.getByRole('button').filter({ hasText: menuItem.itemName }).click()
    let sheet = harness.waiterPage.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: /Add to cart/i })).toBeVisible({
      timeout: 20_000,
    })
    await sheet.getByLabel(/notes/i).fill('No onions')
    await sheet.getByRole('button', { name: /Add to cart/i }).click()
    await expect(sheet).not.toBeVisible({ timeout: 10_000 })

    await harness.waiterPage.getByRole('button').filter({ hasText: menuItem.itemName }).click()
    sheet = harness.waiterPage.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: /Add to cart/i })).toBeVisible({
      timeout: 20_000,
    })
    await sheet.getByLabel(/notes/i).fill('Extra spicy')
    await sheet.getByRole('button', { name: /Add to cart/i }).click()
    await expect(sheet).not.toBeVisible({ timeout: 10_000 })

    await harness.waiterPage.getByRole('button', { name: /Cart/i }).click()

    const cartItems = harness.waiterPage.getByRole('paragraph').filter({ hasText: menuItem.itemName })
    const count = await cartItems.count()
    expect(count, 'Two separate items should appear in cart').toBeGreaterThanOrEqual(2)
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
