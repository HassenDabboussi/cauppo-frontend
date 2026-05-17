/**
 * Sprint 25 Remediation Task 7 Spec 5: Real-Time Notifications
 *
 * Verifies: a live SELF_SERVICE customer order emits the chef-facing new-order
 * realtime toast, alert flash, and queue entry on the compose-backed lane.
 */
import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createCustomerOrder,
  createKitchenCertificationHarness,
  createOrderableMenuItem,
  createProofTable,
  disposeKitchenCertificationHarness,
  ensureServiceMode,
  openChefKitchenPage,
} from './remediation-proof-helpers'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('chef receives a live self-service order toast, flash, and queue entry', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(300_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'SELF_SERVICE')
    const table = await createProofTable(harness.managerApiContext, 'Realtime')
    const menuItem = await createOrderableMenuItem(harness.managerApiContext)
    const notificationSocketPromise = harness.chefPage.waitForEvent('websocket', (webSocket) =>
      webSocket.url().includes('/v1/ws'),
    )

    await openChefKitchenPage(harness.chefPage)
    await harness.chefPage.bringToFront()
    await notificationSocketPromise
    await expect
      .poll(async () => harness.chefPage.evaluate(() => document.hidden), { timeout: 20_000 })
      .toBe(false)
    await harness.chefPage.evaluate(() => {
      localStorage.setItem('cauppo:kitchen-sound-muted', 'false')

      const state = window as Window & {
        __kitchenToastSeen?: boolean
        __kitchenFlashSeen?: boolean
        __kitchenHiddenAtToast?: boolean | null
        __kitchenFlashObserver?: MutationObserver
      }

      state.__kitchenToastSeen = false
      state.__kitchenFlashSeen = false
      state.__kitchenHiddenAtToast = null
      window.addEventListener(
        'cauppo:kitchen-order-toast',
        () => {
          state.__kitchenToastSeen = true
          state.__kitchenHiddenAtToast = document.hidden
        },
        { once: true },
      )

      state.__kitchenFlashObserver?.disconnect()
      const observer = new MutationObserver(() => {
        const hasKitchenAlertFlash = Array.from(document.querySelectorAll('div')).some(
          (element) => {
            return (
              element.classList.contains('fixed') &&
              element.classList.contains('inset-0') &&
              element.classList.contains('pointer-events-none') &&
              element.getAttribute('style')?.includes('rgba(255,255,255,0.1)') === true
            )
          },
        )

        if (document.querySelector('[data-testid="kitchen-alert-flash"]') || hasKitchenAlertFlash) {
          state.__kitchenFlashSeen = true
          observer.disconnect()
        }
      })
      observer.observe(document.body, { childList: true, subtree: true })
      state.__kitchenFlashObserver = observer
    })

    const order = await createCustomerOrder(
      harness.customerApiContext,
      table,
      menuItem,
      'SELF_SERVICE',
    )
    expect(order.status).toBe('ACCEPTED')

    await expect
      .poll(
        async () =>
          harness.chefPage.evaluate(() => {
            const state = window as Window & { __kitchenToastSeen?: boolean }
            return state.__kitchenToastSeen === true
          }),
        { timeout: 20_000 },
      )
      .toBe(true)

    await expect
      .poll(
        async () =>
          harness.chefPage.evaluate(() => {
            const state = window as Window & { __kitchenHiddenAtToast?: boolean | null }
            return state.__kitchenHiddenAtToast
          }),
        { timeout: 20_000 },
      )
      .toBe(false)

    const kitchenToast = harness.chefPage
      .locator('div')
      .filter({
        has: harness.chefPage.getByText(`NEW ORDER — Table ${table.number}`),
      })
      .first()
    await expect(kitchenToast.getByText(`NEW ORDER — Table ${table.number}`)).toBeVisible({
      timeout: 20_000,
    })
    await expect(kitchenToast.locator('span.text-xs.text-blue-200')).toHaveText('1 item', {
      timeout: 20_000,
    })

    await expect
      .poll(
        async () =>
          harness.chefPage.evaluate(() => {
            const state = window as Window & { __kitchenFlashSeen?: boolean }
            return state.__kitchenFlashSeen === true
          }),
        { timeout: 20_000 },
      )
      .toBe(true)

    const queuedCard = harness.chefPage
      .locator('div[role="button"]')
      .filter({
        hasText: table.number,
      })
      .first()
    await expect(queuedCard).toContainText(menuItem.itemName, { timeout: 20_000 })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
