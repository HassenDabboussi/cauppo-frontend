import { test as base, expect } from '@playwright/test'

import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
  ensureOwnerRestaurantExists,
  restoreOwnerRoute,
} from './owner-auth'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/restaurants'),
)

test('live owner restaurants renders actions menu and opens the delete confirmation sheet', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page)
  const restaurantsHeading = page.getByRole('heading', { name: 'Restaurants', exact: true })

  await restoreOwnerRoute(page, workerStorageState, {
    destination: '/owner/restaurants',
    readyLocator: restaurantsHeading,
  })

  const restaurantPrecondition = await ensureOwnerRestaurantExists(page, workerStorageState, {
    forceCreate: true,
  })

  await page.getByRole('tab', { name: 'Table' }).click()

  const targetRow = page
    .locator('tbody tr')
    .filter({ hasText: restaurantPrecondition.restaurantName })
    .first()
  const actionButton = targetRow.getByRole('button', { name: /Open actions for / })

  await expect(targetRow).toBeVisible({ timeout: 20_000 })
  await expect(actionButton).toBeVisible({ timeout: 20_000 })
  await actionButton.click()

  const deactivateMenuItem = page.getByRole('menuitem', {
    name: 'Deactivate restaurant',
    exact: true,
  })

  await expect(deactivateMenuItem).toBeVisible({ timeout: 20_000 })
  await expect(deactivateMenuItem).toBeEnabled({ timeout: 20_000 })
  await deactivateMenuItem.click()

  await expect(
    page.getByRole('dialog', { name: 'Deactivate Restaurant', exact: true }),
  ).toBeVisible({
    timeout: 20_000,
  })

  assertNoOwnerRuntimeFailures(collectors)
})
