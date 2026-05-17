import {
  type BrowserContext,
  type Page,
  type Response,
  expect,
  test as base,
} from '@playwright/test'

import {
  MANAGER_PROMOTION_ENDPOINTS,
  type ManagerPromotionActivationResponse,
  type ManagerPromotionDetail,
  type ManagerPromotionsListResponse,
} from '../../contracts/rest/manager-promotion.contract'
import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
} from '../owner-auth'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { ensureAcceptedManagerRolePickerState } from './accepted-manager-proof'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from './sprint23-manager-proof-state'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return new URL(url).pathname.endsWith(endpoint)
}

function removeMatchingEntries(entries: string[], pattern: RegExp) {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    if (pattern.test(entries[index])) {
      entries.splice(index, 1)
    }
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function expectReadOk(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)
}

function expectNonEmptyString(value: unknown, label: string): string {
  expect(typeof value, `${label} should be a string`).toBe('string')
  expect((value as string).trim(), `${label} should not be empty`).not.toBe('')
  return value as string
}

async function selectRole(page: Page, roleName: RegExp) {
  const roleOption = page.getByRole('radio', { name: roleName }).first()
  const roleCard = page.locator('label').filter({ has: roleOption }).first()
  const continueButton = page.getByRole('button', { name: /^continue$/i }).first()

  await expect(roleCard).toBeVisible()
  await roleCard.click()
  await expect(roleOption).toHaveAttribute('aria-checked', 'true')
  await continueButton.click()
}

