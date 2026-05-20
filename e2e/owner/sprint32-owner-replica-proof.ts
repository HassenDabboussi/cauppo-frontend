import { expect } from '@playwright/test'

type Freshness = {
  asOf?: string
  source?: string
  status?: string
}

function parseFreshness(
  payload: Record<string, unknown>,
  label: string,
): Freshness {
  const freshness = payload.freshness

  expect(freshness, `${label} freshness must be present`).toBeTruthy()
  expect(typeof freshness, `${label} freshness must be an object`).toBe('object')

  return (freshness ?? {}) as Freshness
}

function expectReplicaFreshness(
  freshness: Freshness,
  label: string,
) {
  expect(freshness.source, `${label} freshness.source`).toBe('replica')
  expect(freshness.status, `${label} freshness.status`).not.toBe('unavailable')
  expect(freshness.asOf, `${label} freshness.asOf`).toBeTruthy()
}

function expectHistoricalFreshness(
  freshness: Freshness,
  label: string,
) {
  expect(['replica', 'rollup'], `${label} freshness.source`).toContain(freshness.source)
  expect(freshness.status, `${label} freshness.status`).not.toBe('unavailable')
  expect(freshness.asOf, `${label} freshness.asOf`).toBeTruthy()
}

export function isSprint32AllIssuesCertificationLane() {
  return process.env.CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_CERTIFICATION === 'true'
}

export function expectSprint32OwnerOverviewReplicaProof(
  payload: Record<string, unknown>,
) {
  const freshness = parseFreshness(payload, 'Owner overview')
  expectHistoricalFreshness(freshness, 'Owner overview')

  const byRestaurant = payload.byRestaurant
  const recentActivity = payload.recentActivity

  expect(Array.isArray(byRestaurant), 'Owner overview byRestaurant must be an array').toBe(true)
  expect(Array.isArray(recentActivity), 'Owner overview recentActivity must be an array').toBe(true)
  expect((byRestaurant as unknown[]).length, 'Owner overview byRestaurant should be non-empty in Sprint 32 certification').toBeGreaterThan(0)
}

export function expectSprint32OwnerStatsReplicaProof(
  payload: Record<string, unknown>,
) {
  const freshness = parseFreshness(payload, 'Owner analytics stats')
  expectReplicaFreshness(freshness, 'Owner analytics stats')

  const revenueTrend = payload.revenueTrend
  const byRestaurant = payload.byRestaurant

  expect(Array.isArray(revenueTrend), 'Owner analytics revenueTrend must be an array').toBe(true)
  expect((revenueTrend as unknown[]).length, 'Owner analytics revenueTrend should be non-empty in Sprint 32 certification').toBeGreaterThan(0)

  if (byRestaurant !== undefined) {
    expect(Array.isArray(byRestaurant), 'Owner analytics byRestaurant must be an array when present').toBe(true)
    expect((byRestaurant as unknown[]).length, 'Owner analytics byRestaurant should be non-empty in Sprint 32 certification').toBeGreaterThan(0)
  }
}
