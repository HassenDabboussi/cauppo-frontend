import { chromium } from 'playwright'

const ownerEmail = process.env.OWNER_E2E_EMAIL ?? 'test@cauppo.com'
const ownerPasswordCandidates = [process.env.OWNER_E2E_PASSWORD, 'Test@1234', 'TestPass123!'].filter(
  (value, index, collection) => Boolean(value) && collection.indexOf(value) === index,
)
const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://app.cauppo.localhost'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ baseURL: baseUrl })

page.on('console', (message) => {
  if (message.type() === 'error') {
    console.log(`CONSOLE_ERROR ${message.text()}`)
  }
})

page.on('response', async (response) => {
  const url = new URL(response.url())
  const path = url.pathname + url.search
  const status = response.status()

  if (
    status === 401 ||
    status === 429 ||
    /\/v1\/auth\//.test(url.pathname) ||
    /\/v1\/owner\/restaurants/.test(url.pathname) ||
    /\/v1\/owner\/organization/.test(url.pathname) ||
    /\/v1\/owner\/analytics/.test(url.pathname) ||
    /\/v1\/owner\/feedback/.test(url.pathname)
  ) {
    let body = ''

    try {
      body = await response.text()
    } catch {
      body = ''
    }

    if (body.length > 240) {
      body = body.slice(0, 240)
    }

    console.log(`RESPONSE ${status} ${response.request().method()} ${path} ${body}`)
  }
})

for (const password of ownerPasswordCandidates) {
  console.log(`LOGIN_ATTEMPT ${password}`)
  await page.goto('/login')
  await page.locator('#login-email').fill(ownerEmail)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await page.waitForTimeout(3000)
  console.log(`AFTER_LOGIN ${page.url()}`)

  const loginError = await page
    .getByText(/Invalid email or password\.|Unable to sign in right now\./)
    .isVisible()
    .catch(() => false)

  if (loginError) {
    console.log('LOGIN_ERROR_VISIBLE')
    continue
  }

  const rolePickerVisible = await page
    .getByRole('heading', { name: 'Choose Your Role' })
    .isVisible()
    .catch(() => false)

  if (rolePickerVisible) {
    const alertText = await page.getByRole('alert').textContent().catch(() => null)
    if (alertText) {
      console.log(`ROLE_PICKER_ALERT ${alertText.trim()}`)
    }

    await page.getByRole('button', { name: /Select OWNER role/i }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.waitForTimeout(3000)
    console.log(`AFTER_CONTINUE ${page.url()}`)

    const postAlert = await page.getByRole('alert').textContent().catch(() => null)
    if (postAlert) {
      console.log(`ROLE_PICKER_POST_ALERT ${postAlert.trim()}`)
    }
  }

  if (/\/owner(?:\/|$)/.test(new URL(page.url()).pathname)) {
    console.log('OWNER_ROUTE_REACHED')
    await page.goto('/owner/restaurants')
    await page.waitForTimeout(4000)
    console.log(`AFTER_OWNER_RESTAURANTS ${page.url()}`)
    break
  }
}

await browser.close()
