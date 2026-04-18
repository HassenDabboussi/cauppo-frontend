import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  storageState: 'e2e/.auth/owner-worker-0.json',
})
const page = await context.newPage()
const consoleErrors = []
const pageErrors = []

page.on('console', (message) => {
  if (message.type() === 'error') {
    consoleErrors.push(message.text())
  }
})

page.on('pageerror', (error) => {
  pageErrors.push(error.message)
})

try {
  await page.goto('http://app.cauppo.localhost/owner/restaurants', {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {})

  await page.getByRole('heading', { name: 'Restaurants', exact: true }).waitFor({
    state: 'visible',
    timeout: 20_000,
  })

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

  await page.getByText('Deactivate Restaurant', { exact: true }).last().waitFor({
    state: 'visible',
    timeout: 20_000,
  })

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
}import { chromium } from 'playwright'

const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://app.cauppo.localhost'
const routePath = process.env.VERIFY_ROUTE_PATH ?? '/owner/restaurants'
const routeHeading = process.env.VERIFY_ROUTE_HEADING ?? 'Restaurants'
const shouldVerifyDeleteLaunch = process.env.VERIFY_DELETE_LAUNCH !== 'false'

const browser = await chromium.launch({ headless: true })

try {
  const context = await browser.newContext({
    storageState: 'e2e/.auth/owner-worker-0.json',
  })

  try {
    const page = await context.newPage()

    page.on('pageerror', (error) => {
      console.error(`PAGEERROR ${error.message}`)
      console.error(`PAGEERROR_STACK ${error.stack ?? '<no-stack>'}`)
    })

    page.on('console', (message) => {
      if (message.type() === 'error') {
        console.error(`CONSOLE ${message.text()}`)
      }
    })

    await page.goto(`${baseUrl}${routePath}`, {
      timeout: 20_000,
      waitUntil: 'domcontentloaded',
    })

    await page.getByRole('heading', { name: routeHeading, exact: true }).waitFor({
      state: 'visible',
      timeout: 20_000,
    })

    if (!shouldVerifyDeleteLaunch) {
      console.log(`ROUTE_OK ${routePath}`)
    } else {
      await page.getByRole('tab', { name: 'Table', exact: true }).click()

      const actionsButton = page.getByRole('button', { name: /Open actions for / }).first()

      await actionsButton.waitFor({ state: 'visible', timeout: 20_000 })
      await actionsButton.click()

      await page.getByRole('menuitem', { name: 'Deactivate restaurant', exact: true }).click()
      await page.getByRole('alertdialog', { name: 'Deactivate Restaurant', exact: true }).waitFor({
        state: 'visible',
        timeout: 20_000,
      })

      console.log('OWNER_DELETE_LAUNCH_OK')
    }
  } finally {
    await context.close()
  }
} finally {
  await browser.close()
}