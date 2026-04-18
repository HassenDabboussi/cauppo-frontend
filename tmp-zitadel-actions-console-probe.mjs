import { chromium } from 'playwright'

const targetUrl = process.env.ZITADEL_CONSOLE_URL ?? 'http://auth.cauppo.localhost/ui/console'
const adminUsername =
  process.env.ZITADEL_ADMIN_USERNAME ?? 'admin@cauppo.auth.cauppo.localhost'
const adminPassword = process.env.ZITADEL_ADMIN_PASSWORD ?? 'Admin1234!'

async function postConnectJson(page, path, payload) {
  const accessToken = await page.evaluate(() => {
    const stores = [window.localStorage, window.sessionStorage]

    for (const store of stores) {
      for (let index = 0; index < store.length; index += 1) {
        const key = store.key(index)

        if (!key) {
          continue
        }

        const rawValue = store.getItem(key)

        if (!rawValue) {
          continue
        }

        try {
          const parsed = JSON.parse(rawValue)

          if (typeof parsed === 'string' && parsed.length > 0) {
            if (key.includes('access_token')) {
              return parsed
            }

            if (key.includes('id_token')) {
              return parsed
            }
          }

          if (typeof parsed?.access_token === 'string' && parsed.access_token.length > 0) {
            return parsed.access_token
          }

          if (typeof parsed?.accessToken === 'string' && parsed.accessToken.length > 0) {
            return parsed.accessToken
          }

          if (typeof parsed?.token === 'string' && parsed.token.length > 0) {
            return parsed.token
          }
        } catch {
          if (/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(rawValue)) {
            return rawValue
          }
        }
      }
    }

    return null
  })

  return page.evaluate(
    async ({ accessToken, path, payload }) => {
      const response = await fetch(path, {
        method: 'POST',
        headers: {
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
          'content-type': 'application/json',
          'connect-protocol-version': '1',
        },
        body: JSON.stringify(payload),
        credentials: 'include',
      })

      return {
        body: await response.text(),
        ok: response.ok,
        status: response.status,
      }
    },
    { accessToken, path, payload },
  )
}

async function continueWithButton(page) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
}

const browser = await chromium.launch({ headless: true })

try {
  const page = await browser.newPage()

  await page.goto(targetUrl, {
    timeout: 60_000,
    waitUntil: 'networkidle',
  })

  await page.locator('input[name="loginName"]').fill(adminUsername)
  await continueWithButton(page)

  await page.locator('input[type="password"]').waitFor({ timeout: 20_000 })
  await page.locator('input[type="password"]').fill(adminPassword)
  await continueWithButton(page)

  await page.waitForURL(/\/ui\/console/, { timeout: 30_000 })
  await page.waitForLoadState('networkidle', { timeout: 30_000 })

  const observedActionRequests = []
  const observedActionResponses = []
  const observedConsoleServiceRequests = []
  const observedConsoleServiceResponses = []

  page.on('request', (request) => {
    const url = request.url()

    if (/\/zitadel\.[^/]+\.Service\//.test(url)) {
      const headers = request.headers()

      observedConsoleServiceRequests.push({
        authorizationPreview: headers.authorization
          ? `${headers.authorization.slice(0, 20)}...(${headers.authorization.length})`
          : null,
        method: request.method(),
        url,
      })
    }

    if (!/ActionService|\/actions|\/executions|\/targets/i.test(url)) {
      return
    }

    const headers = request.headers()

    observedActionRequests.push({
      authorizationPreview: headers.authorization
        ? `${headers.authorization.slice(0, 20)}...(${headers.authorization.length})`
        : null,
      headers: Object.fromEntries(
        Object.entries(headers).filter(([key]) => key !== 'authorization'),
      ),
      method: request.method(),
      url,
    })
  })

  page.on('response', async (response) => {
    const url = response.url()

    if (/\/zitadel\.[^/]+\.Service\//.test(url)) {
      observedConsoleServiceResponses.push({
        bodyPreview: (await response.text().catch(() => '<unreadable>')).slice(0, 300),
        status: response.status(),
        url,
      })
    }

    if (!/ActionService|\/actions|\/executions|\/targets/i.test(url)) {
      return
    }

    observedActionResponses.push({
      bodyPreview: (await response.text().catch(() => '<unreadable>')).slice(0, 500),
      status: response.status(),
      url,
    })
  })

  await page.getByText('Actions', { exact: true }).click()
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined)

  const targetsResponse = await postConnectJson(
    page,
    '/zitadel.action.v2.ActionService/ListTargets',
    {},
  )
  const executionsResponse = await postConnectJson(
    page,
    '/zitadel.action.v2.ActionService/ListExecutions',
    {},
  )

  const summary = await page.evaluate(() => {
    const headings = Array.from(document.querySelectorAll('h1, h2, h3, [role="heading"]'))
      .map((node) => node.textContent?.trim())
      .filter(Boolean)

    const inputs = Array.from(document.querySelectorAll('input')).map((node) => ({
      id: node.id || null,
      name: node.getAttribute('name'),
      placeholder: node.getAttribute('placeholder'),
      type: node.getAttribute('type'),
    }))

    const buttons = Array.from(document.querySelectorAll('button'))
      .map((node) => node.textContent?.replace(/\s+/g, ' ').trim())
      .filter(Boolean)

    const localStorageEntries = Array.from({ length: window.localStorage.length }, (_, index) => {
      const key = window.localStorage.key(index)
      const value = key ? window.localStorage.getItem(key) : null

      return {
        key,
        valuePreview: value ? value.slice(0, 120) : null,
      }
    })

    const sessionStorageEntries = Array.from({ length: window.sessionStorage.length }, (_, index) => {
      const key = window.sessionStorage.key(index)
      const value = key ? window.sessionStorage.getItem(key) : null

      return {
        key,
        valuePreview: value ? value.slice(0, 120) : null,
      }
    })

    return {
      bodyText: document.body.innerText.replace(/\s+/g, ' ').trim(),
      buttons,
      headings,
      inputs,
      localStorageEntries,
      sessionStorageEntries,
      title: document.title,
      url: window.location.href,
    }
  })

  console.log(
    JSON.stringify(
      {
        executionsResponse,
        observedActionRequests,
        observedActionResponses,
        observedConsoleServiceRequests,
        observedConsoleServiceResponses,
        summary,
        targetsResponse,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}