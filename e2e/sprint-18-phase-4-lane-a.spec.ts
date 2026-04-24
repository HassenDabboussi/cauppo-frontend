import { expect, test } from '@playwright/test'

import { assertNoOwnerRuntimeFailures, attachOwnerRuntimeCollectors } from './owner-auth'
import { readStoredAuthSession, waitForApiRequest, waitForApiResponse } from './phase-3-auth-proof'
import {
  authenticateOwnerIntoProtectedRoute,
  expectActiveRoleRestCarrier,
  readSprint18ComposeProofPolicy,
} from './sprint-18-phase-4-proof'

test('Sprint 18 Phase 4 lane A TS proof: protected-route reload keeps the frontend bearer plus active-role carrier explicit while proof remains legacy-only', async ({
  page,
}) => {
  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const proofPolicy = readSprint18ComposeProofPolicy()

  expect(process.env.CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_PROOF).toBe('true')
  expect(process.env.CAUPPO_PLAYWRIGHT_LIVE_RUNTIME).toBe('legacy-only')
  expect(proofPolicy.liveRuntime).toBe('legacy-only')
  expect(proofPolicy.lanes.map((lane) => lane.id)).toEqual(
    expect.arrayContaining(['lane-a', 'lane-b']),
  )

  await authenticateOwnerIntoProtectedRoute(page)

  const protectedSession = await readStoredAuthSession(page)

  if (!protectedSession.activeRole) {
    throw new Error('Expected the protected owner session to include an active role.')
  }

  const overviewRequestPromise = waitForApiRequest(page, 'GET', /\/v1\/owner\/analytics\/overview$/)
  const overviewResponsePromise = waitForApiResponse(
    page,
    'GET',
    /\/v1\/owner\/analytics\/overview$/,
  )

  await page.reload()

  const overviewRequest = await overviewRequestPromise
  const overviewResponse = await overviewResponsePromise
  const refreshedSession = await readStoredAuthSession(page)

  if (!refreshedSession.activeRole) {
    throw new Error('Expected the reloaded owner session to retain an active role.')
  }

  await expectActiveRoleRestCarrier(
    overviewRequest,
    refreshedSession.activeRole.activeRoleSessionRef,
  )
  expect(overviewResponse.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toBeVisible({
    timeout: 120_000,
  })

  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})
