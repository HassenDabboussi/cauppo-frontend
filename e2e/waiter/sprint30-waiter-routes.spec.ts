/**
 * Sprint 30 Waiter Vertical Slice Certification
 *
 * Verifies: scanner page, order detail route, and profile page exist
 * with proper route wiring.
 */
import { expect, test } from '@playwright/test'

import { playwrightHarnessEnv } from '../test-env.js'

test.describe.configure({ mode: 'serial' })

test('scanner page exists in router', async ({ context }) => {
  test.setTimeout(60_000)

  const page = await context.newPage()
  const response = await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/scan`)
  expect(response?.status()).not.toBe(404)
})

test('order detail page route exists', async ({ context }) => {
  test.setTimeout(60_000)

  const page = await context.newPage()
  const response = await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/orders/test-order-id`)
  expect(response?.status()).not.toBe(404)
})

test('assist page route exists', async ({ context }) => {
  test.setTimeout(60_000)

  const page = await context.newPage()
  const response = await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/assist`)
  expect(response?.status()).not.toBe(404)
})

test('profile page route exists', async ({ context }) => {
  test.setTimeout(60_000)

  const page = await context.newPage()
  const response = await page.goto(`${playwrightHarnessEnv.baseURL}/waiter/profile`)
  expect(response?.status()).not.toBe(404)
})
