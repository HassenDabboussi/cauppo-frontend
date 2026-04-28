import {
  type Page,
  type Response,
  test as base,
  expect,
} from '@playwright/test'

import {
  OWNER_ENDPOINTS,
  type OwnerRestaurantSubscriptionResponse,
  type OwnerSubscriptionPortfolioResponse,
  type OwnerSubscriptionPortfolioRestaurant,
  type OwnerSubscriptionStatus,
} from '../contracts/rest/owner.contract'
import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
  ensureOwnerRestaurantExists,
  openOwnerWorkspaceDestinationFromProfile,
} from './owner-auth'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/profile'),
)

const canonicalStatuses = new Set<OwnerSubscriptionStatus>([
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELLED',
])

const dateFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const compactCurrencyFormatter = new Intl.NumberFormat('en', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})

const detailedCurrencyFormatter = new Intl.NumberFormat('en', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
})

function formatDate(value: string | null) {
  if (!value) {
    return 'Unavailable'
  }

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) {
    return 'Unavailable'
  }

  return dateFormatter.format(parsed)
}

function formatPortfolioRenewalLabel(restaurant: OwnerSubscriptionPortfolioRestaurant) {
  if (restaurant.subscription.status === 'PAST_DUE') {
    return 'Retry needed'
  }

  if (restaurant.subscription.status === 'CANCELLED') {
    return 'Will not renew'
  }

  return formatDate(restaurant.subscription.nextPaymentDate).replace('Unavailable', 'Not scheduled')
}

function formatPortfolioLatestPayment(restaurant: OwnerSubscriptionPortfolioRestaurant) {
  if (!restaurant.latestPayment) {
    return 'No payment history yet'
  }

  return `${compactCurrencyFormatter.format(restaurant.latestPayment.amount)} ${restaurant.latestPayment.currency}`
}

function formatDetailedAmount(amount: number, currency: string) {
  return `${detailedCurrencyFormatter.format(amount)} ${currency}`
}

type OwnerSubscriptionReadObserver = {
  detailResponses: Response[]
  portfolioResponses: Response[]
  stop: () => void
}

function getResponsePathname(response: Response) {
  return new URL(response.url()).pathname
}

function isOwnerSubscriptionPortfolioResponse(response: Response) {
  return (
    response.request().method() === 'GET' &&
    getResponsePathname(response).endsWith(OWNER_ENDPOINTS.subscriptions)
  )
}

function isOwnerRestaurantSubscriptionResponse(response: Response, restaurantId?: string) {
  if (response.request().method() !== 'GET') {
    return false
  }

  const pathname = getResponsePathname(response)

  if (restaurantId) {
    return pathname.endsWith(OWNER_ENDPOINTS.restaurantSubscriptionById(restaurantId))
  }

  return /\/v1\/owner\/restaurants\/[^/]+\/subscription$/.test(pathname)
}

function observeOwnerSubscriptionReads(page: Page): OwnerSubscriptionReadObserver {
  const portfolioResponses: Response[] = []
  const detailResponses: Response[] = []

  const handleResponse = (response: Response) => {
    if (isOwnerSubscriptionPortfolioResponse(response)) {
      portfolioResponses.push(response)
      return
    }

    if (isOwnerRestaurantSubscriptionResponse(response)) {
      detailResponses.push(response)
    }
  }

  page.on('response', handleResponse)

  return {
    detailResponses,
    portfolioResponses,
    stop: () => {
      page.off('response', handleResponse)
    },
  }
}

async function waitForNextObservedResponse(
  responses: Response[],
  previousCount: number,
  label: string,
) {
  await expect
    .poll(() => responses.length > previousCount, {
      message: `${label} was never observed in the browser-driven owner subscription flow.`,
      timeout: 20_000,
    })
    .toBe(true)

  const nextResponse = responses.at(-1)

  if (!nextResponse) {
    throw new Error(`${label} was observed, but no matching response was captured.`)
  }

  return nextResponse
}

async function readOwnerBrowserJson<T>(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)

  return (await response.json()) as T
}

