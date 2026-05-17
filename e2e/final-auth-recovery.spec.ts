import { test } from '@playwright/test'

import {
  completeAppOwnedLogin,
  completePasswordResetThroughBrowser,
  expectCustomerSessionReady,
  finalAuthNewPassword,
  finalAuthPassword,
  registerCustomerThroughBrowser,
  triggerRecoveryEmail,
  uniqueFinalAuthEmail,
  waitForMailpitResetUrl,
} from './final-auth-proof'

test.setTimeout(180_000)

test('final auth recovery: Mailpit-captured reset email completes password reset and returns to login', async ({
  page,
}) => {
  const credentials = {
    email: uniqueFinalAuthEmail('recovery'),
    password: finalAuthPassword,
  }

  await registerCustomerThroughBrowser(page, credentials)
  await triggerRecoveryEmail(page, credentials.email)

  const recovery = await waitForMailpitResetUrl(credentials.email)

  await completePasswordResetThroughBrowser(page, recovery.resetUrl)
  await completeAppOwnedLogin(page, {
    email: credentials.email,
    password: finalAuthNewPassword,
  })
  await expectCustomerSessionReady(page)
})
