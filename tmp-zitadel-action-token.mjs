import { createHash, randomBytes } from 'node:crypto'

import { chromium } from 'playwright'

const authBaseUrl = 'http://auth.cauppo.localhost'
const consoleUrl = `${authBaseUrl}/ui/console`
const redirectUri = `${authBaseUrl}/ui/console/auth/callback`
const clientId = '368480334725185546'
const adminUsername = process.env.ZITADEL_ADMIN_USERNAME ?? 'admin@cauppo.auth.cauppo.localhost'
const adminPassword = process.env.ZITADEL_ADMIN_PASSWORD ?? 'Admin1234!'

function toBase64Url(value) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function createPkceVerifier() {
  return toBase64Url(randomBytes(32))
}

function createPkceChallenge(verifier) {
  return createHash('sha256').update(verifier).digest('base64url')
}

async function login(page) {
  await page.goto(consoleUrl, {
    timeout: 60_000,
    waitUntil: 'domcontentloaded',
  })

  const loginNameInput = page.locator('input[name="loginName"]')

  if (await loginNameInput.isVisible().catch(() => false)) {
    await loginNameInput.fill(adminUsername)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }

  const passwordInput = page.locator('input[type="password"]')

  if (!(await passwordInput.isVisible().catch(() => false))) {
    await Promise.race([
      page.waitForURL(/\/ui\/console/, { timeout: 30_000 }).catch(() => null),
      passwordInput.waitFor({ timeout: 30_000 }).catch(() => null),
    ])
  }

  if (await passwordInput.isVisible().catch(() => false)) {
    await passwordInput.fill(adminPassword)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }

  await page.waitForURL(/\/ui\/console/, { timeout: 45_000 })
}

async function exchangeConsoleToken(page) {
  const verifier = createPkceVerifier()
  const challenge = createPkceChallenge(verifier)
  const state = randomBytes(18).toString('base64url')
  const nonce = randomBytes(18).toString('base64url')
  const authorizeUrl = new URL(`${authBaseUrl}/oauth/v2/authorize`)

  authorizeUrl.searchParams.set('response_type', 'code')
  authorizeUrl.searchParams.set('client_id', clientId)
  authorizeUrl.searchParams.set('redirect_uri', redirectUri)
  authorizeUrl.searchParams.set('scope', 'openid profile email')
  authorizeUrl.searchParams.set('code_challenge', challenge)
  authorizeUrl.searchParams.set('code_challenge_method', 'S256')
  authorizeUrl.searchParams.set('nonce', nonce)
  authorizeUrl.searchParams.set('state', state)
  authorizeUrl.searchParams.set('prompt', 'none')

  try {
    await page.goto(authorizeUrl.toString(), {
      timeout: 60_000,
      waitUntil: 'domcontentloaded',
    })
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('net::ERR_ABORTED')) {
      throw error
    }
  }
  await page.waitForURL(/\/ui\/console\/auth\/callback/, { timeout: 45_000 })

  const callbackUrl = new URL(page.url())
  const code = callbackUrl.searchParams.get('code')

  if (!code) {
    throw new Error(`Authorization callback did not include a code: ${page.url()}`)
  }

  const tokenResponse = await fetch(`${authBaseUrl}/oauth/v2/token`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: clientId,
      code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    }),
  })
  const tokenBody = await tokenResponse.text()

  if (!tokenResponse.ok) {
    throw new Error(`Token exchange failed ${tokenResponse.status}: ${tokenBody}`)
  }

  const parsed = JSON.parse(tokenBody)

  if (typeof parsed.access_token !== 'string' || parsed.access_token.length === 0) {
    throw new Error(`Token exchange response did not include an access_token: ${tokenBody}`)
  }

  return parsed.access_token
}

async function callJson(url, init) {
  const response = await fetch(url, init)
  const bodyText = await response.text()
  let body = bodyText

  try {
    body = JSON.parse(bodyText)
  } catch {
    body = bodyText
  }

  return {
    body,
    status: response.status,
  }
}

const browser = await chromium.launch({ headless: true })

try {
  const context = await browser.newContext()
  const page = await context.newPage()

  await login(page)
  const accessToken = await exchangeConsoleToken(page)
  const headers = {
    authorization: `Bearer ${accessToken}`,
    'content-type': 'application/json',
  }

  const [functions, targets, executions] = await Promise.all([
    callJson(`${authBaseUrl}/v2/actions/executions/functions`, {
      headers: {
        authorization: `Bearer ${accessToken}`,
      },
      method: 'GET',
    }),
    callJson(`${authBaseUrl}/v2/actions/targets/search`, {
      body: JSON.stringify({}),
      headers,
      method: 'POST',
    }),
    callJson(`${authBaseUrl}/v2/actions/executions/search`, {
      body: JSON.stringify({}),
      headers,
      method: 'POST',
    }),
  ])

  console.log(
    JSON.stringify(
      {
        accessTokenPreview: `${accessToken.slice(0, 24)}...(${accessToken.length})`,
        currentUrl: page.url(),
        executions,
        functions,
        targets,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}