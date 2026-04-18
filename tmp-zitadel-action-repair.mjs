import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const consoleUrl = 'http://auth.cauppo.localhost/ui/console'
const consoleRedirectUri = 'http://auth.cauppo.localhost/ui/console/auth/callback'
const consoleClientId = '368480334725185546'
const authBaseUrl = 'http://auth.cauppo.localhost'
const apiBaseUrl = 'http://api.cauppo.localhost'
const appBaseUrl = 'http://app.cauppo.localhost'
const adminUsername = process.env.ZITADEL_ADMIN_USERNAME ?? 'admin@cauppo.auth.cauppo.localhost'
const adminPassword = process.env.ZITADEL_ADMIN_PASSWORD ?? 'Admin1234!'
const targetEndpoint = 'http://zitadel-complement-token-target:8091/preaccesstoken'
const targetName = 'cauppo-preaccesstoken'
const requiredClaimKeys = ['roleId', 'role', 'contextId', 'contextType', 'contextName']
const authStorageKey = 'cauppo_auth_v1'

function decodeJwtPayload(token) {
  const [, payload] = token.split('.')

  if (!payload) {
    throw new Error('JWT payload is missing.')
  }

  const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4 || 4)) % 4)

  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'))
}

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

function normalizeArray(value) {
  if (Array.isArray(value)) {
    return value
  }

  if (Array.isArray(value?.targets)) {
    return value.targets
  }

  if (Array.isArray(value?.executions)) {
    return value.executions
  }

  if (Array.isArray(value?.functions)) {
    return value.functions
  }

  if (Array.isArray(value?.names)) {
    return value.names
  }

  if (Array.isArray(value?.result)) {
    return value.result
  }

  if (Array.isArray(value?.details)) {
    return value.details
  }

  return []
}

async function postJson(url, { body, headers, method = 'POST' } = {}) {
  const response = await fetch(url, {
    method,
    headers: {
      accept: 'application/json',
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  const rawText = await response.text()
  let parsedBody = rawText

  try {
    parsedBody = rawText.length > 0 ? JSON.parse(rawText) : null
  } catch {
    parsedBody = rawText
  }

  return {
    body: parsedBody,
    ok: response.ok,
    status: response.status,
  }
}

async function extractAccessToken(page) {
  return page.evaluate(() => {
    const stores = [window.localStorage, window.sessionStorage]
    let fallbackToken = null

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

            if (key.includes('id_token') && !fallbackToken) {
              fallbackToken = parsed
            }
          }

          if (typeof parsed?.access_token === 'string' && parsed.access_token.length > 0) {
            return parsed.access_token
          }

          if (typeof parsed?.accessToken === 'string' && parsed.accessToken.length > 0) {
            return parsed.accessToken
          }
        } catch {
          if (/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(rawValue) && !fallbackToken) {
            fallbackToken = rawValue
          }
        }
      }
    }

    return fallbackToken
  })
}

async function fetchFromConsolePage(page, path, { body, method = 'POST' } = {}) {
  return page.evaluate(
    async ({ body, method, path }) => {
      const response = await fetch(path, {
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'include',
        headers: {
          accept: 'application/json',
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        method,
      })

      const rawText = await response.text()
      let parsedBody = rawText

      try {
        parsedBody = rawText.length > 0 ? JSON.parse(rawText) : null
      } catch {
        parsedBody = rawText
      }

      return {
        body: parsedBody,
        ok: response.ok,
        status: response.status,
      }
    },
    { body, method, path },
  )
}

async function snapshotBrowserStorage(page) {
  return page.evaluate(() => ({
    localStorageEntries: Array.from({ length: window.localStorage.length }, (_, index) => {
      const key = window.localStorage.key(index)
      return {
        key,
        value: key ? window.localStorage.getItem(key) : null,
      }
    }),
    sessionStorageEntries: Array.from({ length: window.sessionStorage.length }, (_, index) => {
      const key = window.sessionStorage.key(index)
      return {
        key,
        value: key ? window.sessionStorage.getItem(key) : null,
      }
    }),
  }))
}

async function exchangeConsoleToken(page) {
  const verifier = createPkceVerifier()
  const challenge = createPkceChallenge(verifier)
  const state = randomBytes(18).toString('base64url')
  const nonce = randomBytes(18).toString('base64url')
  const authorizeUrl = new URL(`${authBaseUrl}/oauth/v2/authorize`)

  authorizeUrl.searchParams.set('response_type', 'code')
  authorizeUrl.searchParams.set('client_id', consoleClientId)
  authorizeUrl.searchParams.set('redirect_uri', consoleRedirectUri)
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
    body: new URLSearchParams({
      client_id: consoleClientId,
      code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: consoleRedirectUri,
    }),
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
    },
    method: 'POST',
  })
  const tokenBody = await tokenResponse.text()

  if (!tokenResponse.ok) {
    throw new Error(`Console token exchange failed ${tokenResponse.status}: ${tokenBody}`)
  }

  const parsed = JSON.parse(tokenBody)

  if (typeof parsed.access_token !== 'string' || parsed.access_token.length === 0) {
    throw new Error(`Console token exchange response did not include an access_token: ${tokenBody}`)
  }

  return parsed.access_token
}

