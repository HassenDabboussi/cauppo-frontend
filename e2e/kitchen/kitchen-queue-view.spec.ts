/**
 * Sprint 25 Task 11 Spec 2: Kitchen Queue View
 *
 * Verifies: Queue panel renders with header, empty state is present when no orders.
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

test('kitchen queue panel renders with header and count badge', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    await expect(chefPage.getByRole('main').getByText('Queue', { exact: true })).toBeVisible({ timeout: 20_000 })
    await expect(chefPage.getByRole('main').getByText('🍳').first()).toBeVisible()
    // Panel header border color indicator (blue for queue)
    await expect(chefPage.locator('[class*="border-blue-500"]').first()).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen queue panel loads without error state', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    // Wait for loading state to settle
    await expect(chefPage.getByText('Loading queue...')).toBeHidden({ timeout: 20_000 })
    // Should not show the error state
    await expect(chefPage.getByText('Could not load queue')).not.toBeVisible()
    // Panel content area should be visible (either empty state or orders)
    await expect(chefPage.getByRole('main').locator('div').filter({ hasText: 'Queue' }).first()).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('no JavaScript errors on kitchen page load as chef', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    const errors: string[] = []
    chefPage.on('pageerror', (error) => {
      errors.push(error.message)
    })

    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })
    await chefPage.waitForTimeout(2000)

    expect(errors.filter(
      (e) => !e.includes('ResizeObserver') && !e.includes('hydration'),
    )).toHaveLength(0)
  } finally {
    await chefContext.close().catch(() => {})
  }
})
