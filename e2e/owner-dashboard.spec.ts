import { type Page, type Response, test as base, expect } from '@playwright/test'

import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
} from './owner-auth'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner'),
)

function waitForOwnerGet(page: Page, pathnamePattern: RegExp) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      pathnamePattern.test(new URL(response.url()).pathname),
    { timeout: 20_000 },
  )
}

function expectOwnerReadOk(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)
}

async function expectOneOf(
  page: Page,
  options: ReadonlyArray<{
    locator: ReturnType<Page['getByRole']> | ReturnType<Page['getByText']>
    label: string
  }>,
) {
  await expect(async () => {
    for (const option of options) {
      if (await option.locator.isVisible()) {
        return
      }
    }

    throw new Error(
      `Expected one of these states to become visible: ${options.map((option) => option.label).join(', ')}`,
    )
  }).toPass({ timeout: 20_000 })
}

async function expectTextsHidden(page: Page, texts: readonly string[]) {
  for (const text of texts) {
    await expect(page.getByText(text)).toHaveCount(0)
  }
}

async function expectOverviewRoute(page: Page) {
  await expect(page).toHaveURL(/\/owner(?:\/|$)/)
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toBeVisible()
  await expectOneOf(page, [
    {
      label: 'restaurant comparison success state',
      locator: page.getByText('Restaurant Comparison'),
    },
    {
      label: 'overview empty state',
      locator: page.getByRole('heading', { name: 'No overview data available' }),
    },
  ])
  await expectTextsHidden(page, [
    'Something went wrong',
    'Access Denied',
    'Overview data is temporarily unavailable',
    'Restaurant snapshot unavailable',
  ])
}

async function expectAnalyticsRoute(page: Page) {
  await expect(page).toHaveURL(/\/owner\/analytics$/)
  await expect(page.getByRole('heading', { name: 'Analytics', exact: true })).toBeVisible()
  await expectOneOf(page, [
    { label: 'analytics success state', locator: page.getByText('Revenue Trend') },
    {
      label: 'analytics empty state',
      locator: page.getByRole('heading', { name: 'No Data Available' }),
    },
  ])
}

async function expectFeedbackRoute(page: Page) {
  await expect(page).toHaveURL(/\/owner\/feedback$/)
  await expect(page.getByRole('heading', { name: 'Organization Feedback' })).toBeVisible()
  await expect(page.getByText('Owner feedback is organization-wide', { exact: true })).toBeVisible()
}

async function expectProfileRoute(page: Page) {
  await expect(page).toHaveURL(/\/owner\/profile$/)
  await expect(page.getByRole('heading', { name: 'Organization Profile' })).toBeVisible()
  await expect(page.getByText('Organization Details', { exact: true })).toBeVisible()
}

