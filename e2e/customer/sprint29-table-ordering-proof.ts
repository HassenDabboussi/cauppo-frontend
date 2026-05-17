import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  expect,
} from '@playwright/test'

import { completeAppOwnedLogin } from '../final-auth-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import {
  createActiveRoleApiContext,
  createOrderableMenuItem,
  ensureServiceMode,
} from '../kitchen/remediation-proof-helpers'
import {
  createSprint28ManagerSession,
  createSprint28ProofTable,
  disposeSprint28ManagerSession,
  type Sprint28CustomerCredentials,
} from './sprint28-customer-product-proof'

export const sprint29TableOrderingTimeoutMs = 300_000

export type Sprint29CustomerRole = 'primary' | 'secondary' | 'third'

export const resolveSprint29CustomerCredentials = (
  role: Sprint29CustomerRole = 'primary',
): Sprint28CustomerCredentials => {
  const envByRole = {
    primary: {
      email:
        process.env.CAUPPO_SPRINT29_CUSTOMER_EMAIL ??
        process.env.CAUPPO_SPRINT28_CUSTOMER_EMAIL ??
        process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_CUSTOMER_PASSWORD ??
        process.env.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
        process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
        '',
    },
    secondary: {
      email:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL ??
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_PASSWORD ??
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
        '',
    },
    third: {
      email: process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL ?? '',
      password: process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_PASSWORD ?? '',
    },
  } satisfies Record<Sprint29CustomerRole, Sprint28CustomerCredentials>

  const credentials = envByRole[role]

  expect(
    credentials.email,
    `Sprint 29 ${role} customer email must come from Phase A readiness.`,
  ).toBeTruthy()
  expect(
    credentials.password,
    `Sprint 29 ${role} customer password must come from Phase A readiness.`,
  ).toBeTruthy()

  return credentials
}

export const createSprint29CustomerSession = async (
  browser: Browser,
  role: Sprint29CustomerRole = 'primary',
): Promise<{
  apiContext: APIRequestContext
  context: BrowserContext
  page: Page
}> => {
  const credentials = resolveSprint29CustomerCredentials(role)
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()

  await completeAppOwnedLogin(page, credentials)
  await expect.poll(async () => new URL(page.url()).pathname, { timeout: 60_000 }).toBe('/scanner')

  const session = await readStoredAuthSession(page)

  expect(session.user?.email).toBe(credentials.email)
  expect(session.roles.map((storedRole) => storedRole.role)).toEqual(['CUSTOMER'])
  expect(session.activeRole?.selectedRole.role).toBe('CUSTOMER')

  return {
    apiContext: await createActiveRoleApiContext(page),
    context,
    page,
  }
}

export const createSprint29ApiOnlyCustomerSession = async (
  browser: Browser,
  role: Sprint29CustomerRole = 'primary',
) => {
  const session = await createSprint29CustomerSession(browser, role)
  const storedSession = await readStoredAuthSession(session.page)

  return {
    ...session,
    storedSession,
  }
}

export const disposeSprint29CustomerSession = async (session: {
  apiContext?: APIRequestContext
  context: BrowserContext
}) => {
  await session.apiContext?.dispose().catch(() => {})
  await session.context.close().catch(() => {})
}

export const createSprint29TableFixture = async (browser: Browser, label: string) => {
  const manager = await createSprint28ManagerSession(browser)

  await ensureServiceMode(manager.apiContext, 'WAITER')

  const table = await createSprint28ProofTable(manager.apiContext, label)
  const menuItem = await createOrderableMenuItem(manager.apiContext)

  return {
    manager,
    menuItem,
    table,
  }
}

export const disposeSprint29TableFixture = async (
  fixture: Awaited<ReturnType<typeof createSprint29TableFixture>>,
) => {
  await disposeSprint28ManagerSession(fixture.manager)
}
