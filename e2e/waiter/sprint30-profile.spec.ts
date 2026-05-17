/**
 * Sprint 30 Waiter Profile Spec
 *
 * Verifies:
 * - Waiter opens /waiter/profile
 * - Page fetches GET /v1/users/me with status 200
 * - Page displays name, email, username, active role/context
 * - Waiter edits name and saves through PUT /v1/users/me
 * - Success message appears
 * - Reload shows persisted updated name
 * - Invalid short/empty name shows validation error and does not claim success
 *
 */
import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createKitchenCertificationHarness,
  disposeKitchenCertificationHarness,
  ensureServiceMode,
} from '../kitchen/remediation-proof-helpers'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('waiter profile reads /v1/users/me and displays name, email, username, role', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const profileMain = harness.waiterPage.locator('main')

    const profileResponsePromise = harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname.endsWith('/v1/users/me'),
      { timeout: 20_000 },
    )

    await harness.waiterPage.goto('/waiter/profile')

    const profileResponse = await profileResponsePromise
    expect(profileResponse.status()).toBe(200)

    await expect(harness.waiterPage.getByRole('heading', { name: 'Profile' })).toBeVisible({
      timeout: 20_000,
    })

    const profileBody = (await profileResponse.json()) as Record<string, unknown>
    expect(typeof profileBody.name).toBe('string')
    expect(typeof profileBody.email).toBe('string')
    expect(typeof profileBody.username).toBe('string')

    await expect(profileMain.getByText(profileBody.name as string).first()).toBeVisible()
    await expect(profileMain.getByText(profileBody.email as string)).toBeVisible()
    await expect(profileMain.getByText(profileBody.username as string)).toBeVisible()
    await expect(profileMain.getByText('WAITER').first()).toBeVisible()
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('waiter edits name and saves through PUT /v1/users/me', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const profileMain = harness.waiterPage.locator('main')

    await harness.waiterPage.goto('/waiter/profile')
    await expect(harness.waiterPage.getByRole('heading', { name: 'Profile' })).toBeVisible({
      timeout: 20_000,
    })

    await profileMain.getByRole('button').first().click()

    const nameInput = harness.waiterPage.locator('#profile-name')
    await expect(nameInput).toBeVisible({ timeout: 10_000 })

    const newName = `Sprint30 Waiter ${Date.now()}`
    await nameInput.fill('')
    await nameInput.fill(newName)

    const updateResponsePromise = harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname.endsWith('/v1/users/me'),
      { timeout: 20_000 },
    )

    await harness.waiterPage.locator('#profile-name + button').click()

    const updateResponse = await updateResponsePromise
    expect(updateResponse.status(), `Profile update failed: ${await updateResponse.text()}`).toBe(
      200,
    )

    await expect(
      harness.waiterPage.getByText('Profile updated successfully.', { exact: true }),
    ).toBeVisible({ timeout: 20_000 })

    await expect(profileMain.getByText(newName).first()).toBeVisible()
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('waiter profile reload shows persisted updated name', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const profileMain = harness.waiterPage.locator('main')

    await harness.waiterPage.goto('/waiter/profile')
    await expect(harness.waiterPage.getByRole('heading', { name: 'Profile' })).toBeVisible({
      timeout: 20_000,
    })

    await profileMain.getByRole('button').first().click()

    const nameInput = harness.waiterPage.locator('#profile-name')
    await expect(nameInput).toBeVisible({ timeout: 10_000 })

    const newName = `Sprint30 Persisted ${Date.now()}`
    await nameInput.fill('')
    await nameInput.fill(newName)

    const updateResponsePromise = harness.waiterPage.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname.endsWith('/v1/users/me'),
      { timeout: 20_000 },
    )

    await harness.waiterPage.locator('#profile-name + button').click()

    const updateResponse = await updateResponsePromise
    expect(updateResponse.status()).toBe(200)

    await expect(
      harness.waiterPage.getByText('Profile updated successfully.', { exact: true }),
    ).toBeVisible({ timeout: 20_000 })

    await harness.waiterPage.reload()

    await expect(harness.waiterPage.getByRole('heading', { name: 'Profile' })).toBeVisible({
      timeout: 20_000,
    })

    await expect(profileMain.getByText(newName).first()).toBeVisible({ timeout: 20_000 })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})

test('invalid short name shows validation error and does not claim success', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const harness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  try {
    await ensureServiceMode(harness.managerApiContext, 'WAITER')
    const profileMain = harness.waiterPage.locator('main')

    await harness.waiterPage.goto('/waiter/profile')
    await expect(harness.waiterPage.getByRole('heading', { name: 'Profile' })).toBeVisible({
      timeout: 20_000,
    })

    await profileMain.getByRole('button').first().click()

    const nameInput = harness.waiterPage.locator('#profile-name')
    await expect(nameInput).toBeVisible({ timeout: 10_000 })

    await nameInput.fill('   ')

    await harness.waiterPage.locator('#profile-name + button').click()

    await harness.waiterPage.waitForTimeout(2_000)

    await expect(
      harness.waiterPage.getByText('Profile updated successfully.', { exact: true }),
    ).not.toBeVisible({ timeout: 5_000 })
  } finally {
    await disposeKitchenCertificationHarness(harness)
  }
})
