import { type Page, expect, test } from '@playwright/test'

import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  consumeExpectedActiveRoleRefreshSessionNotFoundConsoleError,
} from './owner-auth'
import {
  beginAppOwnedLogin,
  openActiveRoleSummaryMenu,
  overwriteStoredActiveRoleSessionRef,
  readStoredAuthSession,
  readStoredAuthSessionRaw,
  selectOwnerRole,
  waitForApiRequest,
  waitForApiResponse,
  waitForSettledOwnerBootstrap,
} from './phase-3-auth-proof'
import { ownerSuiteIdentity } from './test-env.js'

const restoreShellTextSeenStorageKey = 'cauppo.e2e.restoreShellTextSeen'

async function recordVisibleRestoreShellTextDuringNextNavigation(page: Page) {
  await page.addInitScript((storageKey) => {
    window.sessionStorage.removeItem(storageKey)

    const markIfRestoreShellTextIsVisible = () => {
      if (document.body?.innerText.includes('Checking your access')) {
        window.sessionStorage.setItem(storageKey, 'true')
      }
    }

    new MutationObserver(markIfRestoreShellTextIsVisible).observe(document, {
      characterData: true,
      childList: true,
      subtree: true,
    })
    markIfRestoreShellTextIsVisible()
  }, restoreShellTextSeenStorageKey)
}

async function didVisibleRestoreShellTextAppear(page: Page) {
  return page.evaluate(
    (storageKey) => window.sessionStorage.getItem(storageKey) === 'true',
    restoreShellTextSeenStorageKey,
  )
}

async function authenticateOwnerIntoProtectedRoute(page: Page) {
  await beginAppOwnedLogin(page, {
    email: ownerSuiteIdentity.email,
    password: ownerSuiteIdentity.password,
  })

  const settledBootstrap = await waitForSettledOwnerBootstrap(page)

  if (settledBootstrap.kind === 'role-picker') {
    await selectOwnerRole(page)
  }

  await expect(page).toHaveURL(/\/owner(?:\/|$)/, { timeout: 120_000 })
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toBeVisible()
}

test('Phase 3 fail-closed proof: a protected-route reload rotates the active-role reference before the owner shell resumes', async ({
  page,
}) => {
  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })

  await authenticateOwnerIntoProtectedRoute(page)

  const initialSession = await readStoredAuthSession(page)

  if (!initialSession.activeRole) {
    throw new Error('The protected owner session is missing its active role before refresh proof.')
  }

  const refreshRequestPromise = waitForApiRequest(page, 'POST', /\/v1\/auth\/active-role\/refresh$/)
  const refreshResponsePromise = waitForApiResponse(
    page,
    'POST',
    /\/v1\/auth\/active-role\/refresh$/,
  )

  await recordVisibleRestoreShellTextDuringNextNavigation(page)
  await page.reload()

  const refreshRequest = await refreshRequestPromise
  const refreshHeaders = await refreshRequest.allHeaders()
  const refreshBody = refreshRequest.postDataJSON() as {
    sid: string
    clientId: string
    authTime: string
  }

  expect(refreshHeaders['x-cauppo-active-role']).toBe(
    initialSession.activeRole.activeRoleSessionRef,
  )
  expect(refreshHeaders['x-cauppo-zitadel-sid']).toBeUndefined()
  expect(refreshHeaders['x-cauppo-client-id']).toBeUndefined()
  expect(refreshBody.sid).toBe(initialSession.binding.sid)
  expect(refreshBody.clientId).toBe(initialSession.binding.clientId)
  expect(refreshBody.authTime).toBe(initialSession.binding.authTime)

  const refreshResponse = await refreshResponsePromise
  const refreshedActiveRoleSessionRef = refreshResponse.headers()['x-cauppo-active-role']

  expect(refreshResponse.status()).toBe(200)
  expect(refreshedActiveRoleSessionRef).toMatch(/^ars_/)
  expect(refreshedActiveRoleSessionRef).not.toBe(
    initialSession.activeRole.activeRoleSessionRef,
  )

  await expect(page).toHaveURL(/\/owner(?:\/|$)/, { timeout: 120_000 })
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toBeVisible({
    timeout: 120_000,
  })
  expect(await didVisibleRestoreShellTextAppear(page)).toBe(false)

  const refreshedSession = await readStoredAuthSession(page)

  expect(refreshedSession.activeRole?.activeRoleSessionRef).toBe(
    refreshedActiveRoleSessionRef,
  )
  expect(refreshedSession.activeRole?.activeRoleSessionRef).not.toBe(
    initialSession.activeRole.activeRoleSessionRef,
  )

  const ownerOverviewVerificationResponse = await page.request.get(
    new URL('/api/v1/owner/analytics/overview', page.url()).toString(),
    {
      headers: {
        authorization: `Bearer ${refreshedSession.tokenSet.accessToken}`,
        'x-cauppo-active-role': refreshedActiveRoleSessionRef,
      },
      timeout: 60_000,
    },
  )

  expect(ownerOverviewVerificationResponse.status()).toBe(200)

  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})

