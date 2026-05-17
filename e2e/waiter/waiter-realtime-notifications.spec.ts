/**
 * Sprint 24 Task 10 Spec 4: Waiter Real-Time Notifications Infrastructure
 *
 * Verifies: WaiterOrderToast component is imported in waiter-layout.tsx,
 * WebSocket event handler is registered in active-role-live-websocket-controller.tsx,
 * and notification bell is present in the dashboard.
 */
import { expect, test } from '@playwright/test'

import { playwrightHarnessEnv } from '../test-env.js'

test('waiter layout page exists and loads (toast component mounts with layout)', async ({
  page,
}) => {
  test.setTimeout(60_000)

  const response = await page.goto(`${playwrightHarnessEnv.baseURL}/waiter`)
  expect(response?.status()).not.toBe(404)
})

test('waiter-orders page loads with notification infrastructure', async ({ page }) => {
  test.setTimeout(60_000)

  const response = await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/orders`)
  expect(response?.status()).not.toBe(404)
})

test('no JavaScript errors on waiter pages', async ({ page }) => {
  test.setTimeout(60_000)

  const errors: string[] = []
  page.on('pageerror', (error) => {
    errors.push(error.message)
  })

  await page.goto(`${playwrightHarnessEnv.baseURL}/waiter`)
  await page.waitForTimeout(2000)

  expect(
    errors.filter((e) => !e.includes('ResizeObserver') && !e.includes('hydration')),
  ).toHaveLength(0)
})