async function expectHiddenControls(page: Page, names: readonly RegExp[]) {
  for (const name of names) {
    await expect(page.getByRole('button', { name })).toHaveCount(0)
    await expect(page.getByRole('link', { name })).toHaveCount(0)
  }
}

async function loadOwnerSubscriptionPortfolio(
  page: Page,
  workerStorageState: string,
  observedReads: OwnerSubscriptionReadObserver,
) {
  const subscriptionPageReadyLocator = page
    .getByText('Billing Portfolio', { exact: true })
    .or(page.getByText('No restaurant billing records yet', { exact: true }))
    .first()

  const previousPortfolioCount = observedReads.portfolioResponses.length

  await openOwnerWorkspaceDestinationFromProfile(page, workerStorageState, {
    cardTitle: 'Subscription status',
    destination: '/owner/subscription',
    readyLocator: subscriptionPageReadyLocator,
  })

  const portfolioResponse = await waitForNextObservedResponse(
    observedReads.portfolioResponses,
    previousPortfolioCount,
    'Owner subscription portfolio read',
  )

  const portfolioBody = await readOwnerBrowserJson<OwnerSubscriptionPortfolioResponse>(
    portfolioResponse,
    'Owner subscription portfolio read',
  )

  expect(portfolioBody).toEqual(
    expect.objectContaining({
      organizationId: expect.any(String),
      organizationName: expect.any(String),
      restaurants: expect.any(Array),
    }),
  )

  return portfolioBody
}

async function waitForOwnerSubscriptionPortfolioData(
  page: Page,
  workerStorageState: string,
  observedReads: OwnerSubscriptionReadObserver,
  attempts: number,
) {
  let latestPortfolio: OwnerSubscriptionPortfolioResponse | null = null

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    latestPortfolio = await loadOwnerSubscriptionPortfolio(page, workerStorageState, observedReads)

    if (latestPortfolio.restaurants.length > 0) {
      return latestPortfolio
    }

    if (attempt < attempts) {
      await page.waitForTimeout(1_500)
    }
  }

  return latestPortfolio
}

