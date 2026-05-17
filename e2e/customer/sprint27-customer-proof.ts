import {
  type APIResponse,
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  request as playwrightRequest,
  test as base,
} from '@playwright/test'

import { CUSTOMER_FEEDBACK_ENDPOINTS } from '../../contracts/rest/customer-feedback.contract'
import {
  CUSTOMER_ORDER_ENDPOINTS,
  type CustomerActiveOrderHelper,
  type CustomerOrderCancelSuccessResponse,
  type CustomerOrderDetail,
} from '../../contracts/rest/customer-orders.contract'
import {
  KITCHEN_ENDPOINTS,
  type KitchenPrepareOrderResponse,
  type KitchenReadyOrderResponse,
} from '../../contracts/rest/kitchen.contract'
import {
  MANAGER_PROMOTION_ENDPOINTS,
  type ManagerPromotionActivationResponse,
} from '../../contracts/rest/manager-promotion.contract'
import {
  type WaiterAcceptOrderResponse,
  type WaiterServeOrderResponse,
  WAITER_ORDERS_ENDPOINTS,
} from '../../contracts/rest/waiter-orders.contract'
import { completeAppOwnedLogin } from '../final-auth-proof'
import {
  createKitchenCertificationHarness,
  createOrderableMenuItem,
  createProofTable,
  disposeKitchenCertificationHarness,
  ensureServiceMode,
  type KitchenCertificationHarness,
  type CreatedMenuProof,
  type CreatedProofTable,
  createActiveRoleApiContext,
  openChefKitchenPage,
} from '../kitchen/remediation-proof-helpers'
import { createOwnerStorageStateFixtures } from '../owner-auth'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'

export const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

export const sprint27CustomerTimeoutMs = 300_000
export const sprint27CustomerPassword = 'Sprint27Customer123!'

export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const buildReusableCustomerCredentials = (label: string) => {
  const normalizedLabel = label.trim().toLowerCase()

  return {
    email: `${normalizedLabel}@test.local`,
    name: `Sprint 27 ${normalizedLabel.replace(/[.-]/g, ' ')}`,
    password: sprint27CustomerPassword,
  }
}

const readJsonResponse = async (response: APIResponse) => {
  try {
    return (await response.json()) as Record<string, unknown>
  } catch {
    return null
  }
}

const resolveRateLimitDelayMs = async (response: APIResponse, attempt: number) => {
  const responseHeaders = response.headers()
  const retryAfterHeader = responseHeaders['retry-after'] ?? responseHeaders['Retry-After'] ?? ''
  const retryAfterSeconds = Number.parseInt(retryAfterHeader ?? '', 10)

  if (Number.isFinite(retryAfterSeconds)) {
    return Math.max(retryAfterSeconds, 1) * 1000
  }

  return (attempt + 1) * 5_000
}

const readErrorCode = (responseBody: Record<string, unknown> | null) => {
  if (!responseBody || typeof responseBody.error !== 'object' || responseBody.error === null) {
    return null
  }

  const errorCode = (responseBody.error as { code?: unknown }).code

  return typeof errorCode === 'string' ? errorCode : null
}

const isRateLimitedResponse = (
  response: APIResponse,
  responseBody: Record<string, unknown> | null,
) => response.status() === 429 || readErrorCode(responseBody) === 'RATE_LIMITED'

const isEmailExistsResponse = (
  response: APIResponse,
  responseBody: Record<string, unknown> | null,
) => response.status() === 409 || readErrorCode(responseBody) === 'EMAIL_EXISTS'

const waitForRateLimitDelay = async (response: APIResponse, attempt: number) => {
  const delayMs = await resolveRateLimitDelayMs(response, attempt)

  await new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

const canLoginWithAdditionalCustomerCredentials = async (
  requestContext: APIRequestContext,
  credentials: {
    email: string
    name: string
    password: string
  },
) => {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await requestContext.post('/api/v1/auth/login', {
      data: {
        email: credentials.email,
        password: credentials.password,
      },
    })
    const responseBody = await readJsonResponse(response)

    if (response.status() === 200) {
      return true
    }

    if (isRateLimitedResponse(response, responseBody)) {
      if (attempt === 2) {
        throw new Error(`Additional customer login stayed rate limited for ${credentials.email}.`)
      }

      await waitForRateLimitDelay(response, attempt)
      continue
    }

    if (response.status() === 401) {
      return false
    }

    throw new Error(
      `Additional customer login failed for ${credentials.email} with ${response.status()}: ${JSON.stringify(responseBody)}`,
    )
  }

  return false
}

