import { test } from '@playwright/test'

import {
  completeOwnerRolePickerJourney,
  proveLogoutClearsOwnerSession,
} from './final-auth-proof'

test.setTimeout(180_000)

test('final auth owner: multi-role OWNER user chooses OWNER, lands dashboard, and can fully log out', async ({ page }) => {
  await completeOwnerRolePickerJourney(page)
  await proveLogoutClearsOwnerSession(page)
})