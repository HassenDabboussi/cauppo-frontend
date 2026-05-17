import { expect, test as base } from '@playwright/test'

import {
  clearSprint26AcceptedCashierState,
  readSprint26AcceptedCashierMetadata,
} from '../cashier/sprint26-cashier-proof-state'
import { ensureAcceptedCashierRolePickerState } from '../cashier/accepted-cashier-proof'
import { ensureAcceptedChefRolePickerState } from '../kitchen/accepted-chef-proof'
import {
  clearSprint25AcceptedChefState,
  readSprint25AcceptedChefMetadata,
} from '../kitchen/sprint25-kitchen-proof-state'
import { ensureAcceptedManagerRolePickerState } from '../manager/accepted-manager-proof'
import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  clearSprint24AcceptedWaiterState,
  readSprint24AcceptedWaiterMetadata,
} from '../waiter/remediation/sprint24-waiter-proof-state'
import { ensureAcceptedWaiterRolePickerState } from '../waiter/remediation/accepted-waiter-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

function clearMismatchedStaffArtifacts(managerRestaurantId: string) {
  const waiterMetadata = readSprint24AcceptedWaiterMetadata()
  if (waiterMetadata && waiterMetadata.restaurantId !== managerRestaurantId) {
    clearSprint24AcceptedWaiterState()
  }

  const chefMetadata = readSprint25AcceptedChefMetadata()
  if (chefMetadata && chefMetadata.restaurantId !== managerRestaurantId) {
    clearSprint25AcceptedChefState()
  }

  const cashierMetadata = readSprint26AcceptedCashierMetadata()
  if (cashierMetadata && cashierMetadata.restaurantId !== managerRestaurantId) {
    clearSprint26AcceptedCashierState()
  }
}

test('sprint 27 canonical staff proof-state reuses one accepted actor per role', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const acceptedManager = await ensureAcceptedManagerRolePickerState(
    browser,
    page,
    workerStorageState,
  )

  expect(acceptedManager.restaurantId).toBeTruthy()
  clearMismatchedStaffArtifacts(acceptedManager.restaurantId)

  const acceptedWaiter = await ensureAcceptedWaiterRolePickerState(
    browser,
    page,
    workerStorageState,
  )
  const acceptedChef = await ensureAcceptedChefRolePickerState(browser)
  const acceptedCashier = await ensureAcceptedCashierRolePickerState(browser)

  expect(acceptedWaiter.restaurantId).toBe(acceptedManager.restaurantId)
  expect(acceptedChef.restaurantId).toBe(acceptedManager.restaurantId)
  expect(acceptedCashier.restaurantId).toBe(acceptedManager.restaurantId)
})
