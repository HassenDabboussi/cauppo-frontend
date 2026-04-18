import { expect, test } from '@playwright/test'

test.use({
  storageState: 'e2e/.auth/owner-worker-0.json',
})

test('live owner restaurants renders actions menu and opens the delete confirmation dialog', async ({ page }) => {
  await page.goto('/owner/restaurants')

  await expect(page.getByRole('heading', { name: 'Restaurants', exact: true })).toBeVisible({
    timeout: 20_000,
  })

  await page.getByRole('tab', { name: 'Table' }).click()

  const actionButton = page.getByRole('button', { name: /Open actions for / }).first()

  await expect(actionButton).toBeVisible({ timeout: 20_000 })
  await actionButton.click()

  const deactivateMenuItem = page.getByRole('menuitem', {
    name: 'Deactivate restaurant',
    exact: true,
  })

  await expect(deactivateMenuItem).toBeVisible({ timeout: 20_000 })
  await deactivateMenuItem.click()

  await expect(
    page.getByRole('alertdialog', { name: 'Deactivate Restaurant', exact: true }),
  ).toBeVisible({ timeout: 20_000 })
})