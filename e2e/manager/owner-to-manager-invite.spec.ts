import { Buffer } from 'node:buffer'

import { type Page, expect, test as base } from '@playwright/test'

import { OWNER_ENDPOINTS } from '../../contracts/rest/owner.contract'
import {
  createOwnerStorageStateFixtures,
} from '../owner-auth'
import { playwrightHarnessEnv } from '../test-env.js'
import {
  provisionAcceptedManagerRolePickerState,
  signInAcceptedManager,
  waitForAcceptedManagerRolePicker,
} from './accepted-manager-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

test('Sprint 23 Task 15.1: brand-new invited manager onboarding stays in invitation flow, lands on role-picker, and cannot be reused', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  const { invitationUrl, inviteFixture, token } = await provisionAcceptedManagerRolePickerState(
    browser,
    page,
    workerStorageState,
  )

  const laterContext = await browser.newContext({ serviceWorkers: 'block' })
  const laterPage = await laterContext.newPage()

  try {
    await laterPage.goto(invitationUrl)
    await expect(
      laterPage.getByText(/no longer in a state that can grant manager access|already been used/i),
    ).toBeVisible()
    await expect(
      laterPage.getByRole('button', { name: /accept(?: manager)? invitation/i }),
    ).toHaveCount(0)

    await laterPage.goto(`${playwrightHarnessEnv.baseURL}/login`)
    await signInAcceptedManager(laterPage, inviteFixture)
    await waitForAcceptedManagerRolePicker(laterPage)
    await expect.poll(() => new URL(laterPage.url()).pathname).toBe('/role-picker')
    await expect(laterPage.locator(`a[href$="/invitation/${token}/accept"]`)).toHaveCount(0)
  } finally {
    await laterContext.close().catch(() => {})
  }
})