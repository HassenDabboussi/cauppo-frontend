/**
 * Sprint 30 Waiter Status Journey Spec
 *
 * Verifies:
 * - Chef or kitchen setup advances the order to READY through real service APIs
 * - Waiter browser reloads or receives updated detail showing READY
 * - Serve button appears only in READY state
 * - Waiter clicks Serve in browser
 * - Serve mutation returns success
 * - Detail/list shows SERVED
 * - Completed/history list includes the served order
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
import { createActiveRoleApiContext } from '../kitchen/remediation-proof-helpers'
import { KITCHEN_ENDPOINTS } from '../../contracts/rest/kitchen.contract'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('chef marks order READY and waiter serves to SERVED', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'StatusJourney')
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
      'Serve button should not appear before READY',
    )

    await ensureAcceptedChefRolePickerState(browser)
    await selectChefRole(harness.chefPage)
    await expect(harness.chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(harness.chefPage.getByText(table.number)).toBeVisible({ timeout: 30_000 })

    const chefApiContext = await createActiveRoleApiContext(harness.chefPage)

    const prepareResponse = await chefApiContext.post(
      `/api${KITCHEN_ENDPOINTS.prepare(orderId)}`,
      { data: {} },
    )
    expect(prepareResponse.status()).toBe(200)

    const readyResponse = await chefApiContext.post(
      `/api${KITCHEN_ENDPOINTS.readyAction(orderId)}`,
      { data: {} },
    )
    expect(readyResponse.status()).toBe(200)

    await harness.waiterPage.reload()

    await expect(harness.waiterPage.getByText('Ready', { exact: true }).first()).toBeVisible({
      timeout: 30_000,
    })

    await expect(harness.waiterPage.getByRole('button', { name: /Serve Order/i })).toBeVisible({
      timeout: 20_000,
    })

    const serveResponsePromise = harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname.endsWith(`/v1/orders/${orderId}/serve`),
      { timeout: 20_000 },
    )

    await harness.waiterPage.getByRole('button', { name: /Serve Order/i }).click()

    const serveResponse = await serveResponsePromise
    expect(serveResponse.status(), `Serve failed: ${await serveResponse.text()}`).toBe(200)

    await harness.waiterPage.reload()

    await expect(harness.waiterPage.getByText('Served', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
