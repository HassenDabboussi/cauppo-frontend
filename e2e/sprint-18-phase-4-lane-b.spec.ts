import { expect, test } from '@playwright/test'

import { assertNoOwnerRuntimeFailures, attachOwnerRuntimeCollectors } from './owner-auth'
import { readStoredAuthSession, waitForApiRequest, waitForApiResponse } from './phase-3-auth-proof'
import {
  authenticateOwnerIntoProtectedRoute,
  expectActiveRoleRestCarrier,
  readSprint18ComposeProofPolicy,
} from './sprint-18-phase-4-proof'

test('Sprint 18 Phase 4 lane B TS proof: owner feedback reads carry the frontend bearer plus active-role session across analytics and feedback REST', async ({
  page,
}) => {
  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })

  await authenticateOwnerIntoProtectedRoute(page)

  const protectedSession = await readStoredAuthSession(page)

  if (!protectedSession.activeRole) {
    throw new Error('Expected the protected owner session to include an active role.')
  }

  const ownerFeedbackRequestPromise = waitForApiRequest(page, 'GET', /\/v1\/owner\/feedback$/)
  const ownerFeedbackResponsePromise = waitForApiResponse(page, 'GET', /\/v1\/owner\/feedback$/)
  const ownerFeedbackGlobalRequestPromise = waitForApiRequest(
    page,
    'GET',
    /\/v1\/owner\/analytics\/feedback\/global$/,
  )
  const ownerFeedbackGlobalResponsePromise = waitForApiResponse(
    page,
    'GET',
    /\/v1\/owner\/analytics\/feedback\/global$/,
  )

  await page.goto('/owner/feedback')

  const ownerFeedbackRequest = await ownerFeedbackRequestPromise
  const ownerFeedbackResponse = await ownerFeedbackResponsePromise
  const ownerFeedbackGlobalRequest = await ownerFeedbackGlobalRequestPromise
  const ownerFeedbackGlobalResponse = await ownerFeedbackGlobalResponsePromise
  const refreshedSession = await readStoredAuthSession(page)

  if (!refreshedSession.activeRole) {
    throw new Error('Expected the owner feedback session to retain an active role.')
  }

  await expectActiveRoleRestCarrier(
    ownerFeedbackRequest,
    refreshedSession.activeRole.activeRoleSessionRef,
  )
  await expectActiveRoleRestCarrier(
    ownerFeedbackGlobalRequest,
    refreshedSession.activeRole.activeRoleSessionRef,
  )
  expect(ownerFeedbackResponse.status()).toBe(200)
  expect(ownerFeedbackGlobalResponse.status()).toBe(200)

  await expect(page).toHaveURL(/\/owner\/feedback(?:\/|$)/, { timeout: 120_000 })
  await expect(page.getByRole('heading', { name: 'Organization Feedback' })).toBeVisible({
    timeout: 120_000,
  })

  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})

test('Sprint 18 Phase 4 lane B TS proof: compose-backed proof results keep the legacy-only coexistence boundary and non-authorizing policy explicit', async () => {
  const proofPolicy = readSprint18ComposeProofPolicy()

  expect(process.env.CAUPPO_PLAYWRIGHT_LIVE_RUNTIME).toBe('legacy-only')
  expect(proofPolicy).toMatchObject({
    liveRuntime: 'legacy-only',
    rolloutActivation: 'deferred',
    legacyRetirement: 'deferred',
  })
  expect(proofPolicy.assertions).toEqual(
    expect.arrayContaining([
      'The live runtime remains legacy-only after Sprint 18 compose-backed proof closes.',
      'Proof success is implementation evidence only and does not authorize Phase 5 rollout activation.',
      'Phase 6 legacy-auth retirement remains deferred even when lane evidence passes.',
    ]),
  )
})
