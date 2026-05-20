import {
  type BrowserContext,
  type Page,
  type Response,
  expect,
  request,
  test as base,
} from '@playwright/test'

import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
} from '../owner-auth'
import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { resolveSprint32PreferredAcceptedManagerFixture } from '../sprint32-all-issues-fixtures.js'
import { playwrightHarnessEnv } from '../test-env.js'
import {
  ensureAcceptedManagerRolePickerState,
  waitForAcceptedManagerRolePicker,
} from './accepted-manager-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return new URL(url).pathname.endsWith(endpoint)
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
    const managerFixture = resolveSprint32PreferredAcceptedManagerFixture()
    const managerMetadata = managerFixture?.metadata ?? null

    if (!managerMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const managerContext = await browser.newContext({
      storageState: managerFixture.storagePath,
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
      await managerContext.close().catch(() => {})

      try {
        const freshManagerContext = await browser.newContext({ serviceWorkers: 'block' })
        const freshManagerPage = await freshManagerContext.newPage()

        await completeAppOwnedLogin(freshManagerPage, {
          email: managerMetadata.managerEmail,
          password: 'Task15Invite123!',
        })
        await waitForAcceptedManagerRolePicker(freshManagerPage)

        const managerSession = await readStoredAuthSession(freshManagerPage)

        if (managerSession.user?.email !== managerMetadata.managerEmail) {
          throw new Error(
            `Accepted manager live login belongs to ${managerSession.user?.email ?? 'unknown'} instead of ${managerMetadata.managerEmail}.`,
          )
        }

        return {
          managerContext: freshManagerContext,
          managerPage: freshManagerPage,
        }
      } catch (freshLoginError) {
        lastFailure =
          freshLoginError instanceof Error ? freshLoginError.message : String(freshLoginError)
        await new Promise((resolve) => {
          setTimeout(resolve, 1_000)
        })
      }
    }
  }

  throw new Error(
    `Sprint 23 Task 15.5 could not restore the accepted manager role-picker state from Task 15.1 within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

function expectManagerReadOk(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)
}

async function expectOneVisible(page: Page, locators: ReadonlyArray<Page['locator']>) {
  await expect
    .poll(
      async () => {
        for (const locator of locators) {
          if (await locator.isVisible()) {
            return true
          }
        }

        return false
      },
      { timeout: 20_000 },
    )
    .toBe(true)
}

test('Sprint 23 Task 15.5 red phase: accepted manager can use overview and analytics routes with approved live-or-stale behavior on the real stack', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)

  const { managerContext, managerPage } = await restoreAcceptedManagerRolePickerState(browser)

  try {
    const collectors = attachOwnerRuntimeCollectors(managerPage, {
      trackUnauthorizedResponses: true,
    })

    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')

    const managerSession = await readStoredAuthSession(managerPage)

    if (!managerSession.activeRole) {
      throw new Error(
        'Manager active-role session was not established before the overview and analytics proof.',
      )
    }

    const managerApiContext = await request.newContext({
      baseURL: playwrightHarnessEnv.baseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
        Authorization: `Bearer ${managerSession.tokenSet.accessToken}`,
        'X-Cauppo-Active-Role': managerSession.activeRole.activeRoleSessionRef,
      },
      storageState: undefined,
    })

    try {
      await test.step('prove the manager overview route renders and reads the live stack', async () => {
        const overviewResponsePromise = managerPage.waitForResponse(
          (response) =>
            response.request().method() === 'GET' &&
            responsePathEndsWith(response.url(), '/v1/manager/analytics/overview'),
          { timeout: 20_000 },
        )

        await managerPage.goto('/manager/overview')
        await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/overview')
        await expect(
          managerPage.getByRole('heading', { name: 'Overview', exact: true }),
        ).toBeVisible()

        const overviewResponse = await overviewResponsePromise

        expectManagerReadOk(overviewResponse, 'Manager overview read')

        const overviewApiResponse = await managerApiContext.get('/api/v1/manager/analytics/overview')

        expect(overviewApiResponse.status()).toBe(200)

        const overviewBody = (await overviewApiResponse.json()) as Record<string, unknown>

        expect(overviewBody).toEqual(
          expect.objectContaining({
            activeOrdersCount: expect.any(Number),
            date: expect.any(String),
            freshness: expect.objectContaining({
              asOf: expect.any(String),
              source: expect.any(String),
              status: expect.stringMatching(/^(fresh|stale|unavailable)$/),
            }),
            popularItems: expect.any(Array),
            recentOrders: expect.any(Array),
            restaurantId: expect.any(String),
            restaurantName: expect.any(String),
            revenueTrend: expect.any(Array),
            servedOrdersCount: expect.any(Number),
            todayOrdersCount: expect.any(Number),
            todayRevenue: expect.any(Number),
          }),
        )

        await expectOneVisible(managerPage, [
          managerPage.getByText(/Fresh counters are available for this snapshot\./i),
          managerPage.getByText(/Stale fallback active/i),
          managerPage.getByText(/No analytics snapshot is available for this window yet\./i),
        ])
        await expect(managerPage.getByText('Revenue trend today')).toBeVisible()
      })

      await test.step('prove the manager analytics route renders and keeps approved freshness cues visible', async () => {
        const analyticsStatsResponsePromise = managerPage.waitForResponse(
          (response) =>
            response.request().method() === 'GET' &&
            responsePathEndsWith(response.url(), '/v1/manager/analytics/stats'),
          { timeout: 20_000 },
        )

        await managerPage.goto('/manager/analytics')
        await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/analytics')
        await expect(
          managerPage.getByRole('heading', { name: 'Analytics', exact: true }),
        ).toBeVisible()

        const analyticsStatsResponse = await analyticsStatsResponsePromise
        expectManagerReadOk(analyticsStatsResponse, 'Manager analytics route stats read')

        await expectOneVisible(managerPage, [
          managerPage.getByText(/Fresh analytics snapshot/i),
          managerPage.getByText(/Fallback analytics snapshot/i),
          managerPage.getByText(/Analytics unavailable for this range/i),
        ])

        await expect(
          managerPage.getByRole('heading', { name: 'Revenue trend', exact: true }),
        ).toBeVisible()
        await expect(
          managerPage.getByRole('heading', { name: 'Orders by status', exact: true }),
        ).toBeVisible()
        await expect(
          managerPage.getByRole('heading', { name: 'Revenue by category', exact: true }),
        ).toBeVisible()
        await expect(
          managerPage.getByRole('heading', { name: 'Orders by hour', exact: true }),
        ).toBeVisible()
      })

      assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
    } finally {
      await managerApiContext.dispose().catch(() => {})
    }
  } finally {
    await managerContext.close().catch(() => {})
  }
})