test('Sprint 10 Task 6.7: owner inspects live read-only subscription status without payment-execution controls', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const observedReads = observeOwnerSubscriptionReads(page)
  let restaurantPrecondition: Awaited<ReturnType<typeof ensureOwnerRestaurantExists>> | null = null
  let initialSubscriptionLoad:
    | {
        initialDetail: OwnerRestaurantSubscriptionResponse | null
        portfolioBody: OwnerSubscriptionPortfolioResponse
      }
    | null = null

  const forbiddenControlNames = [
    /^Pay Now$/i,
    /^Renew Subscription$/i,
    /^Renew$/i,
    /^Finalize Policy$/i,
    /^Finalize Subscription$/i,
    /^Complete Subscription$/i,
    /^Execute Payment$/i,
  ] as const

  try {
    await test.step('establish a live restaurant precondition only if the owner portfolio is empty', async () => {
      const initialPortfolio = await loadOwnerSubscriptionPortfolio(
        page,
        workerStorageState,
        observedReads,
      )

      let initialDetail: OwnerRestaurantSubscriptionResponse | null = null

      if (initialPortfolio.restaurants.length > 0) {
        const [firstRestaurant] = initialPortfolio.restaurants

        if (firstRestaurant) {
          const initialDetailResponse = await waitForNextObservedResponse(
            observedReads.detailResponses,
            0,
            'Owner subscription detail read',
          )

          expect(
            isOwnerRestaurantSubscriptionResponse(
              initialDetailResponse,
              firstRestaurant.restaurantId,
            ),
            `Owner subscription detail read should target restaurant ${firstRestaurant.restaurantId}.`,
          ).toBe(true)

          initialDetail = await readOwnerBrowserJson<OwnerRestaurantSubscriptionResponse>(
            initialDetailResponse,
            'Owner subscription detail read',
          )
        }
      }

      initialSubscriptionLoad = {
        initialDetail,
        portfolioBody: initialPortfolio,
      }

      if (initialPortfolio.restaurants.length > 0) {
        return
      }

      await expect(
        page.getByText('No restaurant billing records yet', { exact: true }),
      ).toBeVisible({
        timeout: 20_000,
      })

      restaurantPrecondition = await ensureOwnerRestaurantExists(page, workerStorageState, {
        forceCreate: true,
      })
    })

    const portfolio =
      await test.step('open the owner subscription-status page from the profile workspace and load the live portfolio with restaurant detail', async () => {
        const portfolioLoad = restaurantPrecondition?.created
          ? {
              initialDetail: null,
              portfolioBody: await waitForOwnerSubscriptionPortfolioData(
                page,
                workerStorageState,
                observedReads,
                3,
              ),
            }
          : initialSubscriptionLoad ?? {
              initialDetail: null,
              portfolioBody: await loadOwnerSubscriptionPortfolio(
                page,
                workerStorageState,
                observedReads,
              ),
            }

        const portfolioBody = portfolioLoad.portfolioBody

        expect(
          portfolioBody.restaurants.length,
          restaurantPrecondition?.created
            ? 'Owner subscription portfolio stayed empty after the test created a fresh live restaurant through /owner/restaurants and retried the subscription read. This exposes a product bug in subscription provisioning or projection rather than a missing precondition.'
            : 'Live stack owner subscription portfolio must include at least one restaurant or become non-empty after the test establishes the owner restaurant precondition for Task 6.7.',
        ).toBeGreaterThan(0)

        await expect(page).toHaveURL(/\/owner\/subscription$/)

        const hydratedPortfolioBody = portfolioBody
        const [firstRestaurant] = hydratedPortfolioBody.restaurants

        if (!firstRestaurant) {
          throw new Error('Expected at least one restaurant in the owner subscription portfolio.')
        }

        const initialDetail =
          portfolioLoad.initialDetail ??
          (await readOwnerBrowserJson<OwnerRestaurantSubscriptionResponse>(
            await waitForNextObservedResponse(
              observedReads.detailResponses,
              0,
              'Owner subscription detail read',
            ),
            'Owner subscription detail read',
          ))

        await expect(page.getByText('Billing Portfolio', { exact: true })).toBeVisible({
          timeout: 20_000,
        })
        await expect(page.getByText('Restaurant-scoped billing only', { exact: true })).toBeVisible(
          { timeout: 20_000 },
        )
        await expect(page.getByText('Portfolio overview', { exact: true })).toBeVisible({
          timeout: 20_000,
        })
        await expect(page.getByText('Restaurants', { exact: true }).first()).toBeVisible({
          timeout: 20_000,
        })
        await expect(
          page.getByText(hydratedPortfolioBody.organizationName, { exact: true }).first(),
        ).toBeVisible()
        await expect(
          page.getByText(`${hydratedPortfolioBody.restaurants.length} locations`, { exact: true }),
        ).toBeVisible()

        const uniqueStatuses = new Set(
          hydratedPortfolioBody.restaurants.map((restaurant) => restaurant.subscription.status),
        )
        for (const status of uniqueStatuses) {
          expect(
            canonicalStatuses.has(status),
            `Unexpected subscription status returned by the live portfolio: ${status}`,
          ).toBe(true)
          await expect(page.getByText(status, { exact: true }).first()).toBeVisible()
        }

        return {
          initialDetail,
          portfolioBody: hydratedPortfolioBody,
        }
      })

    let detail = portfolio.initialDetail
    expect(detail).toEqual(
      expect.objectContaining({
        restaurant: expect.objectContaining({
          id: expect.any(String),
          name: expect.any(String),
        }),
        subscription: expect.objectContaining({
          id: expect.any(String),
          plan: expect.objectContaining({
            id: expect.any(String),
            name: expect.any(String),
            billingCycle: expect.any(String),
            currency: expect.any(String),
            price: expect.any(Number),
          }),
          status: expect.any(String),
        }),
        paymentHistory: expect.any(Array),
      }),
    )
    expect(canonicalStatuses.has(detail.subscription.status)).toBe(true)
    const hydratedPortfolio = portfolio.portfolioBody

    await test.step('inspect restaurant-scoped detail, including plan, status, next payment, and billing history', async () => {
      const alternateRestaurant = hydratedPortfolio.restaurants.find(
        (restaurant) => restaurant.restaurantId !== detail.restaurant.id,
      )

      if (alternateRestaurant) {
        const previousDetailCount = observedReads.detailResponses.length

        await page
          .locator('tbody tr')
          .filter({ hasText: alternateRestaurant.restaurantName })
          .first()
          .getByRole('button', { name: 'Inspect billing', exact: true })
          .click()

        const switchedDetailResponse = await waitForNextObservedResponse(
          observedReads.detailResponses,
          previousDetailCount,
          'Owner switched restaurant subscription detail read',
        )

        expect(
          isOwnerRestaurantSubscriptionResponse(
            switchedDetailResponse,
            alternateRestaurant.restaurantId,
          ),
          `Owner switched subscription detail read should target restaurant ${alternateRestaurant.restaurantId}.`,
        ).toBe(true)

        detail = await readOwnerBrowserJson<OwnerRestaurantSubscriptionResponse>(
          switchedDetailResponse,
          'Owner switched restaurant subscription detail read',
        )
      }

      const matchingPortfolioRestaurant = hydratedPortfolio.restaurants.find(
        (restaurant) => restaurant.restaurantId === detail.restaurant.id,
      )

      expect(
        matchingPortfolioRestaurant,
        `Selected detail restaurant ${detail.restaurant.id} must exist in portfolio.`,
      ).toBeDefined()
      expect(canonicalStatuses.has(detail.subscription.status)).toBe(true)

      await expect(page.getByText('Selected restaurant detail', { exact: true })).toBeVisible()
      await expect(page.getByText(detail.restaurant.name, { exact: true }).first()).toBeVisible()
      await expect(
        page.getByText(detail.subscription.plan.name, { exact: true }).first(),
      ).toBeVisible()
      await expect(
        page.getByText(detail.subscription.status, { exact: true }).first(),
      ).toBeVisible()
      await expect(
        page.getByText(`Next payment date: ${formatDate(detail.subscription.nextPaymentDate)}`, {
          exact: true,
        }),
      ).toBeVisible()

      if (matchingPortfolioRestaurant) {
        await expect(
          page
            .getByText(formatPortfolioRenewalLabel(matchingPortfolioRestaurant), { exact: true })
            .first(),
        ).toBeVisible()
        await expect(
          page
            .getByText(formatPortfolioLatestPayment(matchingPortfolioRestaurant), { exact: true })
            .first(),
        ).toBeVisible()
      }

      const paymentMethodSummary = detail.paymentHistory.find(
        (payment) => payment.paymentMethodType || payment.paymentMethodLast4,
      )

      if (paymentMethodSummary?.paymentMethodType === 'CARD') {
        await expect(
          page.getByText(
            `Konnect card ${paymentMethodSummary.paymentMethodLast4 ? `•••• ${paymentMethodSummary.paymentMethodLast4}` : ''}`,
            { exact: true },
          ),
        ).toBeVisible()
      } else {
        await expect(
          page.getByText('No saved payment method on record', { exact: true }),
        ).toBeVisible()
      }

      await page.getByRole('tab', { name: 'Billing history', exact: true }).click()

      if (detail.paymentHistory.length > 0) {
        const latestPayment = detail.paymentHistory[0]
        await expect(
          page
            .getByText(formatDetailedAmount(latestPayment.amount, latestPayment.currency), {
              exact: true,
            })
            .first(),
        ).toBeVisible()
        await expect(page.getByText(latestPayment.status, { exact: true }).first()).toBeVisible()

        if (latestPayment.paymentMethodType === 'CARD') {
          await expect(
            page
              .getByText(
                `Card ${latestPayment.paymentMethodLast4 ? `•••• ${latestPayment.paymentMethodLast4}` : ''}`,
                { exact: true },
              )
              .first(),
          ).toBeVisible()
        }
      } else {
        await expect(
          page.getByText('No payment history is available for this restaurant yet.', {
            exact: true,
          }),
        ).toBeVisible()
      }
    })

    await test.step('confirm Sprint 10 keeps payment execution, renewal, and policy-finalization controls hidden', async () => {
      await expectHiddenControls(page, forbiddenControlNames)
    })

    assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
  } finally {
    observedReads.stop()
  }
})
