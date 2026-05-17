import { execFileSync } from 'node:child_process'
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { type Browser, type BrowserContext, type Page, expect } from '@playwright/test'

import { MANAGER_STAFF_ENDPOINTS } from '../../contracts/rest/manager-staff.contract'
import { readStoredAuthSession, waitForApiResponse } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from '../manager/sprint23-manager-proof-state'
import {
  persistSprint26AcceptedCashierState,
  readSprint26AcceptedCashierMetadata,
  sprint26AcceptedCashierStorageStatePath,
  type Sprint26AcceptedCashierMetadata,
} from './sprint26-cashier-proof-state'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const approvedEnvFilePath = path.resolve(repoRoot, 'envs', '.env.test')

export type CashierInviteFixture = {
  email: string
  firstName: string
  lastName: string
  name: string
  password: string
}

export type AcceptedCashierProvisioning = {
  invitationUrl: string
  inviteFixture: CashierInviteFixture
  metadata: Sprint26AcceptedCashierMetadata
  token: string
}

const mailpitHeaders = {
  Authorization: `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`,
}

function buildCashierInviteFixture(): CashierInviteFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const firstName = 'Sprint26'
  const lastName = `Cashier${uniqueSuffix}`

  return {
    email: `sprint26-manager-cashier-${uniqueSuffix}@test.local`,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    password: 'Task10Cashier123!',
  }
}

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return new URL(url).pathname.endsWith(endpoint)
}

function isManagerStaffCreateResponse(url: string, method: string): boolean {
  return method === 'POST' && responsePathEndsWith(url, MANAGER_STAFF_ENDPOINTS.collection)
}

function extractInvitationUrl(message: Record<string, unknown>) {
  const bodyText = [message.Text, message.HTML, message.Snippet]
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .join('\n')

  return bodyText.match(/https?:\/\/[^\s"'<>]+\/invitation\/[a-zA-Z0-9-]+/)?.[0] ?? null
}

function readEnvValue(name: string) {
  const envFile = fs.readFileSync(approvedEnvFilePath, 'utf8')
  const line = envFile.split(/\r?\n/).find((candidate) => candidate.trim().startsWith(`${name}=`))

  return line?.slice(line.indexOf('=') + 1).trim() ?? null
}

function clearAuthRateLimitState() {
  const redisPassword = readEnvValue('REDIS_PASSWORD')

  if (!redisPassword) {
    return
  }

  execFileSync(
    'docker',
    [
      'compose',
      '--env-file',
      'envs/.env.test',
      'exec',
      '-e',
      `REDISCLI_AUTH=${redisPassword}`,
      '-T',
      'redis',
      'sh',
      '-lc',
      'keys=$(redis-cli -n 1 --scan --pattern \'auth:ratelimit:*\'); if [ -n "$keys" ]; then printf \'%s\n\' "$keys" | xargs redis-cli -n 1 del >/dev/null; fi',
    ],
    {
      cwd: repoRoot,
      stdio: 'pipe',
      env: {
        ...process.env,
        REDISCLI_AUTH: redisPassword,
      },
    },
  )
}

async function waitForMailpitInvitation(email: string) {
  let matchedMessageId: string | null = null
  let matchedInvitationUrl: string | null = null

  await expect
    .poll(
      async () => {
        const messagesResponse = await fetch('http://127.0.0.1:8025/api/v1/messages', {
          headers: mailpitHeaders,
        })

        if (!messagesResponse.ok) {
          return null
        }

        const messagesBody = (await messagesResponse.json()) as {
          messages?: Array<Record<string, unknown>>
        }

        const matchingMessage =
          messagesBody.messages
            ?.filter((message) => {
              const recipients = Array.isArray(message.To) ? message.To : []

              return recipients.some(
                (recipient) =>
                  typeof recipient === 'object' &&
                  recipient !== null &&
                  'Address' in recipient &&
                  recipient.Address === email,
              )
            })
            .sort((left, right) => {
              const leftCreatedAt = Date.parse(
                String(left.Created ?? left.created ?? left.Date ?? left.date ?? ''),
              )
              const rightCreatedAt = Date.parse(
                String(right.Created ?? right.created ?? right.Date ?? right.date ?? ''),
              )

              return (
                (Number.isFinite(rightCreatedAt) ? rightCreatedAt : 0) -
                (Number.isFinite(leftCreatedAt) ? leftCreatedAt : 0)
              )
            })[0] ?? null

        if (!matchingMessage || typeof matchingMessage.ID !== 'string') {
          return null
        }

        const messageResponse = await fetch(
          `http://127.0.0.1:8025/api/v1/message/${encodeURIComponent(matchingMessage.ID)}`,
          { headers: mailpitHeaders },
        )

        if (!messageResponse.ok) {
          return null
        }

        const messageBody = (await messageResponse.json()) as Record<string, unknown>
        const invitationUrl = extractInvitationUrl(messageBody)

        if (!invitationUrl) {
          return null
        }

        matchedMessageId = matchingMessage.ID
        matchedInvitationUrl = invitationUrl

        return invitationUrl
      },
      { timeout: 60_000 },
    )
    .not.toBeNull()

  if (!matchedMessageId || !matchedInvitationUrl) {
    throw new Error(`Mailpit did not capture an invitation URL for ${email}.`)
  }

  return {
    invitationUrl: matchedInvitationUrl,
    messageId: matchedMessageId,
    token: matchedInvitationUrl.split('/invitation/')[1] ?? '',
  }
}

async function selectRole(page: Page, roleName: RegExp) {
  const roleOption = page.getByRole('radio', { name: roleName }).first()
  const roleCard = page.locator('label').filter({ has: roleOption }).first()
  const continueButton = page.getByRole('button', { name: /^continue$/i }).first()

  await expect(roleCard).toBeVisible()
  await roleCard.click()
  await expect(roleOption).toHaveAttribute('aria-checked', 'true')
  await continueButton.click()
}

async function completeInvitationRegistration(
  page: Page,
  inviteFixture: CashierInviteFixture,
  token: string,
) {
  await expect(page).toHaveURL(/\/register$/)
  await expect(page.getByText(/Invitation continuation/i)).toBeVisible()

  await page.getByLabel(/First name/i).fill(inviteFixture.firstName)
  await page.getByLabel(/Last name/i).fill(inviteFixture.lastName)
  await page.getByLabel(/Email/i).fill(inviteFixture.email)
  await page.getByLabel(/^Password/i).fill(inviteFixture.password)
  await page.getByLabel(/Confirm password/i).fill(inviteFixture.password)
  await page.getByRole('checkbox', { name: /terms of service/i }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Create account', exact: true }).waitFor()

  let registerResponse = null

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const registerResponsePromise = waitForApiResponse(page, 'POST', /\/v1\/auth\/register$/)

    await page.getByRole('button', { name: 'Create account', exact: true }).click()

    registerResponse = await registerResponsePromise

    if (registerResponse.status() === 201) {
      break
    }

    if (registerResponse.status() !== 429 || attempt === 2) {
      break
    }

    const retryAfterHeader = await registerResponse.headerValue('retry-after')
    const retryAfterSeconds = Number.parseInt(retryAfterHeader ?? '', 10)
    const retryDelayMs = Number.isFinite(retryAfterSeconds)
      ? Math.max(retryAfterSeconds, 1) * 1000
      : (attempt + 1) * 5_000

    await page.waitForTimeout(retryDelayMs)
  }

  expect(
    registerResponse?.status(),
    `Cashier invitation registration failed at ${registerResponse?.url() ?? 'unknown endpoint'}`,
  ).toBe(201)

  await expect.poll(() => new URL(page.url()).pathname, { timeout: 60_000 }).not.toBe('/register')

  await expect(page).toHaveURL(new RegExp(`/invitation/${encodeURIComponent(token)}$`), {
    timeout: 60_000,
  })
}

async function waitForAcceptedCashierRoles(page: Page) {
  let settledSession: {
    activeRole: string | null
    roles: string[]
  } | null = null

  await expect
    .poll(
      async () => {
        try {
          const storedSession = await readStoredAuthSession(page)
          settledSession = {
            activeRole: storedSession.activeRole?.selectedRole.role ?? null,
            roles: storedSession.roles.map((role) => role.role).sort(),
          }
          return settledSession.roles
        } catch {
          settledSession = null
          return null
        }
      },
      { timeout: 20_000 },
    )
    .toEqual(['CASHIER', 'CUSTOMER'])

  if (!settledSession) {
    throw new Error('Accepted cashier roles never settled into the expected dual-role state.')
  }

  return settledSession
}

async function waitForAcceptedCashierRolePicker(page: Page) {
  const acceptedPageContinueButton = page.getByRole('button', {
    name: /Continue|Resolving access/i,
  })
  const rolePickerHeading = page.getByRole('heading', { name: /Choose your workspace/i })

  await expect
    .poll(
      async () => {
        if (/\/role-picker$/.test(new URL(page.url()).pathname)) {
          return 'role-picker'
        }

        return (await acceptedPageContinueButton.isVisible().catch(() => false)) ? 'continue' : null
      },
      { timeout: 20_000 },
    )
    .toBeTruthy()

  if (!/\/role-picker$/.test(new URL(page.url()).pathname)) {
    await expect(acceptedPageContinueButton).toBeEnabled({ timeout: 10_000 })
    await Promise.all([page.waitForURL(/\/role-picker$/), acceptedPageContinueButton.click()])
  }

  const storedSession = await waitForAcceptedCashierRoles(page)
  await expect(page).toHaveURL(/\/role-picker$/)
  await expect(rolePickerHeading).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('CUSTOMER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('CASHIER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible({
    timeout: 20_000,
  })
  expect(storedSession.activeRole).toBeNull()
}

async function restoreAcceptedManagerRolePickerState(browser: Browser) {
  const deadline = Date.now() + 180_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const managerMetadata = readSprint23AcceptedManagerMetadata()

    if (!managerMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const managerContext = await browser.newContext({
      storageState: sprint23AcceptedManagerStorageStatePath,
    })
    const managerPage = await managerContext.newPage()

    try {
      await managerPage.goto('/role-picker')
      await expect(managerPage).toHaveURL(/\/role-picker$/)
      await expect(managerPage.getByRole('radio', { name: /CUSTOMER/i })).toBeVisible({
        timeout: 20_000,
      })
      await expect(managerPage.getByRole('radio', { name: /MANAGER/i })).toBeVisible({
        timeout: 20_000,
      })

      const managerSession = await readStoredAuthSession(managerPage)

      if (managerSession.user?.email !== managerMetadata.managerEmail) {
        throw new Error(
          `Accepted manager state belongs to ${managerSession.user?.email ?? 'unknown'} instead of ${managerMetadata.managerEmail}.`,
        )
      }

      if (managerSession.activeRole !== null) {
        throw new Error(
          'Accepted manager handoff should still be at role-picker without an active role.',
        )
      }

      return {
        managerContext,
        managerPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await managerContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Sprint 23 accepted manager role-picker state could not be restored within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

export async function provisionAcceptedCashierRolePickerState(
  browser: Browser,
): Promise<AcceptedCashierProvisioning> {
  const inviteFixture = buildCashierInviteFixture()
  const { managerContext, managerPage } = await restoreAcceptedManagerRolePickerState(browser)

  try {
    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')

    await managerPage.goto('/manager/staff')
    await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/staff')
    await expect(managerPage.getByRole('heading', { name: 'Staff', exact: true })).toBeVisible()

    const managerSession = await readStoredAuthSession(managerPage)
    if (!managerSession.activeRole) {
      throw new Error(
        'Manager active-role session was not established before the cashier invitation proof.',
      )
    }

    await managerPage.getByRole('button', { name: 'Invite staff' }).click()
    const inviteDialog = managerPage.getByRole('dialog')
    await expect(inviteDialog.getByRole('heading', { name: /invite staff to/i })).toBeVisible()
    await inviteDialog.getByLabel('Staff name').fill(inviteFixture.name)
    await inviteDialog.getByLabel('Email address').fill(inviteFixture.email)
    await inviteDialog.getByRole('combobox', { name: 'Offered role' }).click()
    await managerPage.getByRole('option', { name: 'Cashier', exact: true }).click()

    const createStaffInvitationResponsePromise = managerPage.waitForResponse(
      (response) => isManagerStaffCreateResponse(response.url(), response.request().method()),
      { timeout: 20_000 },
    )

    await inviteDialog.getByRole('button', { name: 'Send invitation' }).click()
    const createStaffInvitationResponse = await createStaffInvitationResponsePromise

    expect(createStaffInvitationResponse.status()).toBe(201)
    expect((await createStaffInvitationResponse.json()) as Record<string, unknown>).toMatchObject({
      email: inviteFixture.email,
      role: 'CASHIER',
    })

    await expect(managerPage.getByText('Invitation sent')).toBeVisible()
    const { invitationUrl, token } = await waitForMailpitInvitation(inviteFixture.email)

    const cashierContext = await browser.newContext({ serviceWorkers: 'block' })
    const cashierPage = await cashierContext.newPage()

    try {
      await cashierPage.goto(invitationUrl)
      await expect(cashierPage).toHaveURL(
        new RegExp(
          `^${playwrightHarnessEnv.baseURL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/invitation/${encodeURIComponent(token)}$`,
        ),
      )
      await expect(cashierPage.getByText(inviteFixture.email)).toBeVisible()
      await expect(cashierPage.getByText(/Choose the right continuation/i)).toBeVisible()

      await cashierPage.getByRole('link', { name: /create account/i }).click()
      clearAuthRateLimitState()
      await completeInvitationRegistration(cashierPage, inviteFixture, token)

      await expect(
        cashierPage.getByRole('button', { name: /accept(?: cashier)? invitation/i }),
      ).toBeVisible()

      const acceptInvitationResponsePromise = cashierPage.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          responsePathEndsWith(
            response.url(),
            `/v1/invitations/${encodeURIComponent(token)}/accept`,
          ),
        { timeout: 20_000 },
      )

      await cashierPage.getByRole('button', { name: /accept(?: cashier)? invitation/i }).click()

      const acceptInvitationResponse = await acceptInvitationResponsePromise
      expect(acceptInvitationResponse.status()).toBe(200)

      const storedSession = await waitForAcceptedCashierRoles(cashierPage)
      expect([...storedSession.roles].sort()).toEqual(['CASHIER', 'CUSTOMER'])

      const metadata = {
        cashierEmail: inviteFixture.email,
        restaurantId: managerSession.activeRole.selectedRole.contextId ?? '',
        restaurantName: managerSession.activeRole.selectedRole.contextName ?? '',
      }

      await persistSprint26AcceptedCashierState(cashierPage, metadata)

      return {
        invitationUrl,
        inviteFixture,
        metadata: {
          ...metadata,
          persistedAt: new Date().toISOString(),
        },
        token,
      }
    } finally {
      await cashierContext.close().catch(() => {})
    }
  } finally {
    await managerContext.close().catch(() => {})
  }
}

export async function ensureAcceptedCashierRolePickerState(browser: Browser) {
  const metadata = readSprint26AcceptedCashierMetadata()
  if (metadata) {
    return metadata
  }

  const provisioning = await provisionAcceptedCashierRolePickerState(browser)
  return provisioning.metadata
}

export async function restoreAcceptedCashierRolePickerState(
  browser: Browser,
): Promise<{ cashierContext: BrowserContext; cashierPage: Page }> {
  const deadline = Date.now() + 180_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const cashierMetadata = readSprint26AcceptedCashierMetadata()

    if (!cashierMetadata) {
      await ensureAcceptedCashierRolePickerState(browser)
      continue
    }

    const cashierContext = await browser.newContext({
      storageState: sprint26AcceptedCashierStorageStatePath,
      serviceWorkers: 'block',
    })
    const cashierPage = await cashierContext.newPage()

    try {
      await cashierPage.goto(`${playwrightHarnessEnv.baseURL}/role-picker`)
      await expect(cashierPage).toHaveURL(/\/role-picker$/)
      await expect(cashierPage.getByRole('radio', { name: /CUSTOMER/i })).toBeVisible({
        timeout: 20_000,
      })
      await expect(cashierPage.getByRole('radio', { name: /CASHIER/i })).toBeVisible({
        timeout: 20_000,
      })

      const cashierSession = await readStoredAuthSession(cashierPage)
      if (cashierSession.user?.email !== cashierMetadata.cashierEmail) {
        throw new Error(
          `Accepted cashier state belongs to ${cashierSession.user?.email ?? 'unknown'} instead of ${cashierMetadata.cashierEmail}.`,
        )
      }

      if (cashierSession.activeRole !== null) {
        throw new Error(
          'Accepted cashier handoff should still be at role-picker without an active role.',
        )
      }

      return {
        cashierContext,
        cashierPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await cashierContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Sprint 26 accepted cashier role-picker state could not be restored within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

export async function selectCashierRole(page: Page) {
  await selectRole(page, /CASHIER/i)
  await expect(page).toHaveURL(/\/cashier(?:\/|$)/, { timeout: 20_000 })
}
