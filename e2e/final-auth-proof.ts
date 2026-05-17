import { Buffer } from 'node:buffer'

import { type Page, expect } from '@playwright/test'

import {
  beginAppOwnedLogin,
  openActiveRoleSummaryMenu,
  readStoredAuthSession,
  readStoredAuthSessionRaw,
  selectOwnerRole,
  waitForApiResponse,
  waitForSettledOwnerBootstrap,
} from './phase-3-auth-proof'
import { ownerSuiteIdentity } from './test-env.js'

export const finalAuthPassword = 'Task5Pass123!'
export const finalAuthNewPassword = 'Task5NewPass123!'

export type FinalAuthCredentials = {
  email: string
  password: string
}

export const uniqueFinalAuthEmail = (label: string) =>
  `s22task5.${label}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@test.local`

export const registerCustomerThroughBrowser = async (
  page: Page,
  credentials: FinalAuthCredentials,
) => {
  const registerResponsePromise = waitForApiResponse(page, 'POST', /\/v1\/auth\/register$/)

  await page.goto('/register')
  await expect(page.getByRole('heading', { name: 'Create your Cauppo account' })).toBeVisible()
  await page.getByLabel('First name').fill('Sprint')
  await page.getByLabel('Last name').fill('Task Five')
  await page.getByLabel('Email').fill(credentials.email)
  await page.locator('#reg-password').fill(credentials.password)
  await page.locator('#reg-confirm-password').fill(credentials.password)
  await page.getByLabel(/terms of service/i).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Create account' }).click()

  const registerResponse = await registerResponsePromise

  expect(registerResponse.status(), `Registration failed at ${registerResponse.url()}`).toBe(201)

  const payload = (await registerResponse.json()) as Record<string, unknown>
  expect(payload).toMatchObject({
    email: credentials.email,
    role: 'CUSTOMER',
    registrationState: 'REGISTERED',
  })
  expect(Object.hasOwn(payload, 'tempToken')).toBe(false)
  expect(Object.hasOwn(payload, 'accessToken')).toBe(false)

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Account created')).toBeVisible()
  await expect(readStoredAuthSessionRaw(page)).resolves.toBeNull()
}

export const completeAppOwnedLogin = async (
  page: Page,
  credentials: FinalAuthCredentials & { username?: string | null },
) => {
  await beginAppOwnedLogin(page, credentials)
}

export const expectCustomerSessionReady = async (page: Page) => {
  await expect
    .poll(
      async () => {
        try {
          const session = await readStoredAuthSession(page)

          return session.activeRole?.selectedRole.role ?? null
        } catch {
          return null
        }
      },
      { timeout: 60_000 },
    )
    .toBe('CUSTOMER')

  await expect(page).toHaveURL(/\/scanner$/)
  const session = await readStoredAuthSession(page)

  expect(session.activeRole?.selectedRole).toMatchObject({ role: 'CUSTOMER' })
  expect(session.roles.map((role) => role.role)).toContain('CUSTOMER')
}

export const triggerRecoveryEmail = async (page: Page, email: string) => {
  const forgotPasswordResponsePromise = waitForApiResponse(
    page,
    'POST',
    /\/v1\/auth\/forgot-password$/,
  )

  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send reset link' }).click()

  const response = await forgotPasswordResponsePromise
  expect(response.status(), `Forgot-password failed at ${response.url()}`).toBe(202)
  await expect(page.getByText('Check Mailpit or your inbox')).toBeVisible()
}

const mailpitHeaders = {
  Authorization: `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`,
}

const findResetUrl = (message: Record<string, unknown>) => {
  const searchable = [message.Text, message.HTML, message.Snippet]
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .join(' ')
  const match = searchable.match(
    /https?:\/\/[^\s"<>)]*(?:\/reset-password[^\s"<>)]*|[?&](?:token|code)=[^\s"<>)]*)/i,
  )

  return match?.[0] ?? null
}

export const waitForMailpitResetUrl = async (email: string) => {
  let matchedMessageId: string | null = null
  let matchedResetUrl: string | null = null

  await expect
    .poll(
      async () => {
        const listingResponse = await fetch('http://127.0.0.1:8025/api/v1/messages', {
          headers: mailpitHeaders,
        })

        if (!listingResponse.ok) {
          return null
        }

        const listing = (await listingResponse.json()) as {
          messages?: Array<Record<string, unknown>>
        }
        const message = listing.messages?.find(
          (candidate) =>
            Array.isArray(candidate.To) &&
            candidate.To.some(
              (recipient) =>
                typeof recipient === 'object' &&
                recipient !== null &&
                'Address' in recipient &&
                recipient.Address === email,
            ),
        )

        if (!message || typeof message.ID !== 'string') {
          return null
        }

        const detailResponse = await fetch(`http://127.0.0.1:8025/api/v1/message/${message.ID}`, {
          headers: mailpitHeaders,
        })

        if (!detailResponse.ok) {
          return null
        }

        const detail = (await detailResponse.json()) as Record<string, unknown>
        const resetUrl = findResetUrl(detail)

        if (!resetUrl) {
          return null
        }

        matchedMessageId = message.ID
        matchedResetUrl = resetUrl

        return resetUrl
      },
      { timeout: 60_000 },
    )
    .not.toBeNull()

  if (!matchedMessageId || !matchedResetUrl) {
    throw new Error(`Mailpit did not capture a reset URL for ${email}.`)
  }

  return {
    messageId: matchedMessageId,
    resetUrl: matchedResetUrl,
  }
}

export const completePasswordResetThroughBrowser = async (page: Page, resetUrl: string) => {
  const resetPageUrl = new URL(resetUrl)
  const token = resetPageUrl.searchParams.get('token') ?? resetPageUrl.searchParams.get('code')

  expect(token, `Reset URL did not include a token/code: ${resetUrl}`).toBeTruthy()

  await page.goto(`/reset-password?token=${encodeURIComponent(token ?? '')}`)
  await expect(page.getByRole('button', { name: 'Update password' })).toBeVisible({
    timeout: 60_000,
  })
  await page.locator('#reset-password').fill(finalAuthNewPassword)
  await page.locator('#reset-confirm-password').fill(finalAuthNewPassword)
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByText('Password reset complete')).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Back to login' }).click()
  await expect(page).toHaveURL(/\/login$/)
}

export const completeOwnerRolePickerJourney = async (page: Page) => {
  await completeAppOwnedLogin(page, {
    email: ownerSuiteIdentity.email,
    password: ownerSuiteIdentity.password,
  })

  const outcome = await waitForSettledOwnerBootstrap(page)
  expect(outcome.kind).toBe('role-picker')
  await selectOwnerRole(page)
  await expect(page).toHaveURL(/\/owner(?:\/|$)/)
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toBeVisible()

  const session = await readStoredAuthSession(page)
  expect(session.activeRole?.selectedRole).toMatchObject({
    role: 'OWNER',
    contextName: ownerSuiteIdentity.organizationName,
  })
}

export const proveLogoutClearsOwnerSession = async (page: Page) => {
  const logoutResponsePromise = waitForApiResponse(page, 'DELETE', /\/v1\/auth\/active-role$/)

  await openActiveRoleSummaryMenu(page)
  await page.getByRole('menuitem', { name: /sign out/i }).click()

  const logoutResponse = await logoutResponsePromise
  expect(logoutResponse.status(), `Active-role logout failed at ${logoutResponse.url()}`).toBe(200)
  await expect.poll(() => readStoredAuthSessionRaw(page), { timeout: 15_000 }).toBeNull()

  await page.goto('/owner')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
}
