import {
  type BrowserContext,
  type Page,
  type Response,
  expect,
  test as base,
} from '@playwright/test'

import {
  MANAGER_MENU_ENDPOINTS,
  type UpdateManagerMenuItemAvailabilityResponse,
} from '../../contracts/rest/manager-menu.contract'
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

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function removeMatchingEntries(entries: string[], pattern: RegExp) {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    if (pattern.test(entries[index])) {
      entries.splice(index, 1)
    }
  }
}

function expectManagerReadOk(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)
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
    `Sprint 23 Task 15.7 could not restore the accepted manager role-picker state from Task 15.1 within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

test('Sprint 23 Task 15.7 red phase: accepted manager can perform menu workspace operations on the real stack', async ({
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
    managerPage.on('pageerror', (error) => {
      console.log(`[menu-proof] pageerror: ${error.message}`)
    })
    managerPage.on('console', (message) => {
      if (message.type() === 'error') {
        console.log(`[menu-proof] console error: ${message.text()}`)
      }
    })

    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')

    const overviewResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        responsePathEndsWith(response.url(), '/v1/manager/analytics/overview'),
      { timeout: 20_000 },
    )
    await managerPage.goto('/manager/overview')
    await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/overview')
    await expect(managerPage.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible({
      timeout: 20_000,
    })
    const overviewResponse = await overviewResponsePromise
    expectManagerReadOk(overviewResponse, 'Manager overview bootstrap read')

    const managerSession = await readStoredAuthSession(managerPage)

    if (!managerSession.activeRole) {
      throw new Error(
        'Manager active-role session was not established before the menu workspace proof.',
      )
    }

    await test.step('prove menu categories, item availability, and extras operations run on the live manager workspace', async () => {
      console.log('[menu-proof] opening manager menu route')

      const workspaceResponsePromise = managerPage.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          responsePathEndsWith(response.url(), MANAGER_MENU_ENDPOINTS.workspace),
        { timeout: 20_000 },
      )

      await managerPage.goto('/manager/menu')

      await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/menu')
      console.log(`[menu-proof] on route ${new URL(managerPage.url()).pathname}`)

      const workspaceResponse = await workspaceResponsePromise
      console.log(`[menu-proof] browser /v1/manager/menu -> ${workspaceResponse.status()}`)

      if (workspaceResponse.status() === 200) {
        const workspaceBody = (await workspaceResponse.json()) as Record<string, unknown>
        const categories = Array.isArray(workspaceBody.categories) ? workspaceBody.categories : []
        console.log(`[menu-proof] browser menu categories=${categories.length}`)
      }

      await expect(managerPage.getByRole('button', { name: /Refresh cache/i })).toBeVisible()
      console.log('[menu-proof] manager menu shell anchor visible')
      expectManagerReadOk(workspaceResponse, 'Manager menu workspace read')
      console.log('[menu-proof] manager menu workspace loaded')

      const createdCategoryName = `Sprint 23 menu proof ${Date.now()}`
      const createCategoryResponsePromise = managerPage.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          responsePathEndsWith(response.url(), MANAGER_MENU_ENDPOINTS.categories),
        { timeout: 20_000 },
      )

      await managerPage
        .getByRole('button', { name: /Add category/i })
        .last()
        .click()
      await expect(managerPage.getByRole('dialog', { name: /Add category/i })).toBeVisible()
      await managerPage.getByLabel('Category name').fill(createdCategoryName)
      await managerPage.getByLabel('Display position').fill('1')
      await managerPage.getByRole('button', { name: /Save changes/i }).click()

      const createCategoryResponse = await createCategoryResponsePromise
      expect([200, 201]).toContain(createCategoryResponse.status())
      await expect(
        managerPage.getByText(
          new RegExp(`${escapeRegex(createdCategoryName)} was created and marked as draft`, 'i'),
        ),
      ).toBeVisible()
      console.log('[menu-proof] category create proved')

      const createdItemName = `Sprint 23 menu item proof ${Date.now()}`
      const createItemResponsePromise = managerPage.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          responsePathEndsWith(response.url(), MANAGER_MENU_ENDPOINTS.items),
        { timeout: 20_000 },
      )

      await managerPage
        .getByRole('button', { name: /^Add item$/i })
        .first()
        .click()
      const addItemDialog = managerPage.getByRole('dialog', { name: /Add item/i })
      await expect(addItemDialog).toBeVisible()
      await addItemDialog.getByLabel('Item name').fill(createdItemName)
      await addItemDialog.getByLabel('Description').fill('Compose-backed manager menu proof item.')
      await addItemDialog.getByLabel('Price').fill('12.50')
      const addItemSaveButton = addItemDialog.getByRole('button', { name: /Save changes/i })
      await addItemSaveButton.scrollIntoViewIfNeeded()
      await addItemSaveButton.dispatchEvent('click')

      const createItemResponse = await createItemResponsePromise
      expect([200, 201]).toContain(createItemResponse.status())
      await expect(
        managerPage.getByText(
          new RegExp(
            `${escapeRegex(createdItemName)} was created and marked as draft until you refresh the workspace`,
            'i',
          ),
        ),
      ).toBeVisible()
      console.log('[menu-proof] item create proved')

      const availabilityResponsePromise = managerPage.waitForResponse(
        (response) =>
          response.request().method() === 'PATCH' &&
          /\/v1\/manager\/menu-items\/[^/]+\/availability$/i.test(new URL(response.url()).pathname),
        { timeout: 20_000 },
      )

      const createdItemCard = managerPage
        .locator('article')
        .filter({ hasText: createdItemName })
        .first()
      const availabilityToggle = createdItemCard.locator('input[type="checkbox"]').first()
      await expect(availabilityToggle).toBeVisible()
      await availabilityToggle.click()

      const availabilityResponse = await availabilityResponsePromise
      expectManagerReadOk(availabilityResponse, 'Manager item availability update')
      const availabilityBody =
        (await availabilityResponse.json()) as UpdateManagerMenuItemAvailabilityResponse

      await expect(
        managerPage.getByText(
          new RegExp(
            `${escapeRegex(availabilityBody.name)} is now (available|held from ordering) and marked as awaiting publish refresh`,
            'i',
          ),
        ),
      ).toBeVisible()
      console.log('[menu-proof] item availability proved')

      await managerPage.getByRole('tab', { name: /^Extras$/i }).click()
      const createdExtraName = `Sprint 23 extra proof ${Date.now()}`
      const createExtraResponsePromise = managerPage.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          responsePathEndsWith(response.url(), MANAGER_MENU_ENDPOINTS.extras),
        { timeout: 20_000 },
      )

      await managerPage.getByRole('button', { name: /^Add extra$/i }).click()
      const addExtraDialog = managerPage.getByRole('dialog', { name: /Add extra/i })
      await expect(addExtraDialog).toBeVisible()
      await addExtraDialog.getByLabel('Extra name').fill(createdExtraName)
      await addExtraDialog.getByLabel('Price').fill('1.11')
      const addExtraSaveButton = addExtraDialog.getByRole('button', { name: /Save changes/i })
      await addExtraSaveButton.scrollIntoViewIfNeeded()
      await addExtraSaveButton.dispatchEvent('click')

      const createExtraResponse = await createExtraResponsePromise
      expect([200, 201]).toContain(createExtraResponse.status())
      console.log('[menu-proof] extras tab visible')

      const createdExtraRow = managerPage
        .locator('tbody tr')
        .filter({ hasText: createdExtraName })
        .first()
      await expect(createdExtraRow).toBeVisible()
      await expect(createdExtraRow).toContainText(createdExtraName)
      await expect(createdExtraRow).toContainText('draft')
      console.log('[menu-proof] extra create proved')
    })

    removeMatchingEntries(
      collectors.consoleErrors,
      /WebSocket connection to 'ws:\/\/api\.cauppo\.localhost\/v1\/ws' failed: HTTP Authentication failed; no valid credentials available/i,
    )
    removeMatchingEntries(
      collectors.requestFailures,
      /GET http:\/\/app\.cauppo\.localhost\/api\/v1\/manager\/analytics\/(overview|stats\?period=today) :: net::ERR_ABORTED/i,
    )

    assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
  } finally {
    await managerContext.close().catch(() => {})
  }
})