async function loginToConsole(page) {
  const result = {
    credentialsAccepted: false,
    loginPrompted: false,
    passwordPrompted: false,
    usedProvidedCredentials: false,
  }

  await page.goto(consoleUrl, {
    timeout: 60_000,
    waitUntil: 'networkidle',
  })

  const loginNameInput = page.locator('input[name="loginName"]')

  if (!(await loginNameInput.isVisible().catch(() => false))) {
    await Promise.race([
      loginNameInput.waitFor({ timeout: 30_000 }).catch(() => null),
      page.waitForURL(/\/ui\/console(\/actions)?$/, { timeout: 30_000 }).catch(() => null),
    ])
  }

  if (await loginNameInput.isVisible().catch(() => false)) {
    result.loginPrompted = true
    result.usedProvidedCredentials = true
    await loginNameInput.fill(adminUsername)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }

  const passwordInput = page.locator('input[type="password"]')

  if (!(await passwordInput.isVisible().catch(() => false))) {
    await Promise.race([
      passwordInput.waitFor({ timeout: 30_000 }).catch(() => null),
      page.waitForURL(/\/ui\/console/, { timeout: 30_000 }).catch(() => null),
    ])
  }

  if (await passwordInput.isVisible().catch(() => false)) {
    result.passwordPrompted = true
    result.usedProvidedCredentials = true
    await passwordInput.fill(adminPassword)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }

  await page.waitForURL(/\/ui\/console/, { timeout: 45_000 })
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined)
  await page.getByText('Actions', { exact: true }).click().catch(() => undefined)
  await page.waitForURL(/\/ui\/console\/actions/, { timeout: 30_000 }).catch(() => undefined)
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined)
  result.credentialsAccepted = true

  return result
}

async function readOwnerFixture() {
  const fixturePath = path.resolve(__dirname, '..', 'user-service', 'tests', 'fixtures', 'test-owner-bootstrap.json')
  const raw = await fs.readFile(fixturePath, 'utf8')

  return {
    fixturePath,
    value: JSON.parse(raw),
  }
}

function assertRequiredClaims(claims, expected) {
  for (const key of requiredClaimKeys) {
    if (!(key in claims)) {
      throw new Error(`Access token is missing required claim ${key}.`)
    }
  }

  if (claims.roleId !== expected.ownerRoleId) {
    throw new Error(`roleId mismatch. Received ${claims.roleId}, expected ${expected.ownerRoleId}.`)
  }

  if (claims.role !== 'OWNER') {
    throw new Error(`role mismatch. Received ${claims.role}, expected OWNER.`)
  }

  if (claims.contextId !== expected.organizationId) {
    throw new Error(`contextId mismatch. Received ${claims.contextId}, expected ${expected.organizationId}.`)
  }

  if (claims.contextType !== 'ORGANIZATION') {
    throw new Error(`contextType mismatch. Received ${claims.contextType}, expected ORGANIZATION.`)
  }

  if (claims.contextName !== expected.organizationName) {
    throw new Error(`contextName mismatch. Received ${claims.contextName}, expected ${expected.organizationName}.`)
  }
}

