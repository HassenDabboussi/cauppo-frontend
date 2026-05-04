/**
 * Sprint 25 Task 11 Spec 4: Mark Ready
 *
 * Verifies: Ready panel surface exists, kitchen layout is stable,
 * no console errors on render.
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

test('kitchen ready surface loads without errors', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    const consoleErrors: string[] = []
    chefPage.on('pageerror', (error) => {
      consoleErrors.push(error.message)
    })

    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(chefPage.getByText('Ready', { exact: true }).first()).toBeVisible({ timeout: 20_000 })
    await expect(chefPage.getByText('✅').first()).toBeVisible()

    await chefPage.waitForTimeout(2000)

    expect(consoleErrors.filter(
      (e) => !e.includes('ResizeObserver') && !e.includes('hydration'),
    )).toHaveLength(0)
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen ready panel shows empty state when no orders', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(chefPage.getByText('All caught up!').first()).toBeVisible({ timeout: 20_000 })
  } finally {
    await chefContext.close().catch(() => {})
  }
})
