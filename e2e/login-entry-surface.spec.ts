import { expect, test } from '@playwright/test'

test('login entry serves the app-owned sign-in form without retired hosted-login affordances', async ({
  page,
}) => {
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

  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.locator('#login-password')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue to secure sign in' })).toBeVisible()
  await expect(page.getByText('or sign in with email')).toHaveCount(0)
  await expect(page.getByText('Remember me')).toHaveCount(0)
  await expect(
    page.getByText("Sign in continues through Cauppo's app-owned browser entry"),
  ).toBeVisible()

  expect(pageErrors).toEqual([])
  expect(consoleErrors).toEqual([])
})