function buildStoredSession(loginBody, selectRoleBody) {
  const selectedRole = selectRoleBody.selectedRole
  const roles = [selectedRole, ...loginBody.roles.filter((role) => role.roleId !== selectedRole.roleId)]

  return {
    refreshToken: selectRoleBody.refreshToken,
    roles,
    user: loginBody.user,
    version: 2,
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true })

  try {
    const consoleContext = await browser.newContext()
    const consolePage = await consoleContext.newPage()
    const loginResult = await loginToConsole(consolePage)
    let consoleAccessToken = null

    try {
      consoleAccessToken = await exchangeConsoleToken(consolePage)
    } catch {
      consoleAccessToken = await extractAccessToken(consolePage)
    }

    if (!consoleAccessToken) {
      const storageSnapshot = await snapshotBrowserStorage(consolePage)
      console.error(JSON.stringify({ loginResult, storageSnapshot }, null, 2))
      throw new Error('Console login completed but no usable access token was found in browser storage.')
    }

    const authHeaders = {
      authorization: `Bearer ${consoleAccessToken}`,
    }

    const functionsResponse = await postJson(`${authBaseUrl}/v2/actions/executions/functions`, {
      headers: authHeaders,
      method: 'GET',
    })

    if (!functionsResponse.ok) {
      throw new Error(`Failed to list execution functions: ${functionsResponse.status} ${JSON.stringify(functionsResponse.body)}`)
    }

    const functionNames = normalizeArray(functionsResponse.body)

    if (!functionNames.includes('preaccesstoken')) {
      throw new Error('The active Zitadel action catalog does not expose the preaccesstoken function.')
    }

    const targetsBeforeResponse = await postJson(`${authBaseUrl}/v2/actions/targets/search`, {
      body: {},
      headers: authHeaders,
    })

    if (!targetsBeforeResponse.ok) {
      throw new Error(`Failed to list action targets: ${targetsBeforeResponse.status} ${JSON.stringify(targetsBeforeResponse.body)}`)
    }

    const targetsBefore = normalizeArray(targetsBeforeResponse.body)
    let activeTarget = targetsBefore.find(
      (target) => target?.endpoint === targetEndpoint || target?.name === targetName,
    )
    let createdTarget = null

    if (!activeTarget) {
      const createTargetResponse = await postJson(`${authBaseUrl}/v2/actions/targets`, {
        body: {
          endpoint: targetEndpoint,
          name: targetName,
          payloadType: 'PAYLOAD_TYPE_JSON',
          restCall: {
            interruptOnError: true,
          },
          timeout: '10s',
        },
        headers: authHeaders,
      })

      if (!createTargetResponse.ok) {
        throw new Error(`Failed to create action target: ${createTargetResponse.status} ${JSON.stringify(createTargetResponse.body)}`)
      }

      createdTarget = createTargetResponse.body
      activeTarget = {
        endpoint: targetEndpoint,
        id: createTargetResponse.body?.id,
        name: targetName,
      }
    }

    if (!activeTarget?.id) {
      throw new Error(`Action target did not resolve to an id: ${JSON.stringify(activeTarget)}`)
    }

    const setExecutionResponse = await postJson(`${authBaseUrl}/v2/actions/executions`, {
      body: {
        condition: {
          function: {
            name: 'preaccesstoken',
          },
        },
        targets: [activeTarget.id],
      },
      headers: authHeaders,
      method: 'PUT',
    })

    if (!setExecutionResponse.ok) {
      throw new Error(`Failed to set preaccesstoken execution: ${setExecutionResponse.status} ${JSON.stringify(setExecutionResponse.body)}`)
    }

    const executionsAfterResponse = await postJson(`${authBaseUrl}/v2/actions/executions/search`, {
      body: {},
      headers: authHeaders,
    })

    if (!executionsAfterResponse.ok) {
      throw new Error(`Failed to list executions after repair: ${executionsAfterResponse.status} ${JSON.stringify(executionsAfterResponse.body)}`)
    }

    const executionsAfter = normalizeArray(executionsAfterResponse.body)
    const preAccessTokenExecution = executionsAfter.find((execution) => {
      const condition = execution?.condition
      return condition?.function?.name === 'preaccesstoken'
    })

    if (!preAccessTokenExecution) {
      throw new Error(`Execution verification failed. No preaccesstoken execution found in ${JSON.stringify(executionsAfterResponse.body)}.`)
    }

    const { value: ownerFixture, fixturePath } = await readOwnerFixture()
    const loginResponse = await postJson(`${apiBaseUrl}/v1/auth/login`, {
      body: {
        email: ownerFixture.email,
        password: ownerFixture.password,
      },
    })

    if (!loginResponse.ok) {
      throw new Error(`Owner login failed: ${loginResponse.status} ${JSON.stringify(loginResponse.body)}`)
    }

    if (!loginResponse.body?.tempToken) {
      throw new Error(`Expected login to require role selection, received ${JSON.stringify(loginResponse.body)}.`)
    }

    const ownerRole = loginResponse.body.roles?.find((role) => role.roleId === ownerFixture.ownerRoleId)

    if (!ownerRole) {
      throw new Error(`Owner login did not return the recorded owner role ${ownerFixture.ownerRoleId}.`)
    }

    const selectRoleResponse = await postJson(`${apiBaseUrl}/v1/auth/select-role`, {
      body: {
        roleId: ownerFixture.ownerRoleId,
      },
      headers: {
        authorization: `Bearer ${loginResponse.body.tempToken}`,
      },
    })

    if (!selectRoleResponse.ok) {
      throw new Error(`Select-role failed: ${selectRoleResponse.status} ${JSON.stringify(selectRoleResponse.body)}`)
    }

    const selectedTokenClaims = decodeJwtPayload(selectRoleResponse.body.accessToken)
    assertRequiredClaims(selectedTokenClaims, ownerFixture)

    const routeContext = await browser.newContext()
    const routePage = await routeContext.newPage()
    const storedSession = buildStoredSession(loginResponse.body, selectRoleResponse.body)

    await routePage.goto(`${appBaseUrl}/login`, {
      timeout: 60_000,
      waitUntil: 'domcontentloaded',
    })
    await routePage.evaluate(
      ({ authStorageKey, storedSession }) => {
        window.localStorage.setItem(authStorageKey, JSON.stringify(storedSession))
      },
      { authStorageKey, storedSession },
    )

    const ownerOrganizationResponsePromise = routePage.waitForResponse(
      (response) => {
        try {
          const url = new URL(response.url())
          return url.pathname.endsWith('/v1/owner/organization')
        } catch {
          return false
        }
      },
      { timeout: 60_000 },
    )

    await routePage.goto(`${appBaseUrl}/owner/profile`, {
      timeout: 60_000,
      waitUntil: 'domcontentloaded',
    })

    const ownerOrganizationResponse = await ownerOrganizationResponsePromise
    await routePage.getByRole('heading', { name: 'Organization Profile', exact: true }).waitFor({
      state: 'visible',
      timeout: 60_000,
    })

    const result = {
      console: {
        accessTokenPreview: consoleAccessToken
          ? `${consoleAccessToken.slice(0, 24)}...(${consoleAccessToken.length})`
          : null,
        currentUrl: consolePage.url(),
        login: loginResult,
      },
      ownerAuth: {
        fixturePath,
        loginStatus: loginResponse.status,
        requiresRoleSelection: loginResponse.body.requiresRoleSelection ?? null,
        returnedOwnerRole: ownerRole,
        selectRoleStatus: selectRoleResponse.status,
        selectedRole: selectRoleResponse.body.selectedRole,
        selectedTokenClaims: Object.fromEntries(
          requiredClaimKeys.map((key) => [key, selectedTokenClaims[key]]),
        ),
      },
      route: {
        heading: 'Organization Profile',
        ownerOrganizationStatus: ownerOrganizationResponse.status(),
        url: routePage.url(),
      },
      zitadelRepair: {
        createdTarget,
        executionSetResponse: setExecutionResponse.body,
        functionNames,
        preaccesstokenExecution: preAccessTokenExecution,
        target: activeTarget,
        targetsBeforeCount: targetsBefore.length,
      },
    }

    console.log(JSON.stringify(result, null, 2))
  } finally {
    await browser.close()
  }
}

await main()