const readOrderIdFromHref = (href: string | null, label: string) => {
  expect(href, `${label} should navigate to a customer order route`).toMatch(/^\/order\/[^/]+$/)
  return href?.slice('/order/'.length) ?? ''
}

const normalizeParticipationModeLabel = (mode: 'BROWSE_ONLY' | 'SHARED_ORDER') => {
  if (mode === 'SHARED_ORDER') {
    return 'Shared Order'
  }

  return 'Browse Only'
}

export const expectNonEmptyString = (value: unknown, label: string): string => {
  expect(typeof value, `${label} should be a string`).toBe('string')
  expect((value as string).trim(), `${label} should not be empty`).not.toBe('')
  return value as string
}

export const resolveSprint27CustomerCredentials = () => {
  const email = process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ?? ''
  const password = process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ?? ''

  expect(
    email,
    'Sprint 27 customer proofs require CAUPPO_SPRINT27_CUSTOMER_EMAIL from the certification preflight.',
  ).toBeTruthy()
  expect(
    password,
    'Sprint 27 customer proofs require CAUPPO_SPRINT27_CUSTOMER_PASSWORD from the certification preflight.',
  ).toBeTruthy()

  return {
    email,
    password,
  }
}

export const createSprint27CustomerSession = async (
  browser: Browser,
): Promise<{
  context: BrowserContext
  page: Page
}> => {
  const credentials = resolveSprint27CustomerCredentials()
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()

  await completeAppOwnedLogin(page, credentials)
  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/scanner')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((role) => role.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  return {
    context,
    page,
  }
}

export const createSprint27CustomerApiContext = async (page: Page): Promise<APIRequestContext> =>
  createActiveRoleApiContext(page)

export const registerAdditionalSprint27Customer = async (label = 'sprint27.customer.extra') => {
  const credentials = buildReusableCustomerCredentials(label)
  const requestContext = await playwrightRequest.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  })

  try {
    if (await canLoginWithAdditionalCustomerCredentials(requestContext, credentials)) {
      return credentials
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await requestContext.post('/api/v1/auth/register', {
        data: {
          name: credentials.name,
          email: credentials.email,
          password: credentials.password,
        },
      })
      const responseBody = await readJsonResponse(response)

      if (response.status() === 201) {
        expect(responseBody?.email).toBe(credentials.email)
        expect(responseBody?.role).toBe('CUSTOMER')
        return credentials
      }

      if (isEmailExistsResponse(response, responseBody)) {
        return credentials
      }

      if (isRateLimitedResponse(response, responseBody)) {
        if (attempt === 2) {
          throw new Error(
            `Additional customer registration stayed rate limited for ${credentials.email}.`,
          )
        }

        await waitForRateLimitDelay(response, attempt)

        if (await canLoginWithAdditionalCustomerCredentials(requestContext, credentials)) {
          return credentials
        }

        continue
      }

      throw new Error(
        `Additional customer registration failed for ${credentials.email} with ${response.status()}: ${JSON.stringify(responseBody)}`,
      )
    }

    return credentials
  } finally {
    await requestContext.dispose().catch(() => {})
  }
}

export const createAdditionalSprint27CustomerSession = async (
  browser: Browser,
  label?: string,
): Promise<{
  context: BrowserContext
  credentials: {
    email: string
    name: string
    password: string
  }
  page: Page
}> => {
  const credentials = await registerAdditionalSprint27Customer(label)
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()

  await completeAppOwnedLogin(page, credentials)
  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/scanner')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((role) => role.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  return {
    context,
    credentials,
    page,
  }
}

export type Sprint27CustomerJourneyHarness = Omit<
  KitchenCertificationHarness,
  'customerApiContext' | 'customerContext' | 'customerPage'
> & {
  customerApiContext: APIRequestContext
  customerContext: BrowserContext
  customerPage: Page
  chefApiContext: APIRequestContext
  staffHarness: KitchenCertificationHarness
}

export const createSprint27CustomerJourneyHarness = async (
  browser: Browser,
  page: Page,
  workerStorageState: string,
): Promise<Sprint27CustomerJourneyHarness> => {
  const staffHarness = await createKitchenCertificationHarness(browser, page, workerStorageState)
  await openChefKitchenPage(staffHarness.chefPage)
  const chefApiContext = await createActiveRoleApiContext(staffHarness.chefPage)
  const customerSession = await createSprint27CustomerSession(browser)
  const customerApiContext = await createSprint27CustomerApiContext(customerSession.page)
  const {
    customerApiContext: _unusedStaffCustomerApiContext,
    customerContext: _unusedStaffCustomerContext,
    customerPage: _unusedStaffCustomerPage,
    ...staffSupport
  } = staffHarness

  void _unusedStaffCustomerApiContext
  void _unusedStaffCustomerContext
  void _unusedStaffCustomerPage

  return {
    ...staffSupport,
    customerApiContext,
    customerContext: customerSession.context,
    customerPage: customerSession.page,
    chefApiContext,
    staffHarness,
  }
}

export const disposeSprint27CustomerJourneyHarness = async (
  harness: Sprint27CustomerJourneyHarness,
) => {
  await harness.chefApiContext.dispose().catch(() => {})
  await harness.customerApiContext.dispose().catch(() => {})
  await harness.customerContext.close().catch(() => {})
  await disposeKitchenCertificationHarness(harness.staffHarness)
}

export const navigateScannerToTable = async (page: Page, tableId: string) => {
  await page.goto('/scanner')
  await expect(page.getByRole('heading', { name: /scan your table qr/i })).toBeVisible()
  await page
    .getByPlaceholder('Paste table link or table ID')
    .fill(`${playwrightHarnessEnv.baseURL}/table/${tableId}`)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 20_000 })
    .toBe(`/table/${tableId}`)
}

export const addMenuItemToCart = async (page: Page, itemName: string) => {
  await page.getByPlaceholder('Search menu…').fill(itemName)
  await page
    .getByRole('button', {
      name: new RegExp(`View ${escapeRegex(itemName)}`, 'i'),
    })
    .first()
    .click()
  await expect(page.getByRole('button', { name: /add to cart/i })).toBeVisible()
  await page.getByRole('button', { name: /add to cart/i }).click()
}

export const startSharedSession = async (page: Page) => {
  await page.getByRole('button', { name: 'Start Shared Session' }).click()
  await expect(page.getByText(/Session #/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Open Menu' })).toBeVisible({ timeout: 20_000 })
}

export const joinExistingSession = async (page: Page, mode: 'BROWSE_ONLY' | 'SHARED_ORDER') => {
  await page.getByRole('button', { name: 'Join Existing Session' }).click()
  const joinSheet = page.locator('[role="dialog"]').filter({
    has: page.getByRole('heading', { name: 'Join Session', exact: true }),
  })

  await expect(joinSheet.getByRole('heading', { name: 'Join Session', exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await joinSheet
    .getByRole('button')
    .filter({ has: page.getByText(normalizeParticipationModeLabel(mode), { exact: true }) })
    .first()
    .click()
  await joinSheet.getByRole('button', { name: 'Join Session', exact: true }).click()
  await expect(page.getByText(/Session #/)).toBeVisible({ timeout: 20_000 })
}

export const openMenuFromSession = async (page: Page) => {
  await page.getByRole('button', { name: 'Open Menu' }).click()
  await expect(page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 20_000 })
}

export const applyPromoCodeInCart = async (page: Page, promoCode: string) => {
  await page.getByPlaceholder('Enter promo code').fill(promoCode)
  await page.getByRole('button', { name: 'Apply', exact: true }).click()

  const promoAppliedAlert = page
    .getByRole('alert')
    .filter({ has: page.getByText('Promo applied', { exact: true }) })
    .first()
  const promoUnavailableAlert = page
    .getByRole('alert')
    .filter({ has: page.getByText('Promo unavailable', { exact: true }) })
    .first()

  await expect(async () => {
    if (await promoAppliedAlert.isVisible().catch(() => false)) {
      return
    }

    if (await promoUnavailableAlert.isVisible().catch(() => false)) {
      throw new Error(
        `Promo validation failed: ${await promoUnavailableAlert.innerText().catch(() => 'Promo unavailable alert rendered without readable text.')}`,
      )
    }

    throw new Error('Promo validation has not settled into an applied or unavailable alert yet.')
  }).toPass({ timeout: 20_000 })
}

export const submitCartOrder = async (page: Page) => {
  await page.getByRole('button', { name: /Place Order/i }).click()
  await expect(page.getByRole('heading', { name: /you'?re all set/i })).toBeVisible({
    timeout: 20_000,
  })

  const trackOrderLink = page.getByRole('link', { name: 'Track Order', exact: true })
  await expect(trackOrderLink).toBeVisible({ timeout: 20_000 })

  const href = await trackOrderLink.getAttribute('href')

  return readOrderIdFromHref(href, 'Placed customer order track link')
}

export const openPlacedOrderFromConfirmation = async (page: Page) => {
  const trackOrderLink = page.getByRole('link', { name: 'Track Order', exact: true })
  const orderId = readOrderIdFromHref(
    await trackOrderLink.getAttribute('href'),
    'Placed customer order track link',
  )

  await trackOrderLink.click()
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 20_000 })
    .toBe(`/order/${orderId}`)

  return orderId
}

export const placeSharedOrderThroughUi = async (
  page: Page,
  itemName: string,
  promoCode?: string,
) => {
  await startSharedSession(page)
  await openMenuFromSession(page)
  await addMenuItemToCart(page, itemName)

  if (promoCode) {
    await applyPromoCodeInCart(page, promoCode)
  }

  return submitCartOrder(page)
}

export const createSprint27WaiterTableAndMenu = async (
  managerApiContext: APIRequestContext,
  label: string,
): Promise<{
  menuItem: CreatedMenuProof
  table: CreatedProofTable
}> => {
  await ensureServiceMode(managerApiContext, 'WAITER')

  const table = await createProofTable(managerApiContext, label)
  const menuItem = await createOrderableMenuItem(managerApiContext)

  return {
    menuItem,
    table,
  }
}

export const createActiveCodePromotion = async (managerApiContext: APIRequestContext) => {
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const promoCode = `S27${uniqueSuffix
    .replace(/[^a-z0-9_]/gi, '')
    .slice(-10)
    .toUpperCase()}`
  const startDate = new Date(Date.now() - 60_000).toISOString()
  const endDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  const createPromotionResponse = await managerApiContext.post(
    `/api${MANAGER_PROMOTION_ENDPOINTS.promotions}`,
    {
      data: {
        applicationType: 'CODE_REQUIRED',
        description: 'Sprint 27 customer certification promotion.',
        discountType: 'PERCENTAGE',
        discountValue: 15,
        endDate,
        name: `Sprint 27 Promo ${uniqueSuffix}`,
        promoCode,
        scope: 'ORDER',
        startDate,
      },
    },
  )

  expect([200, 201]).toContain(createPromotionResponse.status())
  const createPromotionBody = (await createPromotionResponse.json()) as {
    id?: string
    name?: string
  }
  const promotionId = expectNonEmptyString(createPromotionBody.id, 'Created promotion id')

  const activatePromotionResponse = await managerApiContext.post(
    `/api${MANAGER_PROMOTION_ENDPOINTS.activatePromotion(promotionId)}`,
    {
      data: {},
    },
  )

  expect(activatePromotionResponse.status()).toBe(200)
  const activationBody =
    (await activatePromotionResponse.json()) as ManagerPromotionActivationResponse
  expect(activationBody.isActive).toBe(true)

  return {
    code: promoCode,
    id: promotionId,
    name: createPromotionBody.name ?? 'Sprint 27 Promo',
  }
}

export const readCustomerOrderDetail = async (
  customerApiContext: APIRequestContext,
  orderId: string,
): Promise<CustomerOrderDetail> => {
  const response = await customerApiContext.get(`/api${CUSTOMER_ORDER_ENDPOINTS.detail(orderId)}`)
  expect(response.status()).toBe(200)
  return (await response.json()) as CustomerOrderDetail
}

export const readCustomerActiveOrder = async (
  customerApiContext: APIRequestContext,
  tableId: string,
): Promise<CustomerActiveOrderHelper> => {
  const response = await customerApiContext.get(`/api${CUSTOMER_ORDER_ENDPOINTS.active}`, {
    params: { tableId },
  })
  expect(response.status()).toBe(200)
  return (await response.json()) as CustomerActiveOrderHelper
}

export const waitForCustomerOrderStatus = async (
  customerApiContext: APIRequestContext,
  orderId: string,
  status: CustomerOrderDetail['status'],
  timeoutMs = 60_000,
) => {
  const deadline = Date.now() + timeoutMs
  let lastSeenStatus: CustomerOrderDetail['status'] | null = null

  while (Date.now() < deadline) {
    const orderDetail = await readCustomerOrderDetail(customerApiContext, orderId)
    lastSeenStatus = orderDetail.status

    if (orderDetail.status === status) {
      return orderDetail
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 1_000)
    })
  }

  throw new Error(
    `Customer order ${orderId} did not reach ${status} within ${timeoutMs} ms. Last seen status: ${lastSeenStatus ?? 'unknown'}.`,
  )
}

export const cancelCustomerOrderViaApi = async (
  customerApiContext: APIRequestContext,
  orderId: string,
) => {
  const response = await customerApiContext.post(
    `/api${CUSTOMER_ORDER_ENDPOINTS.cancel(orderId)}`,
    {
      data: {},
    },
  )
  expect(response.status()).toBe(200)
  return (await response.json()) as CustomerOrderCancelSuccessResponse
}

export const acceptCustomerOrder = async (waiterApiContext: APIRequestContext, orderId: string) => {
  const response = await waiterApiContext.post(`/api${WAITER_ORDERS_ENDPOINTS.accept(orderId)}`, {
    data: {},
  })
  expect(response.status()).toBe(200)
  return (await response.json()) as WaiterAcceptOrderResponse
}

export const prepareCustomerOrder = async (chefApiContext: APIRequestContext, orderId: string) => {
  const response = await chefApiContext.post(`/api${KITCHEN_ENDPOINTS.prepare(orderId)}`, {
    data: {},
  })
  expect(response.status()).toBe(200)
  return (await response.json()) as KitchenPrepareOrderResponse
}

export const markCustomerOrderReady = async (
  chefApiContext: APIRequestContext,
  orderId: string,
) => {
  const response = await chefApiContext.post(`/api${KITCHEN_ENDPOINTS.readyAction(orderId)}`, {
    data: {},
  })
  expect(response.status()).toBe(200)
  return (await response.json()) as KitchenReadyOrderResponse
}

export const serveCustomerOrder = async (waiterApiContext: APIRequestContext, orderId: string) => {
  const response = await waiterApiContext.post(`/api${WAITER_ORDERS_ENDPOINTS.serve(orderId)}`, {
    data: {},
  })
  expect(response.status()).toBe(200)
  return (await response.json()) as WaiterServeOrderResponse
}

export const readCustomerFeedbackHistory = async (customerApiContext: APIRequestContext) => {
  const response = await customerApiContext.get(`/api${CUSTOMER_FEEDBACK_ENDPOINTS.history}`)
  expect(response.status()).toBe(200)
  return (await response.json()) as {
    feedback?: Array<{
      id?: string
      orderId?: string
      comment?: string | null
      rating?: number
      restaurantName?: string
    }>
  }
}

export const expectCurrentTimelineStep = async (
  page: Page,
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED',
) => {
  await expect(
    page
      .locator('div')
      .filter({
        has: page.getByText(status, { exact: true }),
      })
      .filter({
        has: page.getByText('Current', { exact: true }),
      })
      .first(),
  ).toBeVisible({ timeout: 60_000 })
}
