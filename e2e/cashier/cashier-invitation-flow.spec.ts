import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import { ensureAcceptedManagerRolePickerState } from '../manager/accepted-manager-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import {
  ensureAcceptedCashierRolePickerState,
  restoreAcceptedCashierRolePickerState,
  selectCashierRole,
} from './accepted-cashier-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 180_000 })

test('manager invitation continuation lands cashier on the authoritative workspace', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(180_000)

  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)
  await ensureAcceptedCashierRolePickerState(browser)

  const { cashierContext, cashierPage } = await restoreAcceptedCashierRolePickerState(browser)

  try {
    await selectCashierRole(cashierPage)
    const cashierSession = await readStoredAuthSession(cashierPage)

    await expect(cashierPage).toHaveURL(/\/cashier(?:\/|$)/, { timeout: 20_000 })
    expect(cashierSession.activeRole?.selectedRole.role).toBe('CASHIER')
  } finally {
    await cashierContext.close().catch(() => {})
  }
})
