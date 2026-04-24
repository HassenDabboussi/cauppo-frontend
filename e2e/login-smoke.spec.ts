import { expect, test } from '@playwright/test'

test('login route renders without a bootstrap crash', async ({ page }) => {
  const pageErrors: string[] = []
  const consoleErrors: string[] = []

  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text())
    }
  })

  await page.goto('/login')

  await expect(page.getByText('Welcome to Cauppo')).toBeVisible()
  await expect(page.locator('#login-form')).toBeVisible()

  expect(pageErrors).toEqual([])
  expect(consoleErrors).toEqual([])
})