async function expectRestaurantsRoute(page: Page) {
  await expect(page).toHaveURL(/\/owner\/restaurants$/)
  await expect(page.getByRole('heading', { name: 'Restaurants', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create Restaurant', exact: true })).toBeVisible()
}

async function expectManagersRoute(page: Page) {
  await expect(page).toHaveURL(/\/owner\/managers$/)
  await expect(page.getByRole('heading', { name: 'Managers', exact: true })).toBeVisible()
  await expect(page.getByText('Restaurant Scope', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Invite Manager', exact: true })).toBeVisible()
}

test('Sprint 10 owner matrix: hardened owner reads and clean workspace routes load on the real stack', async ({
  page,
}) => {
  const collectors = attachOwnerRuntimeCollectors(page)
  const overviewResponsePromise = waitForOwnerGet(page, /\/v1\/owner\/analytics\/overview$/)
  const statsResponsePromise = waitForOwnerGet(page, /\/v1\/owner\/analytics\/stats$/)

  await test.step('sign in as an owner and prove the hardened owner overview and stats reads', async () => {
    await page.goto('/owner')
    await expectOverviewRoute(page)

    const [overviewResponse, statsResponse] = await Promise.all([
      overviewResponsePromise,
      statsResponsePromise,
    ])

    expectOwnerReadOk(overviewResponse, 'Owner analytics overview read')
    expectOwnerReadOk(statsResponse, 'Owner analytics stats read')

    const overviewBody = (await overviewResponse.json()) as Record<string, unknown>
    const statsBody = (await statsResponse.json()) as Record<string, unknown>

    expect(overviewBody).toEqual(
      expect.objectContaining({
        aggregated: expect.any(Object),
        byRestaurant: expect.any(Array),
        freshness: expect.any(Object),
        organizationId: expect.any(String),
        organizationName: expect.any(String),
      }),
    )
    expect(statsBody).toEqual(
      expect.objectContaining({
        aggregated: expect.any(Object),
        freshness: expect.any(Object),
        period: expect.any(String),
        revenueTrend: expect.any(Array),
      }),
    )
  })

  await test.step('verify the clean owner analytics route', async () => {
    const analyticsOverviewResponsePromise = waitForOwnerGet(
      page,
      /\/v1\/owner\/analytics\/overview$/,
    )
    const analyticsStatsResponsePromise = waitForOwnerGet(page, /\/v1\/owner\/analytics\/stats$/)

    await page.goto('/owner/analytics')
    await expectAnalyticsRoute(page)

    const [analyticsOverviewResponse, analyticsStatsResponse] = await Promise.all([
      analyticsOverviewResponsePromise,
      analyticsStatsResponsePromise,
    ])

    expectOwnerReadOk(analyticsOverviewResponse, 'Owner analytics route overview read')
    expectOwnerReadOk(analyticsStatsResponse, 'Owner analytics route stats read')
  })

  await test.step('verify the hardened feedback-global read and the clean feedback route', async () => {
    const feedbackGlobalResponsePromise = waitForOwnerGet(
      page,
      /\/v1\/owner\/analytics\/feedback\/global$/,
    )
    const ownerFeedbackResponsePromise = waitForOwnerGet(page, /\/v1\/owner\/feedback$/)

    await page.goto('/owner/feedback')
    await expectFeedbackRoute(page)

    const [feedbackGlobalResponse, ownerFeedbackResponse] = await Promise.all([
      feedbackGlobalResponsePromise,
      ownerFeedbackResponsePromise,
    ])

    expectOwnerReadOk(feedbackGlobalResponse, 'Owner analytics feedback-global read')
    expectOwnerReadOk(ownerFeedbackResponse, 'Owner feedback route read')

    const feedbackGlobalBody = (await feedbackGlobalResponse.json()) as Record<string, unknown>

    expect(feedbackGlobalBody).toEqual(
      expect.objectContaining({
        averageRating: expect.any(Number),
        ratingDistribution: expect.any(Object),
        restaurantRankings: expect.any(Array),
        totalReviews: expect.any(Number),
      }),
    )
  })

  await test.step('verify the clean owner profile route', async () => {
    const organizationResponsePromise = waitForOwnerGet(page, /\/v1\/owner\/organization$/)

    await page.goto('/owner/profile')
    await expectProfileRoute(page)

    const organizationResponse = await organizationResponsePromise
    expectOwnerReadOk(organizationResponse, 'Owner organization profile read')
  })

  await test.step('verify the clean owner restaurants route', async () => {
    const restaurantsResponsePromise = waitForOwnerGet(page, /\/v1\/owner\/restaurants$/)

    await page.goto('/owner/restaurants')
    await expectRestaurantsRoute(page)

    const restaurantsResponse = await restaurantsResponsePromise
    expectOwnerReadOk(restaurantsResponse, 'Owner restaurants list read')
  })

  await test.step('verify the clean owner managers route', async () => {
    const managersScopeResponsePromise = waitForOwnerGet(page, /\/v1\/owner\/restaurants$/)

    await page.goto('/owner/managers')
    await expectManagersRoute(page)

    const managersScopeResponse = await managersScopeResponsePromise
    expectOwnerReadOk(managersScopeResponse, 'Owner managers restaurant-scope read')
  })

  assertNoOwnerRuntimeFailures(collectors)
})
