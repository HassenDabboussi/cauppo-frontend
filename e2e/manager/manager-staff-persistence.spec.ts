import { type Page, type Response, expect, test as base } from '@playwright/test'

import type {
  ManagerStaffListResponse,
  ManagerStaffMember,
  ManagerStaffUpdateResponse,
} from '../../contracts/rest/manager-staff.contract'
import { MANAGER_STAFF_ENDPOINTS } from '../../contracts/rest/manager-staff.contract'
import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
} from '../owner-auth'
import {
  createSprint32AcceptedManagerSession,
  ensureSprint32AcceptedManagerRolePickerState,
} from './sprint32-manager-proof'
import { readSprint24AcceptedWaiterMetadata } from '../waiter/remediation/sprint24-waiter-proof-state'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return new URL(url).pathname.endsWith(endpoint)
}

async function waitForManagerStaffList(page: Page) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      responsePathEndsWith(response.url(), MANAGER_STAFF_ENDPOINTS.collection),
    { timeout: 20_000 },
  )
}

function expectReadOk(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)
}

async function readManagerStaffWorkspace(
  apiContext: Awaited<ReturnType<typeof createSprint32AcceptedManagerSession>>['apiContext'],
) {
  const response = await apiContext.get(`/api${MANAGER_STAFF_ENDPOINTS.collection}`)
  expectReadOk(response, 'Manager staff list')

  return (await response.json()) as ManagerStaffListResponse
}

function findMutableStaffMember(
  workspace: ManagerStaffListResponse,
  preferredEmail?: string,
): ManagerStaffMember {
  const mutableMembers = workspace.staff.filter(
    (member) => Boolean(member.userId) && member.status !== 'PENDING',
  )
  const preferredMember =
    typeof preferredEmail === 'string' && preferredEmail.length > 0
      ? mutableMembers.find((member) => member.email === preferredEmail)
      : null

  expect(
    preferredMember ?? mutableMembers[0],
    `Expected at least one assignment-backed staff row in the manager staff workspace${preferredEmail ? `, preferably for ${preferredEmail}` : ''}.`,
  ).toBeTruthy()

  return (preferredMember ?? mutableMembers[0]) as ManagerStaffMember
}

test('Sprint 32 Task 13.10: manager staff edits persist after reload on the real stack', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  const waiterMetadata = readSprint24AcceptedWaiterMetadata()
  expect(waiterMetadata?.restaurantId).toBeTruthy()
  expect(waiterMetadata?.restaurantName).toBeTruthy()
  expect(waiterMetadata?.waiterEmail).toBeTruthy()

  await ensureSprint32AcceptedManagerRolePickerState(browser, page, workerStorageState, {
    restaurantId: waiterMetadata?.restaurantId ?? '',
    restaurantName: waiterMetadata?.restaurantName ?? '',
  })

  const manager = await createSprint32AcceptedManagerSession(browser)
  const collectors = attachOwnerRuntimeCollectors(manager.page, {
    trackUnauthorizedResponses: true,
  })

  const initialWorkspace = await readManagerStaffWorkspace(manager.apiContext)
  const targetMember = findMutableStaffMember(
    initialWorkspace,
    waiterMetadata?.waiterEmail ?? '',
  )
  const originalName = targetMember.name
  const updatedName = `${originalName} Sprint32 ${Date.now().toString().slice(-4)}`

  try {
    await test.step('edit the waiter roster row from the manager staff workspace', async () => {
      const staffListResponsePromise = waitForManagerStaffList(manager.page)

      await manager.page.goto('/manager/staff')
      await expect.poll(() => new URL(manager.page.url()).pathname).toBe('/manager/staff')
      await expect(manager.page.getByRole('heading', { name: 'Staff', exact: true })).toBeVisible()

      const staffListResponse = await staffListResponsePromise
      expectReadOk(staffListResponse, 'Manager staff route workspace read')

      await expect(manager.page.getByText(targetMember.email, { exact: true })).toBeVisible()
      await manager.page
        .getByRole('button', { name: `Edit ${originalName}` })
        .click()

      const dialog = manager.page.getByRole('dialog')
      await expect(dialog.getByRole('heading', { name: 'Edit staff member', exact: true })).toBeVisible()

      const updateResponsePromise = manager.page.waitForResponse(
        (response) =>
          response.request().method() === 'PUT' &&
          responsePathEndsWith(response.url(), MANAGER_STAFF_ENDPOINTS.byId(targetMember.id)),
        { timeout: 20_000 },
      )

      await dialog.getByLabel('Staff name').fill(updatedName)
      await dialog.getByRole('button', { name: 'Save changes', exact: true }).click()

      const updateResponse = await updateResponsePromise
      expectReadOk(updateResponse, 'Manager staff update')

      const updateBody = (await updateResponse.json()) as ManagerStaffUpdateResponse
      expect(updateBody).toEqual(
        expect.objectContaining({
          email: targetMember.email,
          id: targetMember.id,
          name: updatedName,
          role: targetMember.role,
        }),
      )

      await expect(manager.page.getByText('Staff member updated', { exact: true })).toBeVisible()
      await expect(manager.page.getByText(updatedName, { exact: true })).toBeVisible()
    })

    await test.step('reload the manager staff workspace and prove the updated name persists', async () => {
      const reloadResponsePromise = waitForManagerStaffList(manager.page)
      await manager.page.reload()

      const reloadResponse = await reloadResponsePromise
      expectReadOk(reloadResponse, 'Manager staff route workspace reload')

      await expect(manager.page.getByText(updatedName, { exact: true })).toBeVisible()
      await expect(manager.page.getByText(targetMember.email, { exact: true })).toBeVisible()

      const refreshedWorkspace = await readManagerStaffWorkspace(manager.apiContext)
      const refreshedMember = findMutableStaffMember(
        refreshedWorkspace,
        targetMember.email,
      )

      expect(refreshedMember.name).toBe(updatedName)
      expect(refreshedMember.role).toBe(targetMember.role)
    })

    assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
  } finally {
    const latestWorkspace = await readManagerStaffWorkspace(manager.apiContext)
    const latestMember = findMutableStaffMember(
      latestWorkspace,
      targetMember.email,
    )

    if (latestMember.name !== originalName) {
      const revertResponse = await manager.apiContext.put(
        `/api${MANAGER_STAFF_ENDPOINTS.byId(latestMember.id)}`,
        {
          data: {
            name: originalName,
            role: latestMember.role,
          },
        },
      )

      expectReadOk(revertResponse, 'Manager staff update revert')
    }

    await manager.apiContext.dispose().catch(() => {})
    await manager.context.close().catch(() => {})
  }
})
