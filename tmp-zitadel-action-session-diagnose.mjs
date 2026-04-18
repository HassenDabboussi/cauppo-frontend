import { chromium } from 'playwright'

const targetUrl = process.env.ZITADEL_CONSOLE_URL ?? 'http://auth.cauppo.localhost/ui/console'
const adminUsername = process.env.ZITADEL_ADMIN_USERNAME ?? 'admin@cauppo.auth.cauppo.localhost'
const adminPassword = process.env.ZITADEL_ADMIN_PASSWORD ?? 'Admin1234!'

function summarizeResponse(status, bodyText) {
  let parsedBody = null

  try {
    parsedBody = JSON.parse(bodyText)
  } catch {
    parsedBody = bodyText.slice(0, 1000)
  }

  return {
    body: parsedBody,
    status,
  }
}

function parseSessionCookie(rawValue) {
  if (typeof rawValue !== 'string' || rawValue.length === 0) {
    return null
  }

  try {
    return JSON.parse(decodeURIComponent(rawValue))
  } catch {
    return null
  }
}

function summarizeSessionCookie(decodedSessionsCookie) {
  if (!Array.isArray(decodedSessionsCookie)) {
    return decodedSessionsCookie
  }

  return decodedSessionsCookie.map((entry) => {
    const token = typeof entry?.token === 'string' ? entry.token : null

    return {
      hasToken: Boolean(token),
      id: entry?.id ?? null,
      scopesCount: Array.isArray(entry?.scopes) ? entry.scopes.length : null,
      tokenPreview: token ? `${token.slice(0, 24)}...(${token.length})` : null,
    }
  })
}

async function login(page) {
  await page.goto(targetUrl, {
    timeout: 60_000,
    waitUntil: 'domcontentloaded',
  })

  const loginNameInput = page.locator('input[name="loginName"]')

  if (await loginNameInput.isVisible().catch(() => false)) {
    await loginNameInput.fill(adminUsername)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }

  const passwordInput = page.locator('input[type="password"]')

  if (await passwordInput.isVisible().catch(() => false)) {
    await passwordInput.fill(adminPassword)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  } else {
    await Promise.race([
      page.waitForURL(/\/ui\/console/, { timeout: 30_000 }).catch(() => null),
      passwordInput.waitFor({ timeout: 30_000 }).catch(() => null),
    ])

    if (await passwordInput.isVisible().catch(() => false)) {
      await passwordInput.fill(adminPassword)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
    }
  }

  await page.waitForURL(/\/ui\/console/, { timeout: 45_000 })
  await page.locator('body').waitFor({ timeout: 10_000 })

  if (page.url().includes('/auth/callback')) {
    await page.goto('http://auth.cauppo.localhost/ui/console', {
      timeout: 30_000,
      waitUntil: 'domcontentloaded',
    })
    await page.locator('body').waitFor({ timeout: 10_000 })
  }
}

async function extractBrowserToken(page) {
  return page.evaluate(() => {
    const isJwt = (value) => /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(value)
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

        if (isJwt(rawValue)) {
          return rawValue
        }

        try {
          const parsed = JSON.parse(rawValue)

          if (typeof parsed === 'string' && isJwt(parsed)) {
            return parsed
          }

          if (typeof parsed?.access_token === 'string' && isJwt(parsed.access_token)) {
            return parsed.access_token
          }

          if (typeof parsed?.accessToken === 'string' && isJwt(parsed.accessToken)) {
            return parsed.accessToken
          }

          if (typeof parsed?.token === 'string' && isJwt(parsed.token)) {
            return parsed.token
          }
        } catch {
          continue
        }
      }
    }

    return null
  })
}

async function snapshotBrowserStorage(page) {
  return page.evaluate(() => ({
    localStorage: Object.fromEntries(
      Array.from({ length: window.localStorage.length }, (_, index) => {
        const key = window.localStorage.key(index)
        const value = key ? window.localStorage.getItem(key) : null
        return [key ?? `local-${index}`, value?.slice(0, 160) ?? null]
      }),
    ),
    sessionStorage: Object.fromEntries(
      Array.from({ length: window.sessionStorage.length }, (_, index) => {
        const key = window.sessionStorage.key(index)
        const value = key ? window.sessionStorage.getItem(key) : null
        return [key ?? `session-${index}`, value?.slice(0, 160) ?? null]
      }),
    ),
  }))
}

