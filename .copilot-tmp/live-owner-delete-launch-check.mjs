import { chromium } from '@playwright/test'

const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://app.cauppo.localhost'
const storageStatePath = new URL('../e2e/.auth/owner-worker-0.json', import.meta.url)

const browser = await chromium.launch()

try {
  const context = await browser.newContext({
    storageState: storageStatePath.pathname,
  })

  try {
    const page = await context.newPage()

    await page.goto(`${baseUrl}/owner/restaurants`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'Restaurants', exact: true }).waitFor({ timeout: 20000 })
    await page.getByRole('tab', { name: 'Table' }).click()

    const actionButton = page.getByRole('button', { name: /Open actions for / }).first()
    await actionButton.waitFor({ timeout: 20000 })

    const actionLabel = await actionButton.getAttribute('aria-label')

    await actionButton.click()
    await page.getByRole('menuitem', { name: 'Deactivate restaurant', exact: true }).waitFor({ timeout: 20000 })
    await page.getByRole('menuitem', { name: 'Deactivate restaurant', exact: true }).click()
    await page.getByRole('alertdialog', { name: 'Deactivate Restaurant', exact: true }).waitFor({ timeout: 20000 })

    console.log(`LIVE_DELETE_LAUNCH_OK ${actionLabel ?? 'unknown-action-label'}`)
  } finally {
    await context.close()
  }
} finally {
  await browser.close()
}