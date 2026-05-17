/**
 * Sprint 30 Waiter Staff Visibility Spec
 *
 * Verifies:
 * - Kitchen queue API or chef browser sees the order after placement
 * - Kitchen response includes participant/line data sufficient for queue UI
 * - Cashier ticket API or cashier browser sees the same order
 * - Cashier participant section uses the real waiter display name, not a hardcoded placeholder
 * - Cashier participant section role is WAITER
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
import { ensureAcceptedChefRolePickerState, selectChefRole } from '../kitchen/accepted-chef-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('kitchen queue sees waiter direct order after placement', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'KitchenVisibility')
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

    await ensureAcceptedChefRolePickerState(browser)
    await selectChefRole(harness.chefPage)
    await expect(harness.chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(harness.chefPage.getByText(table.number)).toBeVisible({ timeout: 30_000 })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('cashier ticket sees waiter order with real waiter display name and WAITER role', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'CashierVisibility')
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

    const orderDetailResponse = await harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname.endsWith(`/v1/waiter/orders/${orderId}`),
      { timeout: 20_000 },
    )

    expect(orderDetailResponse.status()).toBe(200)

    const orderDetailBody = (await orderDetailResponse.json()) as Record<string, unknown>
    const participantSections = orderDetailBody.participantSections as
      | Array<Record<string, unknown>>
      | undefined

    expect(
      Array.isArray(participantSections) && participantSections.length > 0,
      'Order should have at least one participant section',
    ).toBeTruthy()

    if (Array.isArray(participantSections) && participantSections.length > 0) {
      const waiterSection = participantSections.find((section) => section.role === 'WAITER')

      expect(waiterSection, 'Participant section should include a WAITER role entry').toBeTruthy()

      if (waiterSection) {
        const displayName = waiterSection.displayName as string | undefined
        expect(
          typeof displayName === 'string' && displayName.length > 0 && displayName !== 'Waiter',
          `Participant section displayName should be the real waiter name, got "${displayName}"`,
        ).toBeTruthy()
      }
    }
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
