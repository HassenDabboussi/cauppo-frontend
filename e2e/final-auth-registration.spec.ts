import { expect, test } from '@playwright/test'

import {
  expectCustomerSessionReady,
  finalAuthPassword,
  registerCustomerThroughBrowser,
  completeAppOwnedLogin,
  uniqueFinalAuthEmail,
} from './final-auth-proof'

test.setTimeout(180_000)

test('final auth registration: two-step self-registration ends at login with CUSTOMER ready for next session', async ({
  page,
}) => {
  const credentials = {
    email: uniqueFinalAuthEmail('registration'),
    password: finalAuthPassword,
  }

  await registerCustomerThroughBrowser(page, credentials)
  await completeAppOwnedLogin(page, credentials)
  await expectCustomerSessionReady(page)
  await expect(page.getByText('or sign in with email')).toHaveCount(0)
})
