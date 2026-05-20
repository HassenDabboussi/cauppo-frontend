import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  expect,
} from '@playwright/test'

import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import {
  createActiveRoleApiContext,
  createOrderableMenuItem,
  ensureServiceMode,
} from '../kitchen/remediation-proof-helpers'
import { MANAGER_PROMOTION_ENDPOINTS } from '../../contracts/rest/manager-promotion.contract'
import { resolveSprint32PreferredAcceptedManagerFixture } from '../sprint32-all-issues-fixtures.js'

export const sprint28CustomerProductTimeoutMs = 300_000

export type Sprint28CustomerCredentials = {
  email: string
  password: string
}

export const resolveSprint28PrimaryCustomerCredentials = (): Sprint28CustomerCredentials => {
  const email =
    process.env.CAUPPO_SPRINT28_CUSTOMER_EMAIL ?? process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ?? ''
  const password =
    process.env.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
    process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
    ''

  expect(
    email,
    'Sprint 28 proofs require CAUPPO_SPRINT28_CUSTOMER_EMAIL or CAUPPO_SPRINT27_CUSTOMER_EMAIL from the certification preflight.',
  ).toBeTruthy()
  expect(
    password,
    'Sprint 28 proofs require CAUPPO_SPRINT28_CUSTOMER_PASSWORD or CAUPPO_SPRINT27_CUSTOMER_PASSWORD from the certification preflight.',
  ).toBeTruthy()

  return {
    email,
    password,
  }
}

export const resolveSprint28SecondaryCustomerCredentials = (): Sprint28CustomerCredentials => {
  const email = process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ?? ''
  const password = process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ?? ''

  expect(
    email,
    'Sprint 28 later-diner proofs require CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL.',
  ).toBeTruthy()
  expect(
    password,
    'Sprint 28 later-diner proofs require CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD.',
  ).toBeTruthy()

  return {
    email,
    password,
  }
}

export const createSprint28CustomerSession = async (
  browser: Browser,
  credentials: Sprint28CustomerCredentials = resolveSprint28PrimaryCustomerCredentials(),
): Promise<{
  apiContext: APIRequestContext
  context: BrowserContext
  page: Page
}> => {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()

  await completeAppOwnedLogin(page, credentials)
  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/scanner')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((role) => role.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  return {
    apiContext: await createActiveRoleApiContext(page),
    context,
    page,
  }
}

export const disposeSprint28CustomerSession = async (session: {
  apiContext?: APIRequestContext
  context: BrowserContext
}) => {
  await session.apiContext?.dispose().catch(() => {})
  await session.context.close().catch(() => {})
}

export const createSprint28ManagerSession = async (browser: Browser) => {
  const managerFixture = resolveSprint32PreferredAcceptedManagerFixture()
  const managerMetadata = managerFixture?.metadata ?? null

  expect(
    managerMetadata?.restaurantId,
    'Fixed manager metadata must be available from Phase A.',
  ).toBeTruthy()

  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()

  await completeAppOwnedLogin(page, {
    email: managerMetadata?.managerEmail ?? '',
    password: 'Task15Invite123!',
  })
  await expect
    .poll(async () => new URL(page.url()).pathname, { timeout: 60_000 })
    .toMatch(/\/role-picker|\/manager/)

  if (new URL(page.url()).pathname === '/role-picker') {
    await page
      .locator('label')
      .filter({ has: page.getByRole('radio', { name: /MANAGER/i }) })
      .first()
      .click()
    await page.getByRole('button', { name: /^continue$/i }).click()
  }

  await expect
    .poll(async () => (await readStoredAuthSession(page)).activeRole?.selectedRole.role ?? null, {
      timeout: 60_000,
    })
    .toBe('MANAGER')

  return {
    apiContext: await createActiveRoleApiContext(page),
    context,
    metadata: managerMetadata,
    page,
  }
}

export const disposeSprint28ManagerSession = async (
  session: Awaited<ReturnType<typeof createSprint28ManagerSession>>,
) => {
  await session.apiContext.dispose().catch(() => {})
  await session.context.close().catch(() => {})
}

export const createSprint28ProofTable = async (
  managerApiContext: APIRequestContext,
  label: string,
) => {
  const createdNumber = `S28-${label}-${Date.now().toString(36).slice(-6)}-${Math.random().toString(36).slice(2, 5)}`
  const createResponse = await managerApiContext.post('/api/v1/manager/tables', {
    data: {
      capacity: 4,
      location: 'Sprint 28 customer product certification',
      number: createdNumber,
    },
  })
  const createResponseText = await createResponse.text()

  expect(
    [200, 201],
    `Sprint 28 proof table creation returned ${createResponse.status()} with body ${createResponseText}`,
  ).toContain(createResponse.status())

  const createdBody = JSON.parse(createResponseText) as { id?: string }
  expect(createdBody.id, 'Created Sprint 28 proof table id').toBeTruthy()

  return {
    id: createdBody.id ?? '',
    number: createdNumber,
  }
}

export const createSprint28TableFixture = async (browser: Browser, label: string) => {
  const manager = await createSprint28ManagerSession(browser)

  await ensureServiceMode(manager.apiContext, 'WAITER')

  const table = await createSprint28ProofTable(manager.apiContext, label)
  const menuItem = await createOrderableMenuItem(manager.apiContext)

  return {
    manager,
    menuItem,
    table,
  }
}

export const createSprint28ActiveCodePromotion = async (managerApiContext: APIRequestContext) => {
  const uniqueSuffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const promoCode = `S28${uniqueSuffix
    .replace(/[^a-z0-9]/gi, '')
    .slice(-10)
    .toUpperCase()}`
  const startDate = new Date(Date.now() - 60_000).toISOString()
  const endDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  const createPromotionResponse = await managerApiContext.post(
    `/api${MANAGER_PROMOTION_ENDPOINTS.promotions}`,
    {
      data: {
        applicationType: 'CODE_REQUIRED',
        description: 'Sprint 28 customer product certification promotion.',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        endDate,
        name: `Sprint 28 Promo ${uniqueSuffix}`,
        promoCode,
        scope: 'ORDER',
        startDate,
      },
    },
  )
  const createPromotionText = await createPromotionResponse.text()

  expect(
    [200, 201],
    `Sprint 28 promo creation returned ${createPromotionResponse.status()} with body ${createPromotionText}`,
  ).toContain(createPromotionResponse.status())

  const createPromotionBody = JSON.parse(createPromotionText) as { id?: string; name?: string }
  expect(createPromotionBody.id, 'Created Sprint 28 promotion id').toBeTruthy()

  const activatePromotionResponse = await managerApiContext.post(
    `/api${MANAGER_PROMOTION_ENDPOINTS.activatePromotion(createPromotionBody.id ?? '')}`,
    { data: {} },
  )
  const activatePromotionText = await activatePromotionResponse.text()

  expect(
    activatePromotionResponse.status(),
    `Sprint 28 promo activation returned ${activatePromotionResponse.status()} with body ${activatePromotionText}`,
  ).toBe(200)

  return {
    code: promoCode,
    id: createPromotionBody.id ?? '',
    name: createPromotionBody.name ?? 'Sprint 28 Promo',
  }
}

export const applySprint28PromoCodeInCart = async (page: Page, promoCode: string) => {
  await page.getByPlaceholder('Enter promo code').fill(promoCode)
  await page.getByRole('button', { name: 'Apply', exact: true }).click()

  await expect(page.getByText('Promo applied', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/estimated to save you \$\d+\.\d{2}\./i)).toBeVisible({
    timeout: 30_000,
  })
  await expect(
    page
      .getByText(/^Discount$/)
      .locator('..')
      .getByText(/-\$\d+\.\d{2}/),
  ).toBeVisible({ timeout: 30_000 })
}
