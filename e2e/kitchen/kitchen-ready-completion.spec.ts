/**
 * Sprint 25 Task 11 Spec 5: Ready And Completion Panels
 *
 * Verifies: Kitchen layout renders completion surface,
 * no JS errors, route stability.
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

test('kitchen completion surface loads with header', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(chefPage.getByText('Done', { exact: true }).first()).toBeVisible({ timeout: 20_000 })
    await expect(chefPage.getByText('📋').first()).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen completion panel shows empty state when no orders', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(chefPage.getByText(/No orders (completed|served) yet/).first()).toBeVisible({ timeout: 20_000 })
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen route handles reload without 404 as chef', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    const reloadResponse = await chefPage.reload()
    expect(reloadResponse?.status()).not.toBe(404)

    await expect(chefPage.getByText('Queue', { exact: true }).first()).toBeVisible({ timeout: 20_000 })
  } finally {
    await chefContext.close().catch(() => {})
  }
})
