/**
 * Sprint 30 Waiter Vertical Slice Certification
 *
 * Verifies the full waiter assisted-ordering flow with real auth and backend:
 * 1. Auth fixture load (waiter + manager)
 * 2. Manager seeds table and menu item
 * 3. Waiter navigates to /waiter/scan
 * 4. Manual table ID entry
 * 5. Menu loads on /waiter/assist
 * 6. MenuItemSheet add to cart
 * 7. Place order via cart
 * 8. Order detail page loads with ACCEPTED status
 * 9. Timeline verification (PENDING + ACCEPTED completed)
 * 10. Items and participant sections rendered
 * 11. /waiter/profile read/edit
 * 12. Success toast on profile update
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

test('sprint 30 waiter vertical slice certification', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    // 1. Ensure WAITER service mode and seed test data
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const table = await createProofTable(harness.managerApiContext, 'Sprint30')
    const menuItem = await createOrderableMenuItem(harness.managerApiContext)

    // 2. Waiter navigates to scanner page
    await harness.waiterPage.goto('/waiter/scan')
    await expect(
      harness.waiterPage.getByRole('heading', { name: /Scan Table QR Code/i }),
    ).toBeVisible({
      timeout: 20_000,
    })

    // 3. Manual table ID entry (camera not available in headless)
    await harness.waiterPage.getByPlaceholder(/Enter table ID/i).fill(table.id)
    await harness.waiterPage.getByRole('button', { name: 'Go' }).click()

    // 4. Menu loads on assisted ordering page
    await expect(harness.waiterPage).toHaveURL(new RegExp(`/waiter/assist\\?tableId=${table.id}`), {
      timeout: 20_000,
    })
    await expect(
      harness.waiterPage.getByRole('heading', { name: /Assisted Ordering/i }),
    ).toBeVisible({ timeout: 20_000 })

    // Wait for menu items to load
    await expect(
      harness.waiterPage.getByRole('button').filter({ hasText: menuItem.itemName }),
    ).toBeVisible({ timeout: 20_000 })

    // 5. Open MenuItemSheet and add to cart
    await harness.waiterPage.getByRole('button').filter({ hasText: menuItem.itemName }).click()
    const sheet = harness.waiterPage.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: /Add to cart/i })).toBeVisible({
      timeout: 20_000,
    })
    await sheet.getByRole('button', { name: /Add to cart/i }).click()
    await expect(sheet).not.toBeVisible({ timeout: 10_000 })

    // 6. Open cart and place order
    await harness.waiterPage.getByRole('button', { name: /Cart/i }).click()
    await expect(harness.waiterPage.getByRole('button', { name: /Place Order/i })).toBeVisible({
      timeout: 10_000,
    })

    // Diagnostic: verify auth state before placing order
    const preOrderAuth = await harness.waiterPage.evaluate(() => {
      const raw = window.localStorage.getItem('cauppo_auth_v1')
      if (!raw) return null
      const parsed = JSON.parse(raw)
      return {
        activeRole: parsed.activeRole?.selectedRole?.role ?? null,
        roles: (parsed.roles ?? []).map((r: { role: string }) => r.role),
      }
    })
    expect(
      preOrderAuth?.activeRole,
      `Auth state before order: ${JSON.stringify(preOrderAuth)}`,
    ).toBe('WAITER')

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
      `Create waiter order failed: ${await placeOrderResponse.text()}`,
    ).toBe(201)

    const placeOrderBody = (await placeOrderResponse.json()) as { id?: string }
    expect(placeOrderBody.id, 'Create waiter order response should include id').toBeTruthy()

    // 7. Verify navigation to order detail
    await expect(harness.waiterPage).toHaveURL(new RegExp(`/waiter/orders/${placeOrderBody.id}`), {
      timeout: 20_000,
    })

    // Wait for order detail API and diagnose failures
    const orderDetailResponse = await harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname.endsWith(`/v1/waiter/orders/${placeOrderBody.id}`),
      { timeout: 20_000 },
    )
    expect(
      orderDetailResponse.status(),
      `Order detail load failed: ${await orderDetailResponse.text()}`,
    ).toBe(200)

    // 8. Order detail page assertions
    await expect(harness.waiterPage.getByText(/Order #/i)).toBeVisible({ timeout: 20_000 })

    // Status badge should show Accepted (waiter orders auto-accept)
    await expect(harness.waiterPage.getByText('Accepted', { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    })

    // 9. Timeline verification: PENDING and ACCEPTED should be completed
    await expect(harness.waiterPage.getByRole('heading', { name: 'Status Timeline' })).toBeVisible()
    await expect(harness.waiterPage.getByText('Pending', { exact: true })).toBeVisible()
    await expect(harness.waiterPage.getByText('Accepted', { exact: true })).toBeVisible()

    // 10. Items and participant sections
    await expect(harness.waiterPage.getByRole('heading', { name: 'Items' })).toBeVisible()
    await expect(harness.waiterPage.getByText(new RegExp(`1x ${menuItem.itemName}`))).toBeVisible()

    await expect(
      harness.waiterPage.getByRole('heading', { name: 'Participant Sections' }),
    ).toBeVisible()
    await expect(
      harness.waiterPage
        .locator('div')
        .filter({ has: harness.waiterPage.getByRole('heading', { name: 'Participant Sections' }) })
        .getByText('Waiter'),
    ).toBeVisible()

    // Serve button should NOT appear (status is ACCEPTED, not READY)
    await expect(harness.waiterPage.getByRole('button', { name: /Serve Order/i })).toHaveCount(0)

    // 11. Navigate to profile page
    await harness.waiterPage.goto('/waiter/profile')
    await expect(harness.waiterPage.getByRole('heading', { name: 'Profile' })).toBeVisible({
      timeout: 20_000,
    })
    const profileMain = harness.waiterPage.locator('main')

    // 12. Edit name
    // Click the pencil button next to the Name field
    await profileMain.getByRole('button').first().click()

    const nameInput = harness.waiterPage.locator('#profile-name')
    await expect(nameInput).toBeVisible({ timeout: 10_000 })

    const newName = `Sprint30 Waiter ${Date.now()}`
    await nameInput.fill('')
    await nameInput.fill(newName)

    // Click the save button (check icon) — it is the first button after the input
    await harness.waiterPage.locator('#profile-name + button').click()

    // 13. Success toast verification
    await expect(
      harness.waiterPage.getByText('Profile updated successfully.', { exact: true }),
    ).toBeVisible({ timeout: 20_000 })

    // Name should be updated in read-only view
    await expect(profileMain.getByText(newName).first()).toBeVisible()
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
