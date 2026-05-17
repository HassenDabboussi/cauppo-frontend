import { test } from '@playwright/test'

import {
  completeAppOwnedLogin,
  expectCustomerSessionReady,
  finalAuthPassword,
  registerCustomerThroughBrowser,
  uniqueFinalAuthEmail,
} from './final-auth-proof'

test.setTimeout(180_000)

test('final auth login: app-owned email and password reaches authoritative post-login outcome', async ({
  page,
}) => {
  const credentials = {
    email: uniqueFinalAuthEmail('login'),
    password: finalAuthPassword,
  }

  await registerCustomerThroughBrowser(page, credentials)
  await completeAppOwnedLogin(page, credentials)
  await expectCustomerSessionReady(page)
})