async function main() {
  const browser = await chromium.launch({ headless: true })

  try {
    const context = await browser.newContext()
    const page = await context.newPage()
    let observedAuthorizationHeader = null
    let observedTokenResponse = null
    const observedRequests = []

    page.on('request', (request) => {
      observedRequests.push({
        method: request.method(),
        url: request.url(),
      })

      const authorization = request.headers().authorization

      if (!authorization || observedAuthorizationHeader) {
        return
      }

      if (
        request.url().includes('/v2/actions/')
        || request.url().includes('/zitadel.')
        || request.url().includes('/management/')
      ) {
        observedAuthorizationHeader = authorization
      }
    })

    page.on('response', async (response) => {
      if (observedTokenResponse || !response.url().includes('/oauth/v2/token')) {
        return
      }

      observedTokenResponse = {
        body: await response.text().catch(() => '<unreadable>'),
        status: response.status(),
        url: response.url(),
      }
    })

    await login(page)

    const accessToken = await extractBrowserToken(page)
    const browserStorage = await snapshotBrowserStorage(page)
    const bodyPreview = (await page.locator('body').innerText().catch(() => '')).slice(0, 1500)
    const cookies = await context.cookies()
    const sessionsCookie = cookies.find((cookie) => cookie.name === 'sessions')
    const decodedSessionsCookie = parseSessionCookie(sessionsCookie?.value)
    const sessionCookieToken = Array.isArray(decodedSessionsCookie)
      && typeof decodedSessionsCookie[0]?.token === 'string'
      ? decodedSessionsCookie[0].token
      : null

    const request = context.request
    const authHeader = accessToken
      ? `Bearer ${accessToken}`
      : sessionCookieToken
        ? `Bearer ${sessionCookieToken}`
      : observedAuthorizationHeader
    const headers = authHeader
      ? {
          authorization: authHeader,
        }
      : undefined

    const [functionsResponse, methodsResponse, servicesResponse, targetsResponse, executionsResponse] = await Promise.all([
      request.get('http://auth.cauppo.localhost/v2/actions/executions/functions', { headers }),
      request.get('http://auth.cauppo.localhost/v2/actions/executions/methods', { headers }),
      request.get('http://auth.cauppo.localhost/v2/actions/executions/services', { headers }),
      request.post('http://auth.cauppo.localhost/v2/actions/targets/search', {
        headers,
        data: {},
      }),
      request.post('http://auth.cauppo.localhost/v2/actions/executions/search', {
        headers,
        data: {},
      }),
    ])

    const result = {
      accessTokenFound: Boolean(accessToken),
      browserStorage,
      bodyPreview,
      cookies: cookies.map((cookie) => ({
        domain: cookie.domain,
        expires: cookie.expires,
        name: cookie.name,
        path: cookie.path,
        valuePreview: cookie.value.slice(0, 80),
      })),
      currentUrl: page.url(),
      decodedSessionsCookie: summarizeSessionCookie(decodedSessionsCookie),
      observedRequests: observedRequests.slice(0, 80),
      observedAuthorizationHeaderPreview: observedAuthorizationHeader
        ? `${observedAuthorizationHeader.slice(0, 24)}...(${observedAuthorizationHeader.length})`
        : null,
      observedTokenResponse,
      executions: summarizeResponse(executionsResponse.status(), await executionsResponse.text()),
      functions: summarizeResponse(functionsResponse.status(), await functionsResponse.text()),
      methods: summarizeResponse(methodsResponse.status(), await methodsResponse.text()),
      services: summarizeResponse(servicesResponse.status(), await servicesResponse.text()),
      targets: summarizeResponse(targetsResponse.status(), await targetsResponse.text()),
    }

    console.log(JSON.stringify(result, null, 2))
  } finally {
    await browser.close()
  }
}

await main()