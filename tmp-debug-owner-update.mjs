import { chromium } from 'playwright'

const ownerEmail = process.env.OWNER_E2E_EMAIL ?? 'test@cauppo.com'
const ownerPasswordCandidates = [process.env.OWNER_E2E_PASSWORD, 'Test@1234', 'TestPass123!'].filter(
  (value, index, collection) => Boolean(value) && collection.indexOf(value) === index,
)
const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://app.cauppo.localhost'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ baseURL: baseUrl })

page.on('response', async (response) => {
  const url = new URL(response.url())

  if (!/\/v1\/owner\/restaurants/.test(url.pathname)) {
    return
  }

  const method = response.request().method()

  if (method !== 'POST' && method !== 'PUT') {
    return
  }

  let body = '<unreadable>'

  try {
    body = await response.text()
  } catch {
    body = '<unreadable>'
  }

  console.log(`${method} ${url.pathname} ${response.status()} ${body}`)
})

async function loginAsOwner() {
  for (const password of ownerPasswordCandidates) {
    await page.goto('/login')
    await page.locator('#login-email').fill(ownerEmail)
    await page.locator('#login-password').fill(password)
    await page.getByRole('button', { name: 'Sign In', exact: true }).click()

    const rolePickerHeading = page.getByRole('heading', { name: 'Choose Your Role' })
    const loginError = page.getByText(/Invalid email or password\.|Unable to sign in right now\./)

    await page
      .waitForFunction(
        () =>
          /\/owner(?:\/|$)/.test(window.location.pathname) ||
          document.body.innerText.includes('Choose Your Role') ||
          document.body.innerText.includes('Invalid email or password.') ||
          document.body.innerText.includes('Unable to sign in right now.'),
        undefined,
        { timeout: 20_000 },
      )
      .catch(() => undefined)

    if (await loginError.isVisible().catch(() => false)) {
      continue
    }

    if (await rolePickerHeading.isVisible().catch(() => false)) {
      await page.getByRole('button', { name: /Select OWNER role/i }).click()
      await page.getByRole('button', { name: 'Continue' }).click()
    }

    await page.waitForURL(/\/owner(?:\/|$)/, { timeout: 20_000 })
    return
  }

  throw new Error('Owner login failed')
}

const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const fixture = {
  name: `Owner E2E Bistro ${uniqueSuffix}`,
  address: `88 Verification Avenue ${uniqueSuffix}, Tunis`,
  phone: '+216 71 555 010',
  description: `Real-stack onboarding verification ${uniqueSuffix}`,
  logoImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${uniqueSuffix}/logo.png`,
  coverImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${uniqueSuffix}/cover.png`,
}
const updated = {
  description: `${fixture.description} updated ${Date.now()}-edit`,
  logoImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${Date.now()}-edit/logo-updated.png`,
  coverImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${Date.now()}-edit/cover-updated.png`,
}

await loginAsOwner()
await page.goto('/owner/restaurants')
await page.getByRole('button', { name: 'Create Restaurant', exact: true }).click()

const createSheet = page.getByRole('dialog')
await createSheet.getByLabel('Restaurant Name').fill(fixture.name)
await createSheet.getByLabel('Address').fill(fixture.address)
await createSheet.getByLabel('Phone Number').fill(fixture.phone)
await createSheet.getByLabel('Logo Image URL').fill(fixture.logoImageUrl)
await createSheet.getByLabel('Cover Image URL').fill(fixture.coverImageUrl)
await createSheet.getByLabel('Description').fill(fixture.description)
await createSheet.getByRole('combobox', { name: 'Timezone' }).click()
await page.getByRole('option', { name: 'Europe/Paris' }).click()
await createSheet.getByRole('combobox', { name: 'Service Mode' }).click()
await page.getByRole('option', { name: 'Self service' }).click()
await page.locator('#opening-hours-monday').click()
await page.locator("input[type='time']").nth(0).fill('10:00')
await page.locator("input[type='time']").nth(1).fill('22:00')
await createSheet.getByRole('button', { name: 'Create Restaurant', exact: true }).click()
await page.getByText('Restaurant created', { exact: true }).waitFor({ timeout: 20_000 })

await page.getByRole('tab', { name: 'Table' }).click()

const matchingRow = page
  .getByRole('row')
  .filter({ has: page.getByText(fixture.name, { exact: true }) })
  .filter({ hasText: fixture.address })

await matchingRow.getByRole('button', { name: 'Edit', exact: true }).click()

const editSheet = page.getByRole('dialog')
await editSheet.getByLabel('Logo Image URL').fill(updated.logoImageUrl)
await editSheet.getByLabel('Cover Image URL').fill(updated.coverImageUrl)
await editSheet.getByLabel('Description').fill(updated.description)
await editSheet.getByRole('combobox', { name: 'Timezone' }).click()
await page.getByRole('option', { name: 'Africa/Tunis' }).click()
await editSheet.getByRole('combobox', { name: 'Service Mode' }).click()
await page.getByRole('option', { name: 'Waiter service' }).click()
await editSheet.getByRole('button', { name: 'Save Changes', exact: true }).click()
await page.getByText('Restaurant updated', { exact: true }).waitFor({ timeout: 20_000 })

await browser.close()