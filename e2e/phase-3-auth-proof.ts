import { Buffer } from 'node:buffer'

import { type Locator, type Page, type Request, type Response, expect } from '@playwright/test'

import { ownerSuiteIdentity } from './test-env.js'

const AUTH_STORAGE_KEY = 'cauppo_auth_v1'
const AUTH_HOSTNAME = 'auth.cauppo.localhost'
const AUTH_LOGIN_PATH_PREFIX = '/ui/v2/login/'
const API_WAIT_TIMEOUT_MS = 60_000
const OIDC_WAIT_TIMEOUT_MS = 120_000
const SHORT_WAIT_TIMEOUT_MS = 10_000
const ACTIONABLE_WAIT_TIMEOUT_MS = 2_000
const AUTH_CONSENT_ACTION_LABELS = [/allow/i, /authorize/i, /accept/i, /grant access/i] as const
const AUTH_CONSENT_OR_CONTINUE_ACTION_LABELS = [...AUTH_CONSENT_ACTION_LABELS, /continue/i] as const

type StoredAuthSession = {
  version: number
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

const resolveVisibleLocator = async (
  candidates: Locator[],
  timeout = OIDC_WAIT_TIMEOUT_MS,
): Promise<Locator> => {
  let resolvedLocator: Locator | null = null

  await expect(async () => {
    for (const candidate of candidates) {
      if (await candidate.count()) {
        const locator = candidate.first()

        if (await locator.isVisible().catch(() => false)) {
          resolvedLocator = locator
          return
        }
      }
    }

    throw new Error('Waiting for a visible OIDC form control.')
  }).toPass({ timeout })

  if (resolvedLocator) {
    return resolvedLocator
  }

  throw new Error('A visible OIDC form control was expected but none was found.')
}

const maybeResolveVisibleLocator = async (
  candidates: Locator[],
  timeout = SHORT_WAIT_TIMEOUT_MS,
) => {
  try {
    return await resolveVisibleLocator(candidates, timeout)
  } catch {
    return null
  }
}

const resolveEditableLocator = async (
  candidates: Locator[],
  timeout = OIDC_WAIT_TIMEOUT_MS,
): Promise<Locator> => {
  let resolvedLocator: Locator | null = null

  await expect(async () => {
    for (const candidate of candidates) {
      if (!(await candidate.count())) {
        continue
      }

      const locator = candidate.first()

      if (
        (await locator.isVisible().catch(() => false)) &&
        (await locator.isEditable().catch(() => false))
      ) {
        resolvedLocator = locator
        return
      }
    }

    throw new Error('Waiting for an editable OIDC form control.')
  }).toPass({ timeout })

  if (resolvedLocator) {
    return resolvedLocator
  }

  throw new Error('An editable OIDC form control was expected but none was found.')
}

const resolveEnabledLocator = async (
  candidates: Locator[],
  timeout = OIDC_WAIT_TIMEOUT_MS,
): Promise<Locator> => {
  let resolvedLocator: Locator | null = null

  await expect(async () => {
    for (const candidate of candidates) {
      if (!(await candidate.count())) {
        continue
      }

      const locator = candidate.first()

      if (
        (await locator.isVisible().catch(() => false)) &&
        (await locator.isEnabled().catch(() => false))
      ) {
        resolvedLocator = locator
        return
      }
    }

    throw new Error('Waiting for an enabled OIDC form control.')
  }).toPass({ timeout })

  if (resolvedLocator) {
    return resolvedLocator
  }

  throw new Error('An enabled OIDC form control was expected but none was found.')
}

const maybeResolveEnabledLocator = async (
  candidates: Locator[],
  timeout = SHORT_WAIT_TIMEOUT_MS,
) => {
  try {
    return await resolveEnabledLocator(candidates, timeout)
  } catch {
    return null
  }
}

const uniqueNonEmptyValues = (values: Array<string | null | undefined>) => [
  ...new Set(
    values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)),
  ),
]

const maybeReadPageUrl = (page: Page) => {
  try {
    return new URL(page.url())
  } catch {
    return null
  }
}

const resolveOwnerLoginNameCandidates = async (_locator: Locator) =>
  uniqueNonEmptyValues([ownerSuiteIdentity.email, ownerSuiteIdentity.username])

const submitFirstEnabledAction = async (
  page: Page,
  labels: readonly RegExp[],
  fallbackLocator?: Locator,
  timeout = SHORT_WAIT_TIMEOUT_MS,
) => {
  const buttons = labels.map((label) => page.getByRole('button', { name: label }).first())
  const button = await maybeResolveEnabledLocator(buttons, timeout)

  if (button) {
    await button.click()
    return
  }

  if (fallbackLocator) {
    await fallbackLocator.press('Enter')
    return
  }

  const visibleButton = await resolveVisibleLocator(buttons, timeout)
  await expect(visibleButton).toBeEnabled({ timeout })
  await visibleButton.click()
}

const enterOidcFieldValue = async (locator: Locator, value: string) => {
  await expect(async () => {
    await expect(locator).toBeEditable({ timeout: ACTIONABLE_WAIT_TIMEOUT_MS })
    await locator.click()
    await expect(locator).toBeFocused({ timeout: ACTIONABLE_WAIT_TIMEOUT_MS })
    await locator.fill('')
    await expect(locator).toHaveValue('', { timeout: ACTIONABLE_WAIT_TIMEOUT_MS })
    await locator.pressSequentially(value, { delay: 50 })
    await expect(locator).toHaveValue(value, { timeout: ACTIONABLE_WAIT_TIMEOUT_MS })
    await locator.press('Tab')
    await expect(locator).toHaveValue(value, { timeout: ACTIONABLE_WAIT_TIMEOUT_MS })
  }).toPass({ timeout: SHORT_WAIT_TIMEOUT_MS })
}

const clickFirstVisibleAction = async (
  page: Page,
  labels: readonly RegExp[],
  timeout = SHORT_WAIT_TIMEOUT_MS,
) => {
  const buttons = labels.map((label) => page.getByRole('button', { name: label }).first())
  const button = await resolveVisibleLocator(buttons, timeout)

  await button.click()
}

const maybeClickFirstVisibleAction = async (
  page: Page,
  labels: readonly RegExp[],
  timeout = SHORT_WAIT_TIMEOUT_MS,
) => {
  const buttons = labels.map((label) => page.getByRole('button', { name: label }).first())
  const button = await maybeResolveVisibleLocator(buttons, timeout)

  if (!button) {
    return false
  }

  await button.click()
  return true
}

const maybeCompleteAuthConsent = async (page: Page, timeout = SHORT_WAIT_TIMEOUT_MS) => {
  let shouldClickConsent = false
  let consentLabels: readonly RegExp[] = AUTH_CONSENT_ACTION_LABELS

  await expect(async () => {
    const currentUrl = maybeReadPageUrl(page)

    if (!currentUrl) {
      throw new Error('Waiting for an auth handoff URL.')
    }

    if (currentUrl.hostname !== AUTH_HOSTNAME) {
      shouldClickConsent = false
      return
    }

    consentLabels = currentUrl.pathname.startsWith(AUTH_LOGIN_PATH_PREFIX)
      ? AUTH_CONSENT_ACTION_LABELS
      : AUTH_CONSENT_OR_CONTINUE_ACTION_LABELS

    const enabledConsentButton = await maybeResolveEnabledLocator(
      consentLabels.map((label) => page.getByRole('button', { name: label }).first()),
      ACTIONABLE_WAIT_TIMEOUT_MS,
    )

    if (enabledConsentButton) {
      shouldClickConsent = true
      return
    }

    throw new Error(`Waiting for auth-host consent or app handoff from ${currentUrl.pathname}.`)
  }).toPass({ timeout })

  const currentUrl = maybeReadPageUrl(page)

  if (!shouldClickConsent || currentUrl?.hostname !== AUTH_HOSTNAME) {
    return false
  }

  return await maybeClickFirstVisibleAction(page, consentLabels, timeout)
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

export const beginPkceLogin = async (page: Page) => {
  await page.goto('/login')
  await clearStoredBrowserAuthState(page)
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Welcome to Cauppo' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue to secure sign in' }).click()
}

export const completeZitadelOwnerLogin = async (page: Page) => {
  await expect
    .poll(() => new URL(page.url()).hostname, { timeout: OIDC_WAIT_TIMEOUT_MS })
    .toBe(AUTH_HOSTNAME)

  const passwordInputCandidates = [
    page.locator('input[type="password"]'),
    page.getByLabel(/password/i),
  ]

  let passwordInput = await maybeResolveVisibleLocator(
    passwordInputCandidates,
    ACTIONABLE_WAIT_TIMEOUT_MS,
  )

  if (!passwordInput) {
    const loginNameInputCandidates = [
      page.locator('input[type="email"]'),
      page.locator('input[name="loginName"]:not([type="hidden"])'),
      page.locator('input[name="username"]:not([type="hidden"])'),
      page.locator('input[id="loginName"]:not([type="hidden"])'),
      page.locator('input[id="username"]:not([type="hidden"])'),
      page.getByLabel(/email|e-mail|login name|username/i),
    ]

    const loginNameInput = await resolveEditableLocator(loginNameInputCandidates)
    const loginNameCandidates = await resolveOwnerLoginNameCandidates(loginNameInput)
    const loginStepButtons = [/next/i, /continue/i, /sign in/i, /log in/i]

    for (const loginNameCandidate of loginNameCandidates) {
      const activeLoginNameInput = await resolveEditableLocator(
        loginNameInputCandidates,
        SHORT_WAIT_TIMEOUT_MS,
      )

      await enterOidcFieldValue(activeLoginNameInput, loginNameCandidate)

      passwordInput = await maybeResolveVisibleLocator(
        passwordInputCandidates,
        ACTIONABLE_WAIT_TIMEOUT_MS,
      )

      if (passwordInput) {
        break
      }

      const enabledLoginStepButton = await maybeResolveEnabledLocator(
        loginStepButtons.map((label) => page.getByRole('button', { name: label }).first()),
        ACTIONABLE_WAIT_TIMEOUT_MS,
      )

      if (enabledLoginStepButton) {
        await enabledLoginStepButton.click()
        passwordInput = await maybeResolveVisibleLocator(
          passwordInputCandidates,
          SHORT_WAIT_TIMEOUT_MS,
        )

        if (passwordInput) {
          break
        }
      }
    }

    if (!passwordInput) {
      const fallbackLoginNameInput = await resolveEditableLocator(
        loginNameInputCandidates,
        SHORT_WAIT_TIMEOUT_MS,
      )

      await submitFirstEnabledAction(
        page,
        loginStepButtons,
        fallbackLoginNameInput,
        SHORT_WAIT_TIMEOUT_MS,
      )

      passwordInput = await resolveVisibleLocator(passwordInputCandidates)
    }
  }

  if (passwordInput) {
    await enterOidcFieldValue(passwordInput, ownerSuiteIdentity.password)
    await submitFirstEnabledAction(
      page,
      [/sign in/i, /log in/i, /continue/i, /next/i, /submit/i],
      passwordInput,
    )
  } else {
    const delayedPasswordInput = await resolveVisibleLocator(passwordInputCandidates)

    await enterOidcFieldValue(delayedPasswordInput, ownerSuiteIdentity.password)
    await submitFirstEnabledAction(
      page,
      [/sign in/i, /log in/i, /continue/i, /next/i, /submit/i],
      delayedPasswordInput,
    )
  }

  await maybeCompleteAuthConsent(page)
}

export const selectOwnerRole = async (page: Page) => {
  const ownerRoleOption = page.getByRole('radio', { name: /OWNER/i })
  const ownerRoleCard = page.locator('label').filter({ has: ownerRoleOption }).first()
  const continueButton = page.getByRole('button', { name: 'Continue to Dashboard', exact: true })

  await expect(ownerRoleCard).toBeVisible({ timeout: OIDC_WAIT_TIMEOUT_MS })
  await ownerRoleCard.click()
  await expect(ownerRoleOption).toHaveAttribute('aria-checked', 'true')
  await expect(continueButton).toBeVisible({ timeout: SHORT_WAIT_TIMEOUT_MS })
  await continueButton.click()
}

export const waitForSettledOwnerBootstrap = async (
  page: Page,
): Promise<SettledOwnerBootstrapOutcome> => {
  const rolePickerHeading = page.getByRole('heading', { level: 1, name: 'Select Your Role' })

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

    if (/\/role-picker(?:\/|$)/.test(pathname) && storedSession.activeRole === null) {
      if (await maybeVisible(rolePickerHeading, ACTIONABLE_WAIT_TIMEOUT_MS)) {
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
