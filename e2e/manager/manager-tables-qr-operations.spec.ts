import {
  type BrowserContext,
  type Page,
  type Response,
  expect,
  test as base,
} from '@playwright/test'

import {
  MANAGER_TABLE_ENDPOINTS,
  type RegenerateManagerTableQrResponse,
  type UpdateManagerTableStatusResponse,
} from '../../contracts/rest/manager-table.contract'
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
    `Sprint 23 Task 15.9 could not restore the accepted manager role-picker state from Task 15.1 within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

test('Sprint 23 Task 15.9 red phase: accepted manager can perform table and QR lifecycle operations on the real stack', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)

  const { managerContext, managerPage } = await restoreAcceptedManagerRolePickerState(browser)
  let customerContext: BrowserContext | null = null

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
        responsePathEndsWith(response.url(), MANAGER_TABLE_ENDPOINTS.tables),
      { timeout: 20_000 },
    )

    await managerPage.goto('/manager/tables')

    await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/tables')
    await expect(managerPage.getByRole('heading', { name: 'Tables', exact: true })).toBeVisible({
      timeout: 20_000,
    })

    const workspaceResponse = await workspaceResponsePromise
    expectReadOk(workspaceResponse, 'Manager tables workspace read')

    const createdTableNumber = `Sprint 23 QR proof ${Date.now()}`
    const createTableResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        responsePathEndsWith(response.url(), MANAGER_TABLE_ENDPOINTS.tables),
      { timeout: 20_000 },
    )

    await managerPage
      .getByRole('button', { name: /^Add table$/i })
      .last()
      .click()
    const addTableDialog = managerPage.getByRole('dialog', { name: /Add a new table/i })
    await expect(addTableDialog).toBeVisible()
    await addTableDialog.getByLabel('Table number or name').fill(createdTableNumber)
    await addTableDialog.getByLabel('Seating capacity').fill('4')
    await addTableDialog.getByLabel('Location').fill('Sprint 23 manager floor')
    await addTableDialog.getByRole('button', { name: /^Create table$/i }).click()

    const createTableResponse = await createTableResponsePromise
    expect([200, 201]).toContain(createTableResponse.status())

    const createdTablePayload = (await createTableResponse.json()) as Record<string, unknown>
    const createdTableId = expectNonEmptyString(createdTablePayload.id, 'Created table id')
    const originalQrCodeUrl = expectNonEmptyString(
      createdTablePayload.qrCodeUrl,
      'Created table qrCodeUrl',
    )

    const createdTableRow = managerPage
      .locator('tbody tr')
      .filter({ hasText: createdTableNumber })
      .first()
    await expect(createdTableRow).toBeVisible()
    await expect(createdTableRow).toContainText('Current QR ready')
    await expect(
      managerPage.getByText(
        new RegExp(
          `${escapeRegex(createdTableNumber)} now appears in the live manager tables workspace with its current QR target`,
          'i',
        ),
      ),
    ).toBeVisible()

    const restoredCustomerState = await restoreAcceptedManagerRolePickerState(browser)
    customerContext = restoredCustomerState.managerContext
    const customerPage = restoredCustomerState.managerPage
    const customerCollectors = attachOwnerRuntimeCollectors(customerPage, {
      trackUnauthorizedResponses: true,
    })

    await selectRole(customerPage, /CUSTOMER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(customerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('CUSTOMER')

    const activeTableContextResponsePromise = customerPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        responsePathEndsWith(response.url(), `/v1/tables/${createdTableId}/context`),
      { timeout: 20_000 },
    )

    await customerPage.goto(`/table/${createdTableId}`)
    await expect.poll(() => new URL(customerPage.url()).pathname).toBe(`/table/${createdTableId}`)

    const activeTableContextResponse = await activeTableContextResponsePromise
    expectReadOk(activeTableContextResponse, 'Customer table context while table is active')
    await expect(customerPage.getByRole('button', { name: /Start Shared Session/i })).toBeVisible({
      timeout: 20_000,
    })

    const updateStatusResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        responsePathEndsWith(response.url(), MANAGER_TABLE_ENDPOINTS.tableStatus(createdTableId)),
      { timeout: 20_000 },
    )

    await createdTableRow.getByRole('button', { name: /^Edit$/i }).click()

    const editTableDialog = managerPage.getByRole('dialog', {
      name: new RegExp(`Edit ${escapeRegex(createdTableNumber)}`, 'i'),
    })
    await expect(editTableDialog).toBeVisible()
    await editTableDialog.getByRole('radio', { name: /Inactive/i }).click()
    const saveTableButton = editTableDialog.getByRole('button', { name: /^Save table$/i })
    await saveTableButton.scrollIntoViewIfNeeded()
    await saveTableButton.dispatchEvent('click')

    const updateStatusResponse = await updateStatusResponsePromise
    expectReadOk(updateStatusResponse, 'Manager table deactivation')

    const updatedStatusPayload =
      (await updateStatusResponse.json()) as UpdateManagerTableStatusResponse
    expect(updatedStatusPayload.isActive).toBe(false)

    await expect(createdTableRow).toContainText(/Inactive/i)
    await expect(
      managerPage.getByText(
        new RegExp(
          `${escapeRegex(createdTableNumber)} now reflects the latest manager table metadata and status from menu-service`,
          'i',
        ),
      ),
    ).toBeVisible()

    const inactiveTableContextResponsePromise = customerPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        responsePathEndsWith(response.url(), `/v1/tables/${createdTableId}/context`),
      { timeout: 20_000 },
    )

    await customerPage.goto(`/table/${createdTableId}`)

    const inactiveTableContextResponse = await inactiveTableContextResponsePromise
    expect(inactiveTableContextResponse.status()).toBe(404)
    await expect(customerPage.getByRole('button', { name: /^Retry$/i })).toBeVisible({
      timeout: 20_000,
    })
    await expect(customerPage.getByText(/table not found|could not be loaded/i)).toBeVisible()
    removeMatchingEntries(
      customerCollectors.consoleErrors,
      /Failed to load resource: the server responded with a status of 404 \(Not Found\)/i,
    )

    const regenerateQrResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        responsePathEndsWith(response.url(), MANAGER_TABLE_ENDPOINTS.regenerateQr(createdTableId)),
      { timeout: 20_000 },
    )

    await createdTableRow
      .getByRole('button', {
        name: new RegExp(`Open QR actions for ${escapeRegex(createdTableNumber)}`, 'i'),
      })
      .click()
    await managerPage.getByRole('menuitem', { name: /^Regenerate QR$/i }).click()

    const regenerateQrDialog = managerPage.getByRole('dialog', {
      name: new RegExp(`Regenerate QR for ${escapeRegex(createdTableNumber)}\?`, 'i'),
    })
    await expect(regenerateQrDialog).toBeVisible()
    await expect(
      regenerateQrDialog.getByText(/old printed codes should be treated as obsolete/i),
    ).toBeVisible()
    await regenerateQrDialog.getByRole('button', { name: /^Regenerate QR$/i }).click()

    const regenerateQrResponse = await regenerateQrResponsePromise
    expectReadOk(regenerateQrResponse, 'Manager table QR regeneration')

    const regeneratedQrPayload =
      (await regenerateQrResponse.json()) as RegenerateManagerTableQrResponse
    const regeneratedQrCodeUrl = expectNonEmptyString(
      regeneratedQrPayload.qrCodeUrl,
      'Regenerated table qrCodeUrl',
    )

    expect(regeneratedQrCodeUrl).not.toBe(originalQrCodeUrl)
    await expect(createdTableRow).toContainText('Replace printed QR')
    await expect(
      managerPage.getByText(
        new RegExp(
          `${escapeRegex(createdTableNumber)} now has a new QR target\. Replace any physical print that still shows the old code before relying on the new identity`,
          'i',
        ),
      ),
    ).toBeVisible()

    removeMatchingEntries(
      managerCollectors.consoleErrors,
      /WebSocket connection to 'ws:\/\/api\.cauppo\.localhost\/v1\/ws' failed: HTTP Authentication failed; no valid credentials available/i,
    )
    removeMatchingEntries(
      customerCollectors.consoleErrors,
      /WebSocket connection to 'ws:\/\/api\.cauppo\.localhost\/v1\/ws' failed: HTTP Authentication failed; no valid credentials available/i,
    )

    assertNoOwnerRuntimeFailures(managerCollectors, { trackUnauthorizedResponses: true })
    assertNoOwnerRuntimeFailures(customerCollectors, { trackUnauthorizedResponses: true })

    await customerContext.close().catch(() => {})
    customerContext = null
  } finally {
    if (customerContext) {
      await customerContext.close().catch(() => {})
    }

    await managerContext.close().catch(() => {})
  }
})
