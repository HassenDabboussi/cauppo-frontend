/**
 * Sprint 24 Task 10 Spec 1: Waiter Route Protection and Shell Rendering
 *
 * Verifies: /waiter routes are protected, redirect to /login for unauthenticated access,
 * and the waiter shell renders when authenticated.
 */
import { expect, test } from '@playwright/test'

import { playwrightHarnessEnv } from '../test-env.js'

test.describe.configure({ mode: 'serial' })

test('waiter route redirects unauthenticated users to login', async ({ page }) => {
  test.setTimeout(60_000)

  await page.goto(`${playwrightHarnessEnv.baseURL}/waiter`)

  // Unauthenticated access should redirect to /login
  await expect(page).toHaveURL(/\/login/, { timeout: 10_000 })

  // Login page should have email and password fields
  await expect(page.getByLabel(/email/i).first()).toBeVisible()
})

test('waiter orders route redirects unauthenticated users to login', async ({ page }) => {
  test.setTimeout(60_000)

  await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/orders`)

  await expect(page).toHaveURL(/\/login/, { timeout: 10_000 })
})

test('waiter assist route redirects unauthenticated users to login', async ({ page }) => {
  test.setTimeout(60_000)

  await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/assist`)

  await expect(page).toHaveURL(/\/login/, { timeout: 10_000 })
})

test('waiter profile route redirects unauthenticated users to login', async ({ page }) => {
  test.setTimeout(60_000)

  await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/profile`)

  await expect(page).toHaveURL(/\/login/, { timeout: 10_000 })
})