test('Phase 3 fail-closed proof: explicit sign-out revokes the active-role session and clears protected browser state', async ({
  page,
}) => {
  const collectors = attachOwnerRuntimeCollectors(page)

  await authenticateOwnerIntoProtectedRoute(page)
  await openActiveRoleSummaryMenu(page)

  const revokeResponsePromise = waitForApiResponse(page, 'DELETE', /\/v1\/auth\/active-role$/)

  await page.getByRole('menuitem', { name: 'Sign Out' }).click()

  const revokeResponse = await revokeResponsePromise

  expect(revokeResponse.status()).toBe(200)

  await expect(page).toHaveURL(/\/login(?:\/|$|\?)/, { timeout: 120_000 })
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  expect(await readStoredAuthSessionRaw(page)).toBeNull()
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toHaveCount(0)

  assertNoOwnerRuntimeFailures(collectors)
})

test('Phase 3 fail-closed proof: a tampered active-role reference is rejected and the browser is forced back to sign-in', async ({
  page,
}) => {
  const collectors = attachOwnerRuntimeCollectors(page)

  await authenticateOwnerIntoProtectedRoute(page)

  const initialSession = await readStoredAuthSession(page)

  if (!initialSession.activeRole) {
    throw new Error(
      'The protected owner session is missing its active role before invalid-session proof.',
    )
  }

  await overwriteStoredActiveRoleSessionRef(
    page,
    `${initialSession.activeRole.activeRoleSessionRef}-tampered`,
  )

  const refreshResponsePromise = waitForApiResponse(
    page,
    'POST',
    /\/v1\/auth\/active-role\/refresh$/,
  )

  await page.reload()

  const refreshResponse = await refreshResponsePromise
  const refreshError = (await refreshResponse.json()) as {
    error: {
      code: string
      message: string
    }
  }

  expect(refreshResponse.status()).toBe(404)
  expect(refreshError.error.code).toBe('SESSION_NOT_FOUND')
  consumeExpectedActiveRoleRefreshSessionNotFoundConsoleError(
    collectors,
    refreshResponse,
    refreshError.error.code,
  )

  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByText('Session Expired', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toHaveCount(0)
  await expect(page).not.toHaveURL(/\/owner(?:\/|$)/)

  const degradedSession = await readStoredAuthSession(page)

  expect(degradedSession.activeRole).toBeNull()

  await page.getByRole('button', { name: 'Sign In Again' }).click()
  await expect(page).toHaveURL(/\/login(?:\/|$|\?)/, { timeout: 120_000 })
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  expect(await readStoredAuthSessionRaw(page)).toBeNull()

  assertNoOwnerRuntimeFailures(collectors)
})
