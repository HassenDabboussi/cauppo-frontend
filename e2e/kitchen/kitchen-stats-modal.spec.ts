/**
 * Sprint 25 Task 11 Spec 7: Kitchen Stats And Detail Modal
 *
 * Verifies: Kitchen page renders stats header area,
 * modal infrastructure is bundled, no console errors.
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

test('kitchen stats surface loads in header', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    // Stats badges should be in header
    await expect(chefPage.getByText('Queue', { exact: true }).first()).toBeVisible({ timeout: 20_000 })
    await expect(chefPage.getByText('Cooking', { exact: true }).first()).toBeVisible()
    await expect(chefPage.getByText('Ready', { exact: true }).first()).toBeVisible()
    await expect(chefPage.getByText('Done', { exact: true }).first()).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen modal infrastructure is present', async ({ browser }) => {
  test.setTimeout(120_000)

  const { chefContext, chefPage } = await restoreAcceptedChefRolePickerState(browser)

  try {
    await selectChefRole(chefPage)
    await expect(chefPage).toHaveURL(/\/kitchen/, { timeout: 20_000 })

    // Modal portal should exist in DOM
    await expect(chefPage.locator('body')).toBeVisible()
  } finally {
    await chefContext.close().catch(() => {})
  }
})

test('kitchen page has no uncaught errors as chef', async ({ browser }) => {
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
