import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { type Browser, type Page, expect } from '@playwright/test'

import { MANAGER_STAFF_ENDPOINTS } from '../../../contracts/rest/manager-staff.contract'
import { ensureAcceptedChefRolePickerState } from '../../kitchen/accepted-chef-proof'
import {
  ensureAcceptedManagerRolePickerState,
  provisionAcceptedManagerRolePickerState,
} from '../../manager/accepted-manager-proof'
import {
  readSprint23AcceptedManagerMetadata,
  sprint23AcceptedManagerStorageStatePath,
} from '../../manager/sprint23-manager-proof-state'
import { readStoredAuthSession, waitForApiResponse } from '../../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../../test-env.js'
import {
  clearSprint24AcceptedWaiterState,
  persistSprint24AcceptedWaiterState,
  readSprint24AcceptedWaiterMetadata,
  sprint24AcceptedWaiterStorageStatePath,
  type Sprint24AcceptedWaiterMetadata,
} from './sprint24-waiter-proof-state'

export type WaiterInviteFixture = {
  email: string
  firstName: string
  lastName: string
  name: string
  password: string
}

export type WaiterHistoryWindow = {
  since: string
  until: string
}

export type WaiterTableContextFixture = {
  tableNumber: string
  displayLabel: string
}

export type WaiterLifecycleFixtureSet = {
  acceptedWaiter: Sprint24AcceptedWaiterMetadata
  acceptedChef: {
    chefEmail: string
    restaurantId: string
    restaurantName: string
    persistedAt: string
  }
  historyWindow: WaiterHistoryWindow
  tableContext: WaiterTableContextFixture
}

export type AcceptedWaiterProvisioning = {
  invitationUrl: string
  inviteFixture: WaiterInviteFixture
  metadata: Sprint24AcceptedWaiterMetadata
  token: string
}

type LaneReadinessEvidence = {
  blockerCount?: number
  blockers?: unknown[]
  mailpitReady?: boolean
  stageResults?: {
    stackHealth?: boolean
    realtimeReady?: boolean
  } | null
  notificationHealth?: {
    status?: string
    checks?: {
      rabbitmq?: string
      replaySafe?: string
    }
  } | null
}

const remediationDirectory = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(remediationDirectory, '..', '..', '..', '..')
const sprint24ReadinessEvidencePath = path.resolve(
  repoRoot,
  'tmp-sprint24-remediation-lane-readiness.json',
)
const sprint25ReadinessEvidencePath = path.resolve(
  repoRoot,
  'tmp-sprint25-remediation-lane-readiness.json',
)
const sprint27ReadinessEvidencePath = path.resolve(
  repoRoot,
  'tmp-sprint27-customer-lane-readiness.json',
)
const mailpitHeaders = {
  Authorization: `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`,
}

function resolveReplayReadinessEvidencePath() {
  if (fs.existsSync(sprint24ReadinessEvidencePath)) {
    return sprint24ReadinessEvidencePath
  }

  if (fs.existsSync(sprint25ReadinessEvidencePath)) {
    return sprint25ReadinessEvidencePath
  }

  return sprint24ReadinessEvidencePath
}

function buildWaiterInviteFixture(): WaiterInviteFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const firstName = 'Sprint24'
  const lastName = `Waiter${uniqueSuffix}`

  return {
    email: `sprint24-manager-waiter-${uniqueSuffix}@test.local`,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    password: 'Task6Waiter123!',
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
  inviteFixture: WaiterInviteFixture,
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
    `Waiter invitation registration failed at ${registerResponse?.url() ?? 'unknown endpoint'}`,
  ).toBe(201)

  await expect.poll(() => new URL(page.url()).pathname, { timeout: 60_000 }).not.toBe('/register')

  await expect(page).toHaveURL(new RegExp(`/invitation/${encodeURIComponent(token)}$`), {
    timeout: 60_000,
  })
}

