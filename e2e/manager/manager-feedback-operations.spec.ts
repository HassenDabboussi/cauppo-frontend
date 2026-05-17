import {
  type BrowserContext,
  type Page,
  type Response,
  expect,
  test as base,
} from '@playwright/test'

import { FEEDBACK_ENDPOINTS } from '../../contracts/rest/feedback.contract'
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

function expectReadOk(response: Response, label: string) {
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
    `Sprint 23 Task 15.15 could not restore the accepted manager role-picker state from Task 15.1 within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

test('Sprint 23 Task 15.15 red phase: accepted manager can use the feedback workspace on the real stack', async ({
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
        responsePathEndsWith(response.url(), FEEDBACK_ENDPOINTS.managerList),
      { timeout: 20_000 },
    )

    await managerPage.goto('/manager/feedback')

    await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/feedback')

    const workspaceResponse = await workspaceResponsePromise
    expectReadOk(workspaceResponse, 'Manager feedback workspace read')

    await expect(managerPage.getByRole('heading', { name: 'Feedback', exact: true })).toBeVisible({
      timeout: 20_000,
    })

    await expect(managerPage.getByText('No guest feedback is available yet')).toBeVisible({
      timeout: 20_000,
    })

    assertNoOwnerRuntimeFailures(managerCollectors, { trackUnauthorizedResponses: true })
  } finally {
    await managerContext.close().catch(() => {})
  }
})
