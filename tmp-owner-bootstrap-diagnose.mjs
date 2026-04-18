import { chromium, request } from '@playwright/test'

import { playwrightHarnessEnv } from './e2e/test-env.js'

const authStorageKey = 'cauppo_auth_v1'
const authStorageVersion = 2
const ownerEmail = process.env.OWNER_E2E_EMAIL ?? 'test@cauppo.com'
const ownerPassword = process.env.OWNER_E2E_PASSWORD ?? 'TestPass123!'

function buildStoredAuthSession({ refreshToken, roles, user }) {
  return {
    version: authStorageVersion,
    refreshToken,
    roles,
    user,
  }
}

function prioritizeSelectedRole(selectedRole, roles) {
  return [selectedRole, ...roles.filter((role) => role.roleId !== selectedRole.roleId)]
}

const authContext = await request.newContext({
  baseURL: playwrightHarnessEnv.baseURL,
  extraHTTPHeaders: {
    Accept: 'application/json',
  },
})

const loginResponse = await authContext.post('/api/v1/auth/login', {
  data: {
    email: ownerEmail,
    password: ownerPassword,
  },
})
const loginBody = await loginResponse.json()
const ownerRole = loginBody.roles.find((role) => role.role === 'OWNER')

if (!ownerRole) {
  throw new Error('OWNER role missing from login response')
}

let storedSession

if (loginBody.requiresRoleSelection) {
  const selectRoleResponse = await authContext.post('/api/v1/auth/select-role', {
    data: {
      roleId: ownerRole.roleId,
    },
    headers: {
      Authorization: `Bearer ${loginBody.tempToken}`,
    },
  })
  const selectRoleBody = await selectRoleResponse.json()

  storedSession = buildStoredAuthSession({
    refreshToken: selectRoleBody.refreshToken,
    roles: prioritizeSelectedRole(selectRoleBody.selectedRole, loginBody.roles),
    user: loginBody.user,
  })
} else {
  storedSession = buildStoredAuthSession({
    refreshToken: loginBody.refreshToken,
    roles: prioritizeSelectedRole(loginBody.selectedRole, loginBody.roles),
    user: loginBody.user,
  })
}

const refreshResponse = await authContext.post('/api/v1/auth/refresh', {
  data: {
    refreshToken: storedSession.refreshToken,
  },
})
const refreshBody = await refreshResponse.json()
const ownerApiResponses = []

for (const path of ['/api/v1/auth/refresh', '/api/v1/owner/organization', '/api/v1/owner/restaurants']) {
  if (path === '/api/v1/auth/refresh') {
    ownerApiResponses.push({
      body: JSON.stringify(refreshBody),
      method: 'POST',
      path,
      status: refreshResponse.status(),
    })
    continue
  }

  const response = await authContext.get(path, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${refreshBody.accessToken}`,
    },
  })

  ownerApiResponses.push({
    body: await response.text(),
    method: 'GET',
    path,
    status: response.status(),
  })
}

if (process.env.OWNER_DIAGNOSE_API_ONLY === 'true') {
  console.log(JSON.stringify({ ownerApiResponses }, null, 2))
  await authContext.dispose()
  process.exit(0)
}

const browser = await chromium.launch({ headless: true })

try {
  const origin = new URL(playwrightHarnessEnv.baseURL).origin
  const context = await browser.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [
            {
              name: authStorageKey,
              value: JSON.stringify(storedSession),
            },
          ],
        },
      ],
    },
  })

  const ownerResponses = []
  const consoleErrors = []
  const page = await context.newPage()

  page.on('response', async (response) => {
    const url = new URL(response.url())

    if (!url.pathname.startsWith('/api/v1/owner') && url.pathname !== '/api/v1/auth/refresh') {
      return
    }

    let body = ''

    try {
      body = await response.text()
    } catch {
      body = '<unreadable>'
    }

    ownerResponses.push({
      method: response.request().method(),
      path: url.pathname,
      status: response.status(),
      body,
    })
  })

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text())
    }
  })

  await page.goto('/owner/restaurants')
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => undefined)

  const payload = await page.evaluate(() => {
    const headings = Array.from(document.querySelectorAll('h1, h2, h3')).map((node) =>
      node.textContent?.trim(),
    )
    const alerts = Array.from(document.querySelectorAll('[role="alert"]')).map((node) =>
      node.textContent?.replace(/\s+/g, ' ').trim(),
    )

    return {
      bodyText: document.body.innerText.replace(/\s+/g, ' ').trim(),
      headings,
      path: window.location.pathname,
      title: document.title,
      alerts,
    }
  })

  console.log(JSON.stringify({ ownerApiResponses, ownerResponses, consoleErrors, payload }, null, 2))

  await context.close()
} finally {
  await browser.close()
  await authContext.dispose()
}