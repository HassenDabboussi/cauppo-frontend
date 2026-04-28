import { Buffer } from 'node:buffer'

import { type Locator, type Page, type Request, type Response, expect } from '@playwright/test'

import { ownerSuiteIdentity } from './test-env.js'

const AUTH_STORAGE_KEY = 'cauppo_auth_v1'
const API_WAIT_TIMEOUT_MS = 60_000
const OIDC_WAIT_TIMEOUT_MS = 120_000
const SHORT_WAIT_TIMEOUT_MS = 10_000
const ACTIONABLE_WAIT_TIMEOUT_MS = 2_000
const AUTH_STORAGE_VERSION = 3

type StoredAuthSession = {
  version: typeof AUTH_STORAGE_VERSION
  tokenSet: {
    accessToken: string
    refreshToken: string
    idToken: string
    tokenType: string
    scope: string
    accessTokenExpiresAt: string
  }
  binding: {
    issuer: string
    subject: string
    sid: string
    clientId: string
    authTime: string
    sessionExpiresAt: string
    refreshExpiresAt: string
  }
  roles: Array<{
    roleId: string
    role: string
    contextId: string | null
    contextType: string | null
    contextName: string | null
  }>
  activeRole: {
    activeRoleSessionRef: string
    sessionVersion: number
    selectedRole: {
      roleId: string
      role: string
      contextId: string | null
      contextType: string | null
      contextName: string | null
    }
    createdAt: string
    idleExpiresAt: string
    absoluteExpiresAt: string
  } | null
  user: {
    id: string
    name: string
    email: string
    username: string
  } | null
}

type SettledOwnerBootstrapOutcome =
  | {
      kind: 'owner'
      session: StoredAuthSession
    }
  | {
      kind: 'role-picker'
      session: StoredAuthSession
    }

const normalizeApiPathname = (url: string) => new URL(url).pathname.replace(/^\/api(?=\/v1\/)/, '')

const matchesApiPathname = (url: string, pathPattern: RegExp) =>
  pathPattern.test(normalizeApiPathname(url))

const maybeVisible = async (locator: Locator, timeout = SHORT_WAIT_TIMEOUT_MS) => {
  try {
    await expect(locator).toBeVisible({ timeout })
    return true
  } catch {
    return false
  }
}

export const waitForApiRequest = (page: Page, method: string, pathPattern: RegExp) =>
  page.waitForRequest(
    (request) => request.method() === method && matchesApiPathname(request.url(), pathPattern),
    { timeout: API_WAIT_TIMEOUT_MS },
  )

export const waitForApiResponse = (page: Page, method: string, pathPattern: RegExp) =>
  page.waitForResponse(
    (response) =>
      response.request().method() === method && matchesApiPathname(response.url(), pathPattern),
    { timeout: API_WAIT_TIMEOUT_MS },
  )

export const decodeJwtPayload = (token: string): Record<string, unknown> => {
  const segments = token.split('.')

  if (segments.length < 2 || segments[1].length === 0) {
    throw new Error('JWT payload is missing.')
  }

  return JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >
}

export const readStoredAuthSession = async (page: Page): Promise<StoredAuthSession> => {
  const rawValue = await page.evaluate(
    (storageKey) => window.localStorage.getItem(storageKey),
    AUTH_STORAGE_KEY,
  )

  if (!rawValue) {
    throw new Error(`Local storage is missing ${AUTH_STORAGE_KEY}.`)
  }

  return JSON.parse(rawValue) as StoredAuthSession
}

export const readStoredAuthSessionRaw = (page: Page) =>
  page.evaluate((storageKey) => window.localStorage.getItem(storageKey), AUTH_STORAGE_KEY)

const maybeReadStoredAuthSession = async (page: Page) => {
  try {
    return await readStoredAuthSession(page)
  } catch {
    return null
  }
}

const clearStoredBrowserAuthState = async (page: Page) => {
  await page.evaluate((storageKey) => {
    window.localStorage.removeItem(storageKey)
    window.sessionStorage.clear()
  }, AUTH_STORAGE_KEY)
}

export const beginAppOwnedLogin = async (
  page: Page,
  credentials: { email: string; password: string },
) => {
  await page.goto('/login')
  await clearStoredBrowserAuthState(page)
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByLabel('Email').fill(credentials.email)
  await page.locator('#login-password').fill(credentials.password)
  const loginResponsePromise = waitForApiResponse(page, 'POST', /\/v1\/auth\/login$/)
  await page.getByRole('button', { name: 'Continue to secure sign in' }).click()

  const loginResponse = await loginResponsePromise

  expect(
    loginResponse.status(),
    `Expected app-owned login to return 200 from ${loginResponse.url()}`,
  ).toBe(200)

  await expect
    .poll(async () => (await maybeReadStoredAuthSession(page))?.binding.sid ?? null, {
      timeout: OIDC_WAIT_TIMEOUT_MS,
    })
    .not.toBeNull()
}

export const selectOwnerRole = async (page: Page) => {
  const ownerRoleOption = page.getByRole('radio', { name: /OWNER/i })
  const ownerRoleCard = page.locator('label').filter({ has: ownerRoleOption }).first()
  const continueButton = page.getByRole('button', { name: /continue/i }).first()
  const activeRoleCreateResponsePromise = waitForApiResponse(
    page,
    'POST',
    /\/v1\/auth\/active-role$/,
  )

  await expect(ownerRoleCard).toBeVisible({ timeout: OIDC_WAIT_TIMEOUT_MS })
  await ownerRoleCard.click()
  await expect(ownerRoleOption).toHaveAttribute('aria-checked', 'true')
  await expect(continueButton).toBeVisible({ timeout: SHORT_WAIT_TIMEOUT_MS })
  await continueButton.click()

  const activeRoleCreateResponse = await activeRoleCreateResponsePromise

  expect(
    activeRoleCreateResponse.status(),
    `Expected owner role selection to create an active role via ${activeRoleCreateResponse.url()}`,
  ).toBe(200)
}

export const waitForSettledOwnerBootstrap = async (
  page: Page,
): Promise<SettledOwnerBootstrapOutcome> => {
  const rolePickerOption = page.getByRole('radio').first()
  const rolePickerContinueButton = page.getByRole('button', { name: /^continue$/i }).first()

  let settledOutcome: SettledOwnerBootstrapOutcome | null = null

  await expect(async () => {
    const pathname = new URL(page.url()).pathname
    const storedSession = await maybeReadStoredAuthSession(page)

    if (!storedSession) {
      throw new Error(`Waiting for bootstrap session storage on ${pathname}.`)
    }

    if (/\/owner(?:\/|$)/.test(pathname) && storedSession.activeRole?.activeRoleSessionRef) {
      settledOutcome = {
        kind: 'owner',
        session: storedSession,
      }
      return
    }

    if (/\/role-picker(?:\/|$)/.test(pathname) && storedSession.activeRole == null) {
      if (
        (await maybeVisible(rolePickerOption, ACTIONABLE_WAIT_TIMEOUT_MS)) &&
        (await maybeVisible(rolePickerContinueButton, ACTIONABLE_WAIT_TIMEOUT_MS))
      ) {
        settledOutcome = {
          kind: 'role-picker',
          session: storedSession,
        }
        return
      }
    }

    throw new Error(
      `Waiting for a settled owner bootstrap outcome, received ${pathname} with activeRole ${storedSession.activeRole ? 'present' : 'absent'}.`,
    )
  }).toPass({ timeout: OIDC_WAIT_TIMEOUT_MS })

  if (!settledOutcome) {
    throw new Error('A settled owner bootstrap outcome was expected but was not captured.')
  }

  return settledOutcome
}

export const openActiveRoleSummaryMenu = async (page: Page) => {
  const trigger = page
    .getByRole('button')
    .filter({ hasText: ownerSuiteIdentity.organizationName })
    .first()

  await expect(trigger).toBeVisible({ timeout: SHORT_WAIT_TIMEOUT_MS })
  await trigger.click()
  await expect(page.getByRole('menuitem', { name: 'Sign Out' })).toBeVisible()
}

export const overwriteStoredActiveRoleSessionRef = async (
  page: Page,
  activeRoleSessionRef: string,
) => {
  await page.evaluate(
    ({ activeRoleSessionRef: nextActiveRoleSessionRef, storageKey }) => {
      const rawValue = window.localStorage.getItem(storageKey)

      if (!rawValue) {
        throw new Error(`Local storage is missing ${storageKey}.`)
      }

      const parsedValue = JSON.parse(rawValue) as StoredAuthSession

      if (!parsedValue.activeRole) {
        throw new Error('The stored auth session does not currently contain an active role.')
      }

      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          ...parsedValue,
          activeRole: {
            ...parsedValue.activeRole,
            activeRoleSessionRef: nextActiveRoleSessionRef,
          },
        }),
      )
    },
    {
      activeRoleSessionRef,
      storageKey: AUTH_STORAGE_KEY,
    },
  )
}

export const collectMainFramePathnames = (page: Page) => {
  const pathnames = new Set<string>()

  page.on('framenavigated', (frame) => {
    if (frame !== page.mainFrame()) {
      return
    }

    try {
      pathnames.add(new URL(frame.url()).pathname)
    } catch {
      // Ignore non-URL frames such as about:blank during browser startup.
    }
  })

  return pathnames
}