async function restoreAcceptedManagerRolePickerState(
  browser: Parameters<typeof test>[0]['browser'],
): Promise<{
  managerContext: BrowserContext
  managerPage: Page
}> {
  const deadline = Date.now() + 180_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const managerMetadata = readSprint23AcceptedManagerMetadata()

    if (!managerMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const managerContext = await browser.newContext({
      storageState: sprint23AcceptedManagerStorageStatePath,
    })
    const managerPage = await managerContext.newPage()

    try {
      await managerPage.goto('/role-picker')
      await expect(managerPage).toHaveURL(/\/role-picker$/)
      await expect(managerPage.getByRole('radio', { name: /CUSTOMER/i })).toBeVisible({
        timeout: 20_000,
      })
      await expect(managerPage.getByRole('radio', { name: /MANAGER/i })).toBeVisible({
        timeout: 20_000,
      })

      const managerSession = await readStoredAuthSession(managerPage)

      if (managerSession.user?.email !== managerMetadata.managerEmail) {
        throw new Error(
          `Accepted manager state belongs to ${managerSession.user?.email ?? 'unknown'} instead of ${managerMetadata.managerEmail}.`,
        )
      }

      if (managerSession.activeRole !== null) {
        throw new Error(
          'Accepted manager handoff should still be at role-picker without an active role.',
        )
      }

      return {
        managerContext,
        managerPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await managerContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Sprint 23 Task 15.13 could not restore the accepted manager role-picker state from Task 15.1 within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

test('Sprint 23 Task 15.13 red phase: accepted manager can perform promotion operations on the real stack', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)

  const { managerContext, managerPage } = await restoreAcceptedManagerRolePickerState(browser)

  try {
    const managerCollectors = attachOwnerRuntimeCollectors(managerPage, {
      trackUnauthorizedResponses: true,
    })

    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')

    const workspaceResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        responsePathEndsWith(response.url(), MANAGER_PROMOTION_ENDPOINTS.promotions),
      { timeout: 20_000 },
    )

    await managerPage.goto('/manager/promotions')

    await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/promotions')
    await expect(managerPage.getByRole('heading', { name: 'Promotions', exact: true })).toBeVisible(
      {
        timeout: 20_000,
      },
    )

    const workspaceResponse = await workspaceResponsePromise
    expectReadOk(workspaceResponse, 'Manager promotions workspace read')

    const promotionName = `Sprint 23 Promo ${Date.now()}`
    const promoCode = `SPR23${Date.now().toString().slice(-4)}`

    const createResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        responsePathEndsWith(response.url(), MANAGER_PROMOTION_ENDPOINTS.promotions),
      { timeout: 20_000 },
    )

    await managerPage
      .getByRole('button', { name: /^Add promotion$/i })
      .last()
      .click()
    const promotionDialog = managerPage.getByRole('dialog', { name: /Create promotion/i })
    await expect(promotionDialog).toBeVisible()

    await promotionDialog.locator('#manager-promotion-name').fill(promotionName)
    await promotionDialog
      .locator('#manager-promotion-description')
      .fill('End-to-end promotion certification from Sprint 23 Task 15.13.')

    await promotionDialog.locator('#manager-promotion-code-required').click()

    await promotionDialog.locator('#manager-promotion-code').fill(promoCode)

    await promotionDialog.locator('#manager-promotion-scope-order').click()

    await promotionDialog.locator('#manager-promotion-discount-value').fill('15')

    await promotionDialog.locator('#manager-promotion-window-range').click()

    const today = new Date()
    const startDate = today.toISOString().split('T')[0]
    const endDate = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    await promotionDialog.locator('#manager-promotion-start-date').fill(startDate)
    await promotionDialog.locator('#manager-promotion-end-date').fill(endDate)

    await promotionDialog.locator('#manager-promotion-min-order').fill('40')

    const listRefreshPromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        responsePathEndsWith(response.url(), MANAGER_PROMOTION_ENDPOINTS.promotions),
      { timeout: 20_000 },
    )

    await promotionDialog.getByRole('button', { name: /^Save promotion$/i }).dispatchEvent('click')

    const createResponse = await createResponsePromise
    expect([200, 201]).toContain(createResponse.status())

    const createdPayload = (await createResponse.json()) as Record<string, unknown>
    const createdPromotionId = expectNonEmptyString(createdPayload.id, 'Created promotion id')

    await expect(
      managerPage.getByText(new RegExp(`${escapeRegex(promotionName)} was created`, 'i')),
    ).toBeVisible({ timeout: 20_000 })

    const listRefreshResponse = await listRefreshPromise
    expectReadOk(listRefreshResponse, 'Manager promotions list refresh after creation')

    const createdRow = managerPage.locator('tbody tr').filter({ hasText: promotionName }).first()
    await expect(createdRow).toBeVisible({ timeout: 20_000 })
    await expect(createdRow).toContainText(promoCode)

    await expect(createdRow).toContainText(/inactive/i)

    const activateResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        responsePathEndsWith(
          response.url(),
          MANAGER_PROMOTION_ENDPOINTS.activatePromotion(createdPromotionId),
        ),
      { timeout: 20_000 },
    )

    await createdRow.getByRole('button', { name: /Activate/i }).click()
    const activateDialog = managerPage.getByRole('dialog', {
      name: new RegExp(`Activate ${escapeRegex(promotionName)}`, 'i'),
    })
    await expect(activateDialog).toBeVisible()
    await activateDialog.getByRole('button', { name: /Activate promotion/i }).click()

    const activateResponse = await activateResponsePromise
    expectReadOk(activateResponse, 'Manager promotion activation')

    const activateBody = (await activateResponse.json()) as ManagerPromotionActivationResponse
    expect(activateBody.isActive).toBe(true)

    await expect(
      managerPage.getByText(new RegExp(`${escapeRegex(promotionName)} is now active`, 'i')),
    ).toBeVisible({ timeout: 20_000 })

    await expect(createdRow).toContainText(/active/i)

    const deactivateResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        responsePathEndsWith(
          response.url(),
          MANAGER_PROMOTION_ENDPOINTS.deactivatePromotion(createdPromotionId),
        ),
      { timeout: 20_000 },
    )

    await createdRow.getByRole('button', { name: /Deactivate/i }).click()
    const deactivateDialog = managerPage.getByRole('dialog', {
      name: new RegExp(`Deactivate ${escapeRegex(promotionName)}`, 'i'),
    })
    await expect(deactivateDialog).toBeVisible()
    await deactivateDialog.getByRole('button', { name: /Deactivate promotion/i }).click()

    const deactivateResponse = await deactivateResponsePromise
    expectReadOk(deactivateResponse, 'Manager promotion deactivation')

    const deactivateBody = (await deactivateResponse.json()) as ManagerPromotionActivationResponse
    expect(deactivateBody.isActive).toBe(false)

    await expect(
      managerPage.getByText(
        new RegExp(
          `${escapeRegex(promotionName)} will no longer affect future order pricing calculations`,
          'i',
        ),
      ),
    ).toBeVisible({ timeout: 20_000 })

    await expect(createdRow).toContainText(/inactive/i)

    removeMatchingEntries(
      managerCollectors.consoleErrors,
      /WebSocket connection to 'ws:\/\/api\.cauppo\.localhost\/v1\/ws' failed: HTTP Authentication failed; no valid credentials available/i,
    )

    assertNoOwnerRuntimeFailures(managerCollectors, { trackUnauthorizedResponses: true })
  } finally {
    await managerContext.close().catch(() => {})
  }
})
