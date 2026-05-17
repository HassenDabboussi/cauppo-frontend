import { test, expect } from '@playwright/test'

import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'

test.setTimeout(180_000)

test('sprint 27 customer auth: single-role customer email-password login lands directly on /scanner without role picker', async ({
  page,
}) => {
  const credentials = {
    email: process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ?? '',
    password: process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ?? '',
  }

  expect(
    credentials.email,
    'Sprint 27 customer auth proof requires CAUPPO_SPRINT27_CUSTOMER_EMAIL',
  ).toBeTruthy()
  expect(
    credentials.password,
    'Sprint 27 customer auth proof requires CAUPPO_SPRINT27_CUSTOMER_PASSWORD',
  ).toBeTruthy()

  await completeAppOwnedLogin(page, credentials)

  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/scanner')

  expect(new URL(page.url()).pathname).not.toBe('/role-picker')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((role) => role.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  await expect(page.getByRole('heading', { name: /scan your table qr/i })).toBeVisible()
})
