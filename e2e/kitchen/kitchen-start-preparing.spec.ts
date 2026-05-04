/**
 * Sprint 25 Task 11 Spec 3: Start Preparing
 *
 * Verifies: Preparing panel renders with header, empty state is present when no orders.
 */
import { expect, test } from '@playwright/test'

import {
  ensureAcceptedChefRolePickerState,
  restoreAcceptedChefRolePickerState,
  selectChefRole,
} from './accepted-chef-proof'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

test.beforeAll(async ({ browser }) => {
  await ensureAcceptedChefRolePickerState(browser)
})

test('kitchen preparing surface loads with header', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(chefPage.getByText('Cooking', { exact: true }).first()).toBeVisible({ timeout: 20_000 })
    await expect(chefPage.getByText('👨\u200d🍳').first()).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen preparing panel shows empty state when no orders', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(chefPage.getByText('Nothing cooking').first()).toBeVisible({ timeout: 20_000 })
  } finally {
    await chefContext.close().catch(() => {})
  }
})
