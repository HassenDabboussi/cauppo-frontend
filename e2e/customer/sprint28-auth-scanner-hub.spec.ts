import { expect, test } from '@playwright/test'

import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import {
  resolveSprint28PrimaryCustomerCredentials,
  sprint28CustomerProductTimeoutMs,
} from './sprint28-customer-product-proof'

test.describe.configure({ mode: 'serial', timeout: sprint28CustomerProductTimeoutMs })

test('sprint 28 customer real-auth entry lands on scanner and opens the Customer Hub', async ({ page }) => {
  const credentials = resolveSprint28PrimaryCustomerCredentials()

  await completeAppOwnedLogin(page, credentials)

  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 60_000 })
    .toBe('/scanner')
  expect(new URL(page.url()).pathname).not.toBe('/role-picker')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((role) => role.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  await expect(page.getByRole('heading', { name: /scan your table qr/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /open customer hub/i })).toBeVisible()

  await page.getByRole('button', { name: /open customer hub/i }).click()

  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 20_000 })
    .toBe('/profile/active-orders')
  await expect(page.getByRole('heading', { name: 'Customer Hub', exact: true })).toBeVisible()
  await expect(page.getByText('Live Now', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Order History', { exact: true })).toBeVisible()
  await expect(page.getByText('Feedbacks', { exact: true })).toBeVisible()
  await expect(page.getByText('Account', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: /scan to order/i }).first().click()
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 20_000 })
    .toBe('/scanner')
  await expect(page.getByRole('heading', { name: /scan your table qr/i })).toBeVisible()
})
