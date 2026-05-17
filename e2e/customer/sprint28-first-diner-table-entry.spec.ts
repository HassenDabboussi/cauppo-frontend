import { expect, test } from '@playwright/test'

import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import {
  createActiveRoleApiContext,
  createOrderableMenuItem,
  createProofTable,
  ensureServiceMode,
} from '../kitchen/remediation-proof-helpers'
import { readSprint23AcceptedManagerMetadata } from '../manager/sprint23-manager-proof-state'
import {
  createSprint28CustomerSession,
  disposeSprint28CustomerSession,
  sprint28CustomerProductTimeoutMs,
} from './sprint28-customer-product-proof'

test.describe.configure({ mode: 'serial', timeout: sprint28CustomerProductTimeoutMs })

test('sprint 28 first diner auto-starts a shared ordering round and lands directly in menu', async ({
  browser,
}) => {
  const managerMetadata = readSprint23AcceptedManagerMetadata()
  expect(
    managerMetadata?.restaurantId,
    'Fixed manager metadata must be available from Phase A.',
  ).toBeTruthy()

  const managerContext = await browser.newContext({ serviceWorkers: 'block' })
  const managerPage = await managerContext.newPage()
  const customerSession = await createSprint28CustomerSession(browser)

  try {
    await completeAppOwnedLogin(managerPage, {
      email: managerMetadata?.managerEmail ?? '',
      password: 'Task15Invite123!',
    })
    await expect
      .poll(async () => new URL(managerPage.url()).pathname, { timeout: 60_000 })
      .toMatch(/\/(role-picker|manager)(?:\/|$)/)

    if (new URL(managerPage.url()).pathname === '/role-picker') {
      await managerPage
        .locator('label')
        .filter({ has: managerPage.getByRole('radio', { name: /MANAGER/i }) })
        .first()
        .click()
      await managerPage.getByRole('button', { name: /^continue$/i }).click()
    }

    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
        {
          timeout: 60_000,
        },
      )
      .toBe('MANAGER')

    const managerApiContext = await createActiveRoleApiContext(managerPage)
    await ensureServiceMode(managerApiContext, 'WAITER')
    const table = await createProofTable(managerApiContext, 'Sprint28-First-Diner')
    await createOrderableMenuItem(managerApiContext)

    await customerSession.page.goto(`/table/${table.id}/menu`)

    await expect
      .poll(async () => new URL(customerSession.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${table.id}/menu`)
    await expect(customerSession.page.getByPlaceholder('Search menu…')).toBeVisible({
      timeout: 30_000,
    })
    await expect(customerSession.page.getByText(/shared order/i).first()).toBeVisible({
      timeout: 30_000,
    })
    await expect(customerSession.page.getByText(/organizer/i).first()).toBeVisible({
      timeout: 30_000,
    })
    await expect(customerSession.page.getByText(/join existing session/i)).toHaveCount(0)
    await expect(customerSession.page.getByText(/browse only/i)).toHaveCount(0)

    await managerApiContext.dispose()
  } finally {
    await disposeSprint28CustomerSession(customerSession)
    await managerContext.close().catch(() => {})
  }
})