async function waitForAcceptedWaiterRoles(page: Page) {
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
    .toEqual(['CUSTOMER', 'WAITER'])

  if (!settledSession) {
    throw new Error('Accepted waiter roles never settled into the expected dual-role state.')
  }

  return settledSession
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
    `Sprint 24 accepted manager role-picker state could not be restored within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

export function createWaiterHistoryWindow(hours = 12): WaiterHistoryWindow {
  const until = new Date()
  const since = new Date(until.getTime() - hours * 60 * 60 * 1000)

  return {
    since: since.toISOString(),
    until: until.toISOString(),
  }
}

export function createWaiterTableContextFixture(): WaiterTableContextFixture {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const tableNumber = `Sprint24 Waiter ${suffix}`

  return {
    tableNumber,
    displayLabel: tableNumber,
  }
}

export async function assertSprint24RemediationReplayReady() {
  if (fs.existsSync(sprint27ReadinessEvidencePath)) {
    const sprint27Readiness = JSON.parse(
      fs.readFileSync(sprint27ReadinessEvidencePath, 'utf8'),
    ) as LaneReadinessEvidence
    const sprint27BlockerCount = Array.isArray(sprint27Readiness.blockers)
      ? sprint27Readiness.blockers.length
      : sprint27Readiness.blockerCount

    if (
      sprint27BlockerCount === 0 &&
      sprint27Readiness.stageResults?.stackHealth === true &&
      sprint27Readiness.notificationHealth?.status !== 'degraded'
    ) {
      return
    }
  }

  const readinessEvidencePath = resolveReplayReadinessEvidencePath()

  if (!fs.existsSync(readinessEvidencePath)) {
    throw new Error(
      `Expected Sprint 24, Sprint 25, or Sprint 27 readiness evidence before certification helpers run. Checked ${sprint24ReadinessEvidencePath}, ${sprint25ReadinessEvidencePath}, and ${sprint27ReadinessEvidencePath}.`,
    )
  }

  const readiness = JSON.parse(
    fs.readFileSync(readinessEvidencePath, 'utf8'),
  ) as LaneReadinessEvidence

  if (readiness.blockerCount !== 0) {
    throw new Error('Sprint 24 remediation readiness evidence still reports blockers.')
  }

  if (readiness.mailpitReady !== true) {
    throw new Error('Sprint 24 remediation readiness evidence does not prove Mailpit readiness.')
  }

  if (readiness.notificationHealth?.status === 'degraded') {
    throw new Error('notification-service is degraded on the Sprint 24 remediation lane.')
  }

  if (readiness.notificationHealth?.checks?.replaySafe !== 'ok') {
    throw new Error(
      'notification-service replaySafe readiness is not ok on the Sprint 24 remediation lane.',
    )
  }

  if (readiness.notificationHealth?.checks?.rabbitmq !== 'ok') {
    throw new Error(
      'notification-service RabbitMQ readiness is not ok on the Sprint 24 remediation lane.',
    )
  }
}

export async function signInAcceptedWaiter(page: Page, inviteFixture: WaiterInviteFixture) {
  await page.getByLabel(/Email/i).fill(inviteFixture.email)
  await page.getByLabel(/^Password/i).fill(inviteFixture.password)
  await page.getByRole('button', { name: 'Continue to secure sign in', exact: true }).click()
}

export async function waitForAcceptedWaiterRolePicker(page: Page) {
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

  const storedSession = await waitForAcceptedWaiterRoles(page)

  expect(storedSession.activeRole).toBeNull()

  await expect(page).toHaveURL(/\/role-picker$/)
  await expect(rolePickerHeading).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('CUSTOMER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('WAITER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible({
    timeout: 20_000,
  })
}

export async function provisionAcceptedWaiterRolePickerState(
  browser: Browser,
  page: Page,
  workerStorageState: string,
): Promise<AcceptedWaiterProvisioning> {
  await assertSprint24RemediationReplayReady()
  clearSprint24AcceptedWaiterState()
  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)

  const inviteFixture = buildWaiterInviteFixture()
  let managerRestore = null

  try {
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  } catch {
    await provisionAcceptedManagerRolePickerState(browser, page, workerStorageState)
    managerRestore = await restoreAcceptedManagerRolePickerState(browser)
  }

  const { managerContext, managerPage } = managerRestore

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
        'Manager active-role session was not established before the waiter invitation proof.',
      )
    }

    await managerPage.getByRole('button', { name: 'Invite staff' }).click()

    const inviteDialog = managerPage.getByRole('dialog')
    await expect(inviteDialog.getByRole('heading', { name: /invite staff to/i })).toBeVisible()
    await inviteDialog.getByLabel('Staff name').fill(inviteFixture.name)
    await inviteDialog.getByLabel('Email address').fill(inviteFixture.email)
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
      email: inviteFixture.email,
      role: 'WAITER',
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
        inviteePage.getByRole('button', { name: /accept(?: waiter)? invitation/i }),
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
      await inviteePage.getByRole('button', { name: /accept(?: waiter)? invitation/i }).click()

      const acceptInvitationResponse = await acceptInvitationResponsePromise
      expect(acceptInvitationResponse.status()).toBe(200)

      const storedSession = await waitForAcceptedWaiterRoles(inviteePage)

      const sortedRoles = [...storedSession.roles].sort()
      expect(sortedRoles).toEqual(['CUSTOMER', 'WAITER'])

      const metadata = {
        waiterEmail: inviteFixture.email,
        restaurantId: managerSession.activeRole.selectedRole.contextId ?? '',
        restaurantName: managerSession.activeRole.selectedRole.contextName ?? '',
        persistedAt: new Date().toISOString(),
      }

      await persistSprint24AcceptedWaiterState(inviteePage, {
        waiterEmail: metadata.waiterEmail,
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

export async function ensureAcceptedWaiterRolePickerState(
  browser: Browser,
  page: Page,
  workerStorageState: string,
) {
  const existingMetadata = readSprint24AcceptedWaiterMetadata()

  if (existingMetadata) {
    return existingMetadata
  }

  return (await provisionAcceptedWaiterRolePickerState(browser, page, workerStorageState)).metadata
}

export async function ensureWaiterRemediationFixtureSet(
  browser: Browser,
  page: Page,
  workerStorageState: string,
): Promise<WaiterLifecycleFixtureSet> {
  await assertSprint24RemediationReplayReady()

  const acceptedWaiter = await ensureAcceptedWaiterRolePickerState(
    browser,
    page,
    workerStorageState,
  )
  const acceptedChef = await ensureAcceptedChefRolePickerState(browser)

  return {
    acceptedWaiter,
    acceptedChef,
    historyWindow: createWaiterHistoryWindow(),
    tableContext: createWaiterTableContextFixture(),
  }
}

export async function restoreAcceptedWaiterRolePickerState(browser: Browser) {
  const deadline = Date.now() + 180_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const waiterMetadata = readSprint24AcceptedWaiterMetadata()

    if (!waiterMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const waiterContext = await browser.newContext({
      storageState: sprint24AcceptedWaiterStorageStatePath,
    })
    const waiterPage = await waiterContext.newPage()

    try {
      await waiterPage.goto('/role-picker')
      await expect(waiterPage).toHaveURL(/\/role-picker$/)
      await expect(waiterPage.getByRole('radio', { name: /CUSTOMER/i })).toBeVisible({
        timeout: 20_000,
      })
      await expect(waiterPage.getByRole('radio', { name: /WAITER/i })).toBeVisible({
        timeout: 20_000,
      })

      const waiterSession = await readStoredAuthSession(waiterPage)

      if (waiterSession.user?.email !== waiterMetadata.waiterEmail) {
        throw new Error(
          `Accepted waiter state belongs to ${waiterSession.user?.email ?? 'unknown'} instead of ${waiterMetadata.waiterEmail}.`,
        )
      }

      if (waiterSession.activeRole !== null) {
        throw new Error(
          'Accepted waiter handoff should still be at role-picker without an active role.',
        )
      }

      return {
        waiterContext,
        waiterPage,
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
      await waiterContext.close().catch(() => {})
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
    }
  }

  throw new Error(
    `Sprint 24 accepted waiter role-picker state could not be restored within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

export async function selectWaiterRole(page: Page) {
  const waiterRoleOption = page.getByRole('radio', { name: /WAITER/i }).first()
  const waiterRoleCard = page.locator('label').filter({ has: waiterRoleOption }).first()
  const continueButton = page.getByRole('button', { name: /^continue$/i }).first()
  const activeRoleCreateResponsePromise = waitForApiResponse(
    page,
    'POST',
    /\/v1\/auth\/active-role$/,
  )

  await expect(waiterRoleCard).toBeVisible({ timeout: 20_000 })
  await waiterRoleCard.click()
  await expect(waiterRoleOption).toHaveAttribute('aria-checked', 'true')
  await expect(continueButton).toBeVisible({ timeout: 10_000 })
  await continueButton.click()

  const activeRoleCreateResponse = await activeRoleCreateResponsePromise

  expect(
    activeRoleCreateResponse.status(),
    `Expected waiter role selection to create an active role via ${activeRoleCreateResponse.url()}`,
  ).toBe(200)
}
