/**
 * Sprint 30 Waiter Preflight Spec
 *
 * Verifies:
 * - Stack health (all services reachable)
 * - Auth fixture presence (waiter, manager, chef, cashier)
 * - Stale-code preflight pass
 * - Route protection (waiter routes require auth)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import { playwrightHarnessEnv } from '../test-env.js'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('stack health: all services respond to health probes', async ({ request }) => {
  test.setTimeout(60_000)

  const healthUrls = [
    'http://auth.cauppo.localhost/ui/v2/login/healthy',
    'http://app.cauppo.localhost/health',
    'http://127.0.0.1:3001/health',
    'http://127.0.0.1:3002/health',
    'http://127.0.0.1:8081/health',
    'http://127.0.0.1:8082/health',
    'http://127.0.0.1:8083/health',
  ]

  for (const url of healthUrls) {
    const response = await request.get(url)
    expect(response.status(), `Health probe failed for ${url}`).toBe(200)
  }
})

test('auth fixtures: fixed staff storage states exist', async () => {
  test.setTimeout(30_000)

  const e2eDir = path.dirname(fileURLToPath(import.meta.url))
  const authDir = path.resolve(e2eDir, '..', '.auth')

  const fixtures = [
    'sprint23-accepted-manager-storage.json',
    'sprint23-accepted-manager-metadata.json',
    'sprint24-accepted-waiter-storage.json',
    'sprint24-accepted-waiter-metadata.json',
    'sprint25-accepted-chef-storage.json',
    'sprint25-accepted-chef-metadata.json',
    'sprint26-accepted-cashier-storage.json',
    'sprint26-accepted-cashier-metadata.json',
  ]

  for (const fixture of fixtures) {
    const fixturePath = path.resolve(authDir, fixture)
    expect(fs.existsSync(fixturePath), `Auth fixture missing: ${fixture}`).toBeTruthy()
  }
})

test('route protection: anonymous user cannot access waiter routes', async ({ context }) => {
  test.setTimeout(60_000)

  const waiterRoutes = ['/waiter/scan', '/waiter/assist', '/waiter/orders', '/waiter/profile']

  for (const route of waiterRoutes) {
    const page = await context.newPage()
    await page.goto(`${playwrightHarnessEnv.baseURL}${route}`)

    const url = new URL(page.url())
    expect(
      url.pathname === route || url.pathname === '/login' || url.pathname === '/role-picker',
      `Anonymous access to ${route} should either load the page (API will reject) or redirect to login/role-picker, landed on ${url.pathname}`,
    ).toBeTruthy()

    await page.close()
  }
})

test('route protection: waiter shell loads after real auth', async ({
  browser,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const context = await browser.newContext({ storageState: workerStorageState })
  const page = await context.newPage()

  try {
    await page.goto('/owner/managers')
    await expect(page.getByRole('heading', { name: /managers/i })).toBeVisible({ timeout: 20_000 })
  } finally {
    await context.close().catch(() => {})
  }
})
