import {
  type APIRequestContext,
  type Page,
  test as base,
  expect,
  request as playwrightRequest,
} from '@playwright/test'

import type {
  AuthLoginSuccessResponse,
  AuthSelectRoleSuccessResponse,
} from '../contracts/rest/auth.contract'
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
import { ownerSuiteIdentity, playwrightHarnessEnv } from './test-env.js'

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

type OwnerApiSession = {
  accessToken: string
  apiContext: APIRequestContext
}

function resolveSelectRoleRetryDelayMs(retryAfterHeader: string | undefined, attempt: number) {
  const retryAfterSeconds = Number.parseInt(retryAfterHeader ?? '', 10)

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return retryAfterSeconds * 1000
  }

  return attempt * 10_000
}

function delay(milliseconds: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

async function createOwnerApiSession(): Promise<OwnerApiSession> {
  const apiContext = await playwrightRequest.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  })

  try {
    const loginResponse = await apiContext.post('/api/v1/auth/login', {
      data: {
        email: ownerSuiteIdentity.email,
        password: ownerSuiteIdentity.password,
      },
    })

    expect(loginResponse.status(), 'Owner API bootstrap login expected HTTP 200.').toBe(200)

    const loginBody = (await loginResponse.json()) as AuthLoginSuccessResponse

    if (!loginBody.requiresRoleSelection) {
      return {
        accessToken: loginBody.accessToken,
        apiContext,
      }
    }

    const ownerRole = loginBody.roles.find(
      (role) => role.roleId === ownerSuiteIdentity.ownerRoleId || role.role === 'OWNER',
    )

    expect(ownerRole, 'Owner API bootstrap expected an OWNER role.').toBeTruthy()
    expect(
      loginBody.tempToken,
      'Owner API bootstrap expected a temporary role-selection token.',
    ).toBeTruthy()

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const selectRoleResponse = await apiContext.post('/api/v1/auth/select-role', {
        data: {
          roleId: ownerRole?.roleId,
        },
        headers: {
          Authorization: `Bearer ${loginBody.tempToken}`,
        },
      })

      if (selectRoleResponse.status() === 200) {
        const selectRoleBody = (await selectRoleResponse.json()) as AuthSelectRoleSuccessResponse

        return {
          accessToken: selectRoleBody.accessToken,
          apiContext,
        }
      }

      if (selectRoleResponse.status() !== 429 || attempt === 3) {
        expect(
          selectRoleResponse.status(),
          'Owner API bootstrap role selection expected HTTP 200.',
        ).toBe(200)
      }

      await delay(
        resolveSelectRoleRetryDelayMs(selectRoleResponse.headers()['retry-after'], attempt),
      )
    }

    throw new Error(
      'Owner API bootstrap exhausted select-role retries without a successful response.',
    )
  } catch (error) {
    await apiContext.dispose().catch(() => {})
    throw error
  }
}

async function readOwnerApiJson<T>(session: OwnerApiSession, pathname: string, label: string) {
  const response = await session.apiContext.get(`/api${pathname}`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
  })

  expect(response.status(), `${label} expected HTTP 200 from ${pathname}`).toBe(200)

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
  ownerApiSession: OwnerApiSession,
) {
  const subscriptionPageReadyLocator = page
    .getByText('Billing Portfolio', { exact: true })
    .or(page.getByText('No restaurant billing records yet', { exact: true }))
    .first()

  await openOwnerWorkspaceDestinationFromProfile(page, workerStorageState, {
    cardTitle: 'Subscription status',
    destination: '/owner/subscription',
    readyLocator: subscriptionPageReadyLocator,
  })

  const portfolioBody = await readOwnerApiJson<OwnerSubscriptionPortfolioResponse>(
    ownerApiSession,
    OWNER_ENDPOINTS.subscriptions,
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
  ownerApiSession: OwnerApiSession,
  attempts: number,
) {
  let latestPortfolio: OwnerSubscriptionPortfolioResponse | null = null

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    latestPortfolio = await loadOwnerSubscriptionPortfolio(
      page,
      workerStorageState,
      ownerApiSession,
    )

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

  const ownerApiSession = await createOwnerApiSession()
  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  let restaurantPrecondition: Awaited<ReturnType<typeof ensureOwnerRestaurantExists>> | null = null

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
        ownerApiSession,
      )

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
        const portfolioBody = restaurantPrecondition?.created
          ? await waitForOwnerSubscriptionPortfolioData(
              page,
              workerStorageState,
              ownerApiSession,
              3,
            )
          : await loadOwnerSubscriptionPortfolio(page, workerStorageState, ownerApiSession)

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

        const initialDetail = await readOwnerApiJson<OwnerRestaurantSubscriptionResponse>(
          ownerApiSession,
          OWNER_ENDPOINTS.restaurantSubscriptionById(firstRestaurant.restaurantId),
          'Owner subscription detail read',
        )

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
        await page
          .locator('tbody tr')
          .filter({ hasText: alternateRestaurant.restaurantName })
          .first()
          .getByRole('button', { name: 'Inspect billing', exact: true })
          .click()

        detail = await readOwnerApiJson<OwnerRestaurantSubscriptionResponse>(
          ownerApiSession,
          OWNER_ENDPOINTS.restaurantSubscriptionById(alternateRestaurant.restaurantId),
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
    await ownerApiSession.apiContext.dispose().catch(() => {})
  }
})
