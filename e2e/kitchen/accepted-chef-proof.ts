import { Buffer } from 'node:buffer'

import { type Browser, type Page, expect, request } from '@playwright/test'

import { MANAGER_STAFF_ENDPOINTS } from '../../contracts/rest/manager-staff.contract'
import { readStoredAuthSession, waitForApiResponse } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from '../manager/sprint23-manager-proof-state'

export type ChefInviteFixture = {
  email: string
  firstName: string
  lastName: string
  name: string
  password: string
}

export type AcceptedChefProvisioning = {
  invitationUrl: string
  inviteFixture: ChefInviteFixture
  metadata: {
    chefEmail: string
    restaurantId: string
    restaurantName: string
    persistedAt: string
  }
  token: string
}

const mailpitHeaders = {
  Authorization: `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`,
}

function buildChefInviteFixture(): ChefInviteFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const firstName = 'Sprint25'
  const lastName = `Chef${uniqueSuffix}`

  return {
    email: `sprint25-manager-chef-${uniqueSuffix}@test.local`,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    password: 'Task11Chef123!',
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
  inviteFixture: ChefInviteFixture,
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
  await page.getByRole('button', { name: 'Create account', exact: true }).click()

  await expect.poll(() => new URL(page.url()).pathname, { timeout: 60_000 }).not.toBe('/register')

  await expect(page).toHaveURL(new RegExp(`/invitation/${encodeURIComponent(token)}$`), {
    timeout: 60_000,
  })
}

export async function signInAcceptedChef(page: Page, inviteFixture: ChefInviteFixture) {
  await page.getByLabel(/Email/i).fill(inviteFixture.email)
  await page.getByLabel(/^Password/i).fill(inviteFixture.password)
  await page.getByRole('button', { name: 'Continue to secure sign in', exact: true }).click()
}

async function waitForAcceptedChefRoles(page: Page) {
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
    .toEqual(['CHEF', 'CUSTOMER'])

  if (!settledSession) {
    throw new Error('Accepted chef roles never settled into the expected dual-role state.')
  }

  return settledSession
}

export async function waitForAcceptedChefRolePicker(page: Page) {
  const acceptedPageContinueButton = page.getByRole('button', {
    name: /Continue|Resolving access/i,
  })
  const rolePickerHeading = page.getByRole('heading', { name: /Choose your workspace/i })

  const resolutionState = await expect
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

  const storedSession = await waitForAcceptedChefRoles(page)

  expect(storedSession.activeRole).toBeNull()

  await expect(page).toHaveURL(/\/role-picker$/)
  await expect(rolePickerHeading).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('CUSTOMER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('CHEF', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible({
    timeout: 20_000,
  })

  void resolutionState
}

async function restoreAcceptedManagerRolePickerState(
  browser: Browser,
): Promise<{ managerContext: Awaited<ReturnType<typeof browser.newContext>>; managerPage: Page }> {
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

export async function provisionAcceptedChefRolePickerState(
  browser: Browser,
): Promise<AcceptedChefProvisioning> {
  const inviteFixture = buildChefInviteFixture()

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
        'Manager active-role session was not established before the chef invitation proof.',
      )
    }

    await managerPage.getByRole('button', { name: 'Invite staff' }).click()

    const inviteDialog = managerPage.getByRole('dialog')
    await expect(inviteDialog.getByRole('heading', { name: /invite staff to/i })).toBeVisible()
    await inviteDialog.getByLabel('Staff name').fill(inviteFixture.name)
    await inviteDialog.getByLabel('Email address').fill(inviteFixture.email)
    await inviteDialog.getByRole('combobox', { name: 'Offered role' }).click()
    await managerPage.getByRole('option', { name: 'Chef', exact: true }).click()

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
      email: inviteFixture.email,
      role: 'CHEF',
    })
    await expect(managerPage.getByText('Invitation sent')).toBeVisible()

    const { invitationUrl, token } = await waitForMailpitInvitation(inviteFixture.email)

    const inviteeContext = await browser.newContext({ serviceWorkers: 'block' })
    const inviteePage = await inviteeContext.newPage()

    try {
      await inviteePage.goto(invitationUrl)
      await expect(inviteePage).toHaveURL(
        new RegExp(
          `^${playwrightHarnessEnv.baseURL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/invitation/${encodeURIComponent(token)}$`,
        ),
      )
      await expect(inviteePage.getByText(inviteFixture.email)).toBeVisible()
      await expect(inviteePage.getByText(/Choose the right continuation/i)).toBeVisible()

      await inviteePage.getByRole('link', { name: /create account/i }).click()
      await completeInvitationRegistration(inviteePage, inviteFixture, token)

      await expect(
        inviteePage.getByRole('button', { name: /accept(?: chef)? invitation/i }),
      ).toBeVisible()

      const acceptInvitationResponsePromise = inviteePage.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          responsePathEndsWith(
            response.url(),
            `/v1/invitations/${encodeURIComponent(token)}/accept`,
          ),
        { timeout: 20_000 },
      )
      await inviteePage.getByRole('button', { name: /accept(?: chef)? invitation/i }).click()

      const acceptInvitationResponse = await acceptInvitationResponsePromise
      expect(acceptInvitationResponse.status()).toBe(200)

      const storedSession = await waitForAcceptedChefRoles(inviteePage)

      const sortedRoles = [...storedSession.roles].sort()
      expect(sortedRoles).toEqual(['CHEF', 'CUSTOMER'])

      const metadata = {
        chefEmail: inviteFixture.email,
        restaurantId: managerSession.activeRole.selectedRole.contextId ?? '',
        restaurantName: managerSession.activeRole.selectedRole.contextName ?? '',
        persistedAt: new Date().toISOString(),
      }

      const { persistSprint25AcceptedChefState } = await import('./sprint25-kitchen-proof-state')
      await persistSprint25AcceptedChefState(inviteePage, {
        chefEmail: metadata.chefEmail,
        restaurantId: metadata.restaurantId,
        restaurantName: metadata.restaurantName,
      })

      return {
        invitationUrl,
        inviteFixture,
        metadata,
        token,
      }
    } finally {
      await inviteeContext.close().catch(() => {})
    }
  } finally {
    await managerContext.close().catch(() => {})
  }
}

export async function ensureAcceptedChefRolePickerState(browser: Browser): Promise<{
  chefEmail: string
  restaurantId: string
  restaurantName: string
  persistedAt: string
}> {
  const { readSprint25AcceptedChefMetadata } = await import('./sprint25-kitchen-proof-state')
  const existingMetadata = readSprint25AcceptedChefMetadata()

  if (existingMetadata) {
    return existingMetadata
  }

  return (await provisionAcceptedChefRolePickerState(browser)).metadata
}

export async function restoreAcceptedChefRolePickerState(
  browser: Browser,
): Promise<{ chefContext: Awaited<ReturnType<typeof browser.newContext>>; chefPage: Page }> {
  const deadline = Date.now() + 180_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const { readSprint25AcceptedChefMetadata, sprint25AcceptedChefStorageStatePath } = await import(
      './sprint25-kitchen-proof-state'
    )
    const chefMetadata = readSprint25AcceptedChefMetadata()

    if (!chefMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const chefContext = await browser.newContext({
      storageState: sprint25AcceptedChefStorageStatePath,
    })
    const chefPage = await chefContext.newPage()

    try {
      await chefPage.goto('/role-picker')
      await expect(chefPage).toHaveURL(/\/role-picker$/)
      await expect(chefPage.getByRole('radio', { name: /CUSTOMER/i })).toBeVisible({
        timeout: 20_000,
      })
      await expect(chefPage.getByRole('radio', { name: /CHEF/i })).toBeVisible({ timeout: 20_000 })

      const chefSession = await readStoredAuthSession(chefPage)

      if (chefSession.user?.email !== chefMetadata.chefEmail) {
        throw new Error(
          `Accepted chef state belongs to ${chefSession.user?.email ?? 'unknown'} instead of ${chefMetadata.chefEmail}.`,
        )
      }

      if (chefSession.activeRole !== null) {
        throw new Error(
          'Accepted chef handoff should still be at role-picker without an active role.',
        )
      }

      return {
        chefContext,
        chefPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await chefContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Sprint 25 accepted chef role-picker state could not be restored within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

export async function selectChefRole(page: Page) {
  const chefRoleOption = page.getByRole('radio', { name: /CHEF/i }).first()
  const chefRoleCard = page.locator('label').filter({ has: chefRoleOption }).first()
  const continueButton = page.getByRole('button', { name: /^continue$/i }).first()
  const activeRoleCreateResponsePromise = waitForApiResponse(
    page,
    'POST',
    /\/v1\/auth\/active-role$/,
  )

  await expect(chefRoleCard).toBeVisible({ timeout: 20_000 })
  await chefRoleCard.click()
  await expect(chefRoleOption).toHaveAttribute('aria-checked', 'true')
  await expect(continueButton).toBeVisible({ timeout: 10_000 })
  await continueButton.click()

  const activeRoleCreateResponse = await activeRoleCreateResponsePromise

  expect(
    activeRoleCreateResponse.status(),
    `Expected chef role selection to create an active role via ${activeRoleCreateResponse.url()}`,
  ).toBe(200)
}
