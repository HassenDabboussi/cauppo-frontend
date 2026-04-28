import { expect, test } from '@playwright/test'

import { assertNoOwnerRuntimeFailures, attachOwnerRuntimeCollectors } from './owner-auth'
import {
  collectMainFramePathnames,
  beginAppOwnedLogin,
  decodeJwtPayload,
  readStoredAuthSession,
  selectOwnerRole,
  waitForApiRequest,
  waitForApiResponse,
  waitForSettledOwnerBootstrap,
} from './phase-3-auth-proof'
import { ownerSuiteIdentity } from './test-env.js'

test('Phase 3 real-stack proof: app-owned login, id_token-only sid capture, active-role bootstrap, and protected-route entry succeed through Traefik', async ({
  page,
}) => {
  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const visitedPathnames = collectMainFramePathnames(page)
  const loginRequestPromise = waitForApiRequest(page, 'POST', /\/v1\/auth\/login$/)

  await beginAppOwnedLogin(page, {
    email: ownerSuiteIdentity.email,
    password: ownerSuiteIdentity.password,
  })

  const loginRequest = await loginRequestPromise
  const loginRequestBody = loginRequest.postDataJSON() as { email: string; password: string }

  expect(loginRequestBody.email).toBe(ownerSuiteIdentity.email)

  const settledBootstrap = await waitForSettledOwnerBootstrap(page)
  const preSelectionSession = settledBootstrap.session
  const idTokenClaims = decodeJwtPayload(preSelectionSession.tokenSet.idToken)
  const accessTokenClaims = decodeJwtPayload(preSelectionSession.tokenSet.accessToken)

  expect(preSelectionSession.binding.sid).toBeTruthy()
  expect(idTokenClaims.sid).toBe(preSelectionSession.binding.sid)
  expect(accessTokenClaims.sid).toBeUndefined()
  expect(visitedPathnames.has('/auth/callback')).toBe(false)

  let expectedActiveRoleSessionRef: string

  if (settledBootstrap.kind === 'owner') {
    const activeRole = preSelectionSession.activeRole

    expect(activeRole?.activeRoleSessionRef).toBeTruthy()
    expect(activeRole?.selectedRole.role).toBe('OWNER')
    expect(activeRole?.selectedRole.roleId).toBe(ownerSuiteIdentity.ownerRoleId)
    expect(activeRole?.selectedRole.contextId).toBe(ownerSuiteIdentity.organizationId)

    if (!activeRole) {
      throw new Error('Expected an active role session during direct owner bootstrap')
    }

    if (activeRole.selectedRole.contextName !== null) {
      expect(activeRole.selectedRole.contextName).toBe(ownerSuiteIdentity.organizationName)
    }

    expectedActiveRoleSessionRef = activeRole.activeRoleSessionRef
  } else {
    await expect(page.getByRole('heading', { level: 1, name: 'Select Your Role' })).toBeVisible()

    expect(preSelectionSession.activeRole).toBeNull()

    const activeRoleCreateRequestPromise = waitForApiRequest(
      page,
      'POST',
      /\/v1\/auth\/active-role$/,
    )
    const activeRoleCreateResponsePromise = waitForApiResponse(
      page,
      'POST',
      /\/v1\/auth\/active-role$/,
    )

    await selectOwnerRole(page)

    const activeRoleCreateRequest = await activeRoleCreateRequestPromise
    const activeRoleCreateHeaders = await activeRoleCreateRequest.allHeaders()
    const activeRoleCreateBody = activeRoleCreateRequest.postDataJSON() as {
      roleId: string
      sid: string
      clientId: string
    }

    expect(activeRoleCreateHeaders.authorization).toMatch(/^Bearer /)
    expect(activeRoleCreateHeaders['x-cauppo-active-role']).toBeUndefined()
    expect(activeRoleCreateBody.roleId).toBe(ownerSuiteIdentity.ownerRoleId)
    expect(activeRoleCreateBody.sid).toBe(preSelectionSession.binding.sid)
    expect(activeRoleCreateBody.clientId).toBe(preSelectionSession.binding.clientId)

    const activeRoleCreateResponse = await activeRoleCreateResponsePromise
    const createdActiveRole = (await activeRoleCreateResponse.json()) as {
      activeRoleSessionRef: string
      sessionVersion: number
      selectedRole: {
        roleId: string
        role: string
        contextId: string | null
        contextName: string | null
      }
    }

    expect(activeRoleCreateResponse.status()).toBe(200)
    expect(createdActiveRole.activeRoleSessionRef.length).toBeGreaterThan(10)
    expect(createdActiveRole.sessionVersion).toBe(1)
    expect(createdActiveRole.selectedRole.role).toBe('OWNER')
    expect(createdActiveRole.selectedRole.roleId).toBe(ownerSuiteIdentity.ownerRoleId)
    expect(createdActiveRole.selectedRole.contextId).toBe(ownerSuiteIdentity.organizationId)

    if (createdActiveRole.selectedRole.contextName !== null) {
      expect(createdActiveRole.selectedRole.contextName).toBe(ownerSuiteIdentity.organizationName)
    }

    expectedActiveRoleSessionRef = createdActiveRole.activeRoleSessionRef
  }

  await expect(page).toHaveURL(/\/owner(?:\/|$)/, { timeout: 120_000 })
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toBeVisible()

  const protectedSession = await readStoredAuthSession(page)
  const ownerOverviewVerificationResponse = await page.request.get(
    new URL('/api/v1/owner/analytics/overview', page.url()).toString(),
    {
      headers: {
        authorization: `Bearer ${protectedSession.tokenSet.accessToken}`,
        'x-cauppo-active-role': expectedActiveRoleSessionRef,
      },
      timeout: 60_000,
    },
  )

  expect(ownerOverviewVerificationResponse.status()).toBe(200)

  expect(protectedSession.activeRole?.activeRoleSessionRef).toBe(expectedActiveRoleSessionRef)
  expect(protectedSession.activeRole?.selectedRole.role).toBe('OWNER')

  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})
