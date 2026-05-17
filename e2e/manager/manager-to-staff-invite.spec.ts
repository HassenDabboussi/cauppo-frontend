import { Buffer } from 'node:buffer'

import { type BrowserContext, type Page, expect, request, test as base } from '@playwright/test'

import { MANAGER_STAFF_ENDPOINTS } from '../../contracts/rest/manager-staff.contract'
import { createOwnerStorageStateFixtures } from '../owner-auth'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { ensureAcceptedManagerRolePickerState } from './accepted-manager-proof'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from './sprint23-manager-proof-state'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

type InviteFixture = {
  email: string
  name: string
  role?: 'WAITER' | 'CHEF' | 'CASHIER'
}

test.describe.configure({ mode: 'serial' })

const mailpitHeaders = {
  Authorization: `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`,
}
const AUTH_STORAGE_KEY = 'cauppo_auth_v1'
const AUTH_STORAGE_VERSION = 3
const apiBaseUrl = process.env.FRONTEND_VITE_API_BASE_URL

if (!apiBaseUrl) {
  throw new Error(
    'FRONTEND_VITE_API_BASE_URL must be set for the Sprint 23 manager certification harness.',
  )
}

function buildStaffInviteFixture(role: 'WAITER' | 'CHEF' | 'CASHIER' = 'WAITER'): InviteFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  return {
    email: `sprint23-manager-staff-${uniqueSuffix}@test.local`,
    name: `Sprint23 Staff ${uniqueSuffix}`,
    role,
  }
}

function getResponsePathname(url: string): string {
  return new URL(url).pathname
}

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return getResponsePathname(url).endsWith(endpoint)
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

async function restoreAcceptedManagerRolePickerState(
  browser: Parameters<typeof test>[0]['browser'],
): Promise<{
  managerContext: BrowserContext
  managerPage: Page
}> {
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
    `Sprint 23 Task 15.3 could not restore the accepted manager role-picker state from Task 15.1 within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

test('Sprint 23 Task 15.3 red phase: manager sends a staff invitation, Mailpit captures it, and the shared invitation route validates readiness only', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)

  const { managerContext, managerPage } = await restoreAcceptedManagerRolePickerState(browser)
  const illegalManagerInviteFixture = buildStaffInviteFixture()
  const staffInviteFixture = buildStaffInviteFixture('WAITER')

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
        'Manager active-role session was not established before the staff invitation proof.',
      )
    }

    const managerApiContext = await request.newContext({
      baseURL: playwrightHarnessEnv.baseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
        Authorization: `Bearer ${managerSession.tokenSet.accessToken}`,
        'X-Cauppo-Active-Role': managerSession.activeRole.activeRoleSessionRef,
      },
      storageState: undefined,
    })

    const deniedManagerInvitationResponse = await managerApiContext.post('/api/v1/manager/staff', {
      data: {
        email: illegalManagerInviteFixture.email,
        name: illegalManagerInviteFixture.name,
        role: 'MANAGER',
      },
    })
    const deniedManagerInvitationBody = await deniedManagerInvitationResponse.text()

    expect
      .soft(
        deniedManagerInvitationResponse.status(),
        `Manager-issued MANAGER invitations must be denied. Response body: ${deniedManagerInvitationBody}`,
      )
      .toBeGreaterThanOrEqual(400)

    await managerPage.getByRole('button', { name: 'Invite staff' }).click()

    const inviteDialog = managerPage.getByRole('dialog')
    await expect(inviteDialog.getByRole('heading', { name: /invite staff to/i })).toBeVisible()
    await inviteDialog.getByLabel('Staff name').fill(staffInviteFixture.name)
    await inviteDialog.getByLabel('Email address').fill(staffInviteFixture.email)
    await inviteDialog.getByRole('combobox', { name: 'Offered role' }).click()
    await managerPage.getByRole('option', { name: 'Waiter', exact: true }).click()

    const createStaffInvitationResponsePromise = managerPage.waitForResponse(
      (response) => isManagerStaffCreateResponse(response.url(), response.request().method()),
      {
        timeout: 20_000,
      },
    )

    await inviteDialog.getByRole('button', { name: 'Send invitation' }).click()

    const createStaffInvitationResponse = await createStaffInvitationResponsePromise

    expect(createStaffInvitationResponse.status()).toBe(201)
    expect((await createStaffInvitationResponse.json()) as Record<string, unknown>).toMatchObject({
      email: staffInviteFixture.email,
      role: 'WAITER',
    })
    await expect(managerPage.getByText('Invitation sent')).toBeVisible()

    const { invitationUrl, token } = await waitForMailpitInvitation(staffInviteFixture.email)

    const invitationContext = await browser.newContext()
    const invitationPage = await invitationContext.newPage()

    try {
      const validationResponsePromise = invitationPage.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          responsePathEndsWith(
            response.url(),
            `/v1/invitations/${encodeURIComponent(token)}/validate`,
          ),
        {
          timeout: 20_000,
        },
      )

      await invitationPage.goto(invitationUrl)

      const validationResponse = await validationResponsePromise
      expect(validationResponse.status()).toBe(200)
      expect((await validationResponse.json()) as Record<string, unknown>).toMatchObject({
        isValid: true,
        status: 'PENDING',
        email: staffInviteFixture.email,
        role: 'WAITER',
        contextId: expect.any(String),
        expiresAt: expect.any(String),
      })

      await expect.poll(() => new URL(invitationPage.url()).pathname).toBe(`/invitation/${token}`)
      await expect(invitationPage.getByRole('heading', { name: /invitation ready/i })).toBeVisible()
      await expect(invitationPage.getByText(staffInviteFixture.email)).toBeVisible()
      await expect(invitationPage.locator(`a[href$="/invitation/${token}/accept"]`)).toHaveCount(0)
      await expect(invitationPage.locator(`a[href$="/invitation/${token}/register"]`)).toHaveCount(
        0,
      )
      await expect(invitationPage.getByText(/sprint 23 readiness only/i)).toBeVisible()
    } finally {
      await invitationContext.close().catch(() => {})
      await managerApiContext.dispose().catch(() => {})
    }
  } finally {
    await managerContext.close().catch(() => {})
  }
})
