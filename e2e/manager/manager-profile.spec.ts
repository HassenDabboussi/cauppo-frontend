import { expect, test as base } from '@playwright/test'

import { assertNoOwnerRuntimeFailures, attachOwnerRuntimeCollectors, createOwnerStorageStateFixtures } from '../owner-auth'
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

test('Sprint 32 Task 14: manager profile reads and persists through the universal profile contract', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  const waiterMetadata = readSprint24AcceptedWaiterMetadata()
  expect(waiterMetadata?.restaurantId).toBeTruthy()
  expect(waiterMetadata?.restaurantName).toBeTruthy()

  await ensureSprint32AcceptedManagerRolePickerState(browser, page, workerStorageState, {
    restaurantId: waiterMetadata?.restaurantId ?? '',
    restaurantName: waiterMetadata?.restaurantName ?? '',
  })

  const manager = await createSprint32AcceptedManagerSession(browser)
  const collectors = attachOwnerRuntimeCollectors(manager.page, {
    trackUnauthorizedResponses: true,
  })

  let originalName = ''
  const updatedName = `Sprint32 Manager ${Date.now().toString().slice(-6)}`

  try {
    await test.step('open the manager profile route and read the universal profile payload', async () => {
      const profileMain = manager.page.locator('main')
      const profileResponsePromise = manager.page.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          responsePathEndsWith(response.url(), '/v1/users/me'),
        { timeout: 20_000 },
      )

      await manager.page.goto('/manager/profile')
      await expect.poll(() => new URL(manager.page.url()).pathname).toBe('/manager/profile')
      await expect(manager.page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible()
      await expect(manager.page.getByRole('link', { name: 'Profile' })).toBeVisible()
      await expect(manager.page.getByRole('link', { name: 'Settings' })).toBeVisible()

      const profileResponse = await profileResponsePromise
      expect(profileResponse.status()).toBe(200)

      const profileBody = (await profileResponse.json()) as {
        email: string
        name: string
        roles: Array<{ contextName: string | null; role: string }>
        username: string
      }

      originalName = profileBody.name

      await expect(profileMain.getByText(profileBody.name, { exact: true })).toBeVisible()
      await expect(profileMain.getByText(profileBody.email, { exact: true })).toBeVisible()
      await expect(profileMain.getByText(profileBody.username, { exact: true })).toBeVisible()
      await expect(profileMain.getByText('MANAGER').first()).toBeVisible()
      await expect(
        profileMain.getByText(waiterMetadata?.restaurantName ?? profileBody.roles[0]?.contextName ?? ''),
      ).toBeVisible()
    })

    await test.step('edit the manager display name through PUT /v1/users/me', async () => {
      const profileMain = manager.page.locator('main')

      await profileMain.getByRole('button').first().click()

      const nameInput = profileMain.locator('#profile-name')
      await expect(nameInput).toBeVisible({ timeout: 10_000 })
      await nameInput.fill('')
      await nameInput.fill(updatedName)

      const updateResponsePromise = manager.page.waitForResponse(
        (response) =>
          response.request().method() === 'PUT' &&
          responsePathEndsWith(response.url(), '/v1/users/me'),
        { timeout: 20_000 },
      )

      await profileMain.locator('#profile-name + button').click()

      const updateResponse = await updateResponsePromise
      expect(updateResponse.status(), `Manager profile update failed: ${await updateResponse.text()}`).toBe(200)

      await expect(
        profileMain.getByText('Profile updated successfully.', { exact: true }),
      ).toBeVisible({ timeout: 20_000 })
      await expect(profileMain.getByText(updatedName, { exact: true })).toBeVisible()
    })

    await test.step('reload and prove the updated manager name persists', async () => {
      const profileMain = manager.page.locator('main')
      const reloadResponsePromise = manager.page.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          responsePathEndsWith(response.url(), '/v1/users/me'),
        { timeout: 20_000 },
      )

      await manager.page.reload()

      const reloadResponse = await reloadResponsePromise
      expect(reloadResponse.status()).toBe(200)

      await expect(manager.page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible()
      await expect(profileMain.getByText(updatedName, { exact: true })).toBeVisible({
        timeout: 20_000,
      })
    })

    assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
  } finally {
    if (originalName.trim().length > 0) {
      const revertResponse = await manager.apiContext.put('/api/v1/users/me', {
        data: { name: originalName },
      })

      expect(revertResponse.status(), 'Manager profile revert failed').toBe(200)
    }

    await manager.apiContext.dispose().catch(() => {})
    await manager.context.close().catch(() => {})
  }
})
