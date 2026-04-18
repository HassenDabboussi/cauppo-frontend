import { chromium } from '@playwright/test'

const routePath = process.env.VERIFY_ROUTE_PATH ?? '/owner/restaurants'
const routeHeading = process.env.VERIFY_ROUTE_HEADING ?? 'Restaurants'
const verifyDeleteLaunch = process.env.VERIFY_DELETE_LAUNCH !== 'false'
const storageStatePath = process.env.VERIFY_STORAGE_STATE ?? 'e2e/.auth/owner-worker-0.json'

const browser = await chromium.launch({ headless: true })
const contextOptions = storageStatePath ? { storageState: storageStatePath } : {}
const context = await browser.newContext(contextOptions)
const page = await context.newPage()
const consoleErrors = []
const pageErrors = []

page.on('console', (message) => {
  if (message.type() === 'error') {
    consoleErrors.push(message.text())
  }
})

page.on('pageerror', (error) => {
  pageErrors.push({
    message: error.message,
    stack: error.stack ?? null,
  })
})

try {
  await page.goto(`http://app.cauppo.localhost${routePath}`, {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {})

  await page.getByRole('heading', { name: routeHeading, exact: true }).waitFor({
    state: 'visible',
    timeout: 20_000,
  })

  if (verifyDeleteLaunch) {
    await page.getByRole('tab', { name: 'Table' }).click()

    const actionButton = page.getByRole('button', { name: /Open actions for / }).first()
    await actionButton.waitFor({ state: 'visible', timeout: 20_000 })
    await actionButton.click()

    const deactivateMenuItem = page.getByRole('menuitem', {
      name: 'Deactivate restaurant',
      exact: true,
    })
    await deactivateMenuItem.waitFor({ state: 'visible', timeout: 20_000 })
    await deactivateMenuItem.click()

    await page.getByRole('dialog').getByText('Deactivate Restaurant', { exact: true }).waitFor({
      state: 'visible',
      timeout: 20_000,
    })
  }

  console.log(
    JSON.stringify({
      ok: true,
      url: page.url(),
      consoleErrors,
      pageErrors,
    }),
  )
} catch (error) {
  console.log(
    JSON.stringify({
      ok: false,
      url: page.url(),
      consoleErrors,
      pageErrors,
      error: error instanceof Error ? error.message : String(error),
      body: await page.locator('body').innerText().catch(() => '<<body unavailable>>'),
    }),
  )
  process.exitCode = 1
} finally {
  await context.close()
  await browser.close()
}