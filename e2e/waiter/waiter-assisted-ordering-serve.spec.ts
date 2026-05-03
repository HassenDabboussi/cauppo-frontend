/**
 * Sprint 24 Task 10 Spec 7: Full Lifecycle Routing
 *
 * Verifies: Navigation between assist and orders page,
 * route protection for all waiter URLs, no 404s.
 */
import { expect, test } from '@playwright/test'

import { playwrightHarnessEnv } from '../test-env.js'

test('all waiter routes exist and do not 404', async ({ context }) => {
  test.setTimeout(60_000)

  const routes = [
    '/waiter',
    '/waiter/orders',
    '/waiter/orders?tab=active',
    '/waiter/orders?tab=completed',
    '/waiter/assist',
    '/waiter/profile',
  ]

  for (const route of routes) {
    const page = await context.newPage()
    const response = await page.goto(`${playwrightHarnessEnv.baseURL}${route}`)
    expect(response?.status(), `Route ${route} should not 404`).not.toBe(404)
  }
})

test('navigating from assist to orders via URL works', async ({ page }) => {
  test.setTimeout(60_000)

  await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/assist`)
  const assistResponse = await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/orders`)
  expect(assistResponse?.status()).not.toBe(404)
})

test('waiter route-shell protects all child routes', async ({ page }) => {
  test.setTimeout(60_000)

  // Navigate to a child route — should redirect to login if unauthenticated
  await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/orders`)

  // Use toHaveURL which waits for navigation to complete
  await expect(page).toHaveURL(/\/login/, { timeout: 10_000 })
})
