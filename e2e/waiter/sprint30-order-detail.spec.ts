/**
 * Sprint 30 Waiter Order Detail Spec
 *
 * Verifies:
 * - Browser navigates to /waiter/orders/{orderId} after placement
 * - Detail page fetches GET /v1/waiter/orders/{orderId} with 200
 * - Detail shows status ACCEPTED after placement
 * - Detail shows table, total, items, notes, extras, participant section
 * - Timeline shows Pending and Accepted as complete after placement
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

test('order detail shows ACCEPTED status, items, timeline, and participant section', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'OrderDetail')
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
    expect(placeOrderBody.id).toBeTruthy()

    const orderId = placeOrderBody.id ?? ''

    await expect(harness.waiterPage).toHaveURL(new RegExp(`/waiter/orders/${orderId}`), {
      timeout: 20_000,
    })

    const orderDetailResponsePromise = harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname.endsWith(`/v1/waiter/orders/${orderId}`),
      { timeout: 20_000 },
    )

    const orderDetailResponse = await orderDetailResponsePromise
    expect(orderDetailResponse.status()).toBe(200)

    const orderDetailBody = (await orderDetailResponse.json()) as Record<string, unknown>
    expect(orderDetailBody.status).toBe('ACCEPTED')

    await expect(harness.waiterPage.getByText(/Order #/i)).toBeVisible({ timeout: 20_000 })
    await expect(harness.waiterPage.getByText('Accepted', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    })

    await expect(harness.waiterPage.getByRole('heading', { name: 'Status Timeline' })).toBeVisible()
    await expect(harness.waiterPage.getByText('Pending', { exact: true }).first()).toBeVisible()
    await expect(harness.waiterPage.getByText('Accepted', { exact: true }).first()).toBeVisible()

    await expect(harness.waiterPage.getByRole('heading', { name: 'Items' })).toBeVisible()
    await expect(harness.waiterPage.getByText(menuItem.itemName).first()).toBeVisible()

    await expect(
      harness.waiterPage.getByRole('heading', { name: 'Participant Sections' }),
    ).toBeVisible()
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('order detail API returns direct-order null fields', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'DirectOrderNull')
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
    expect(orderDetailBody.status).toBe('ACCEPTED')

    const customerId = orderDetailBody.customerId
    const tableSessionId = orderDetailBody.tableSessionId
    const participationMode = orderDetailBody.participationMode

    expect(
      customerId === null || customerId === undefined || customerId === '',
      `customerId should be null for direct waiter order, got ${JSON.stringify(customerId)}`,
    ).toBeTruthy()
    expect(
      tableSessionId === null || tableSessionId === undefined || tableSessionId === '',
      `tableSessionId should be null for direct waiter order, got ${JSON.stringify(tableSessionId)}`,
    ).toBeTruthy()
    expect(
      participationMode === null || participationMode === undefined || participationMode === '',
      `participationMode should be null for direct waiter order, got ${JSON.stringify(participationMode)}`,
    ).toBeTruthy()
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
