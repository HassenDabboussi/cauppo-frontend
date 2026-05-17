/**
 * Sprint 25 Task 11 Spec 1: Kitchen Invitation Flow
 *
 * Verifies: CHEF role route exists, unauthenticated access redirects to login,
 * CHEF login -> role picker -> /kitchen landing, and the kitchen shell renders.
 */
import { expect, test } from '@playwright/test'

import { playwrightHarnessEnv } from '../test-env.js'
import {
  ensureAcceptedChefRolePickerState,
  restoreAcceptedChefRolePickerState,
  selectChefRole,
} from './accepted-chef-proof'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

test.beforeAll(async ({ browser }) => {
  await ensureAcceptedChefRolePickerState(browser)
})

test('kitchen page redirects to login when unauthenticated', async ({ page }) => {
  test.setTimeout(60_000)

  await page.goto(`${playwrightHarnessEnv.baseURL}/kitchen`)

  await expect(page).toHaveURL(/\/login/, { timeout: 10_000 })
})

test('chef login -> role picker -> kitchen landing', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)

    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    // Kitchen shell should render
    await expect(chefPage.getByRole('banner')).toBeVisible({ timeout: 20_000 })
    await expect(chefPage.getByText('Kitchen', { exact: true })).toBeVisible()
    await expect(chefPage.getByRole('main').getByText('Queue', { exact: true })).toBeVisible()
    await expect(chefPage.getByRole('main').getByText('Cooking', { exact: true })).toBeVisible()
    await expect(chefPage.getByRole('main').getByText('Ready', { exact: true })).toBeVisible()
    await expect(chefPage.getByRole('main').getByText('Done', { exact: true })).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen page does not show traditional nav layout when authenticated as chef', async ({
  browser,
}) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    // Should not have owner/customer nav
    await expect(chefPage.locator('nav')).toHaveCount(0)
    await expect(chefPage.getByRole('banner')).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})
