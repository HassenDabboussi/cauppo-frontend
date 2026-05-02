import { Buffer } from 'node:buffer'

import { type Browser, type Page, expect } from '@playwright/test'

import { OWNER_ENDPOINTS } from '../../contracts/rest/owner.contract'
import {
  ensureOwnerRestaurantExists,
  restoreOwnerRoute,
} from '../owner-auth'
import { readStoredAuthSession } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import {
  clearSprint23AcceptedManagerState,
  persistSprint23AcceptedManagerState,
  readSprint23AcceptedManagerMetadata,
  type Sprint23AcceptedManagerMetadata,
} from './sprint23-manager-proof-state'

type OwnerRestaurantListItem = {
  id: string
  name: string
}

type OwnerRestaurantListResponse = {
  restaurants: ReadonlyArray<OwnerRestaurantListItem>
}

export type ManagerInviteFixture = {
  email: string
  firstName: string
  lastName: string
  name: string
  password: string
}

export type AcceptedManagerProvisioning = {
  invitationUrl: string
  inviteFixture: ManagerInviteFixture
  metadata: Sprint23AcceptedManagerMetadata
  token: string
}

const mailpitHeaders = {
  Authorization: `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`,
}

function buildManagerInviteFixture(): ManagerInviteFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const firstName = 'Sprint23'
  const lastName = `Manager${uniqueSuffix}`

  return {
    email: `sprint23-owner-manager-${uniqueSuffix}@test.local`,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    password: 'Task15Invite123!',
  }
}

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return new URL(url).pathname.endsWith(endpoint)
}

function isOwnerRestaurantListResponse(url: string, method: string): boolean {
  return method === 'GET' && responsePathEndsWith(url, OWNER_ENDPOINTS.restaurants)
}

function isOwnerInvitationsResponse(url: string, method: string): boolean {
  return method === 'GET' && responsePathEndsWith(url, OWNER_ENDPOINTS.invitations)
}

function isOwnerManagerCreateResponse(url: string, method: string, restaurantId: string): boolean {
  return method === 'POST' && responsePathEndsWith(url, OWNER_ENDPOINTS.restaurantManagers(restaurantId))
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
    .poll(async () => {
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
            const leftCreatedAt = Date.parse(String(left.Created ?? left.created ?? left.Date ?? left.date ?? ''))
            const rightCreatedAt = Date.parse(String(right.Created ?? right.created ?? right.Date ?? right.date ?? ''))

            return (Number.isFinite(rightCreatedAt) ? rightCreatedAt : 0) - (Number.isFinite(leftCreatedAt) ? leftCreatedAt : 0)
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
    }, { timeout: 60_000 })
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

async function navigateToOwnerManagers(page: Page, workerStorageState: string) {
  const managersHeading = page.getByRole('heading', { name: 'Managers', exact: true })
  const restaurantsResponsePromise = page.waitForResponse(
    (response) => isOwnerRestaurantListResponse(response.url(), response.request().method()),
    { timeout: 20_000 },
  )

  await restoreOwnerRoute(page, workerStorageState, {
    destination: '/owner/managers',
    readyLocator: managersHeading,
  })

  const restaurantsResponse = await restaurantsResponsePromise
  expect(restaurantsResponse.status()).toBe(200)

  let restaurantsBody = (await restaurantsResponse.json()) as OwnerRestaurantListResponse

  if (restaurantsBody.restaurants.length === 0) {
    await ensureOwnerRestaurantExists(page, workerStorageState)

    const reloadRestaurantsResponsePromise = page.waitForResponse(
      (response) => isOwnerRestaurantListResponse(response.url(), response.request().method()),
      { timeout: 20_000 },
    )

    await restoreOwnerRoute(page, workerStorageState, {
      destination: '/owner/managers',
      readyLocator: managersHeading,
    })

    const reloadRestaurantsResponse = await reloadRestaurantsResponsePromise
    expect(reloadRestaurantsResponse.status()).toBe(200)
    restaurantsBody = (await reloadRestaurantsResponse.json()) as OwnerRestaurantListResponse
  }

  expect(restaurantsBody.restaurants.length).toBeGreaterThan(0)

  return restaurantsBody.restaurants
}

async function selectRestaurantScope(page: Page, restaurantName: string) {
  await page.getByRole('combobox', { name: 'Restaurant Scope' }).click()
  await page.getByRole('option', { name: restaurantName, exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Invite Manager', exact: true })).toBeEnabled()
}

async function completeInvitationRegistration(
  page: Page,
  inviteFixture: ManagerInviteFixture,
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

  await expect
    .poll(() => new URL(page.url()).pathname, { timeout: 60_000 })
    .not.toBe('/register')

  await expect(page).toHaveURL(new RegExp(`/invitation/${encodeURIComponent(token)}$`), {
    timeout: 60_000,
  })
}

export async function signInAcceptedManager(page: Page, inviteFixture: ManagerInviteFixture) {
  await page.getByLabel(/Email/i).fill(inviteFixture.email)
  await page.getByLabel(/^Password/i).fill(inviteFixture.password)
  await page.getByRole('button', { name: 'Continue to secure sign in', exact: true }).click()
}

async function waitForAcceptedManagerRoles(page: Page) {
  let settledSession:
    | {
        activeRole: string | null
        roles: string[]
      }
    | null = null

  await expect
    .poll(async () => {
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
    }, { timeout: 20_000 })
    .toEqual(['CUSTOMER', 'MANAGER'])

  if (!settledSession) {
    throw new Error('Accepted manager roles never settled into the expected dual-role state.')
  }

  return settledSession
}

export async function waitForAcceptedManagerRolePicker(page: Page) {
  const acceptedPageContinueButton = page.getByRole('button', {
    name: /Continue|Resolving access/i,
  })
  const rolePickerHeading = page.getByRole('heading', { name: /Choose your workspace/i })

  const resolutionState = await expect
    .poll(async () => {
      if (/\/role-picker$/.test(new URL(page.url()).pathname)) {
        return 'role-picker'
      }

      return (await acceptedPageContinueButton.isVisible().catch(() => false)) ? 'continue' : null
    }, { timeout: 20_000 })
    .toBeTruthy()

  if (!/\/role-picker$/.test(new URL(page.url()).pathname)) {
    await expect(acceptedPageContinueButton).toBeEnabled({ timeout: 10_000 })
    await Promise.all([
      page.waitForURL(/\/role-picker$/),
      acceptedPageContinueButton.click(),
    ])
  }

  const storedSession = await waitForAcceptedManagerRoles(page)

  expect(storedSession.activeRole).toBeNull()

  await expect(page).toHaveURL(/\/role-picker$/)
  await expect(rolePickerHeading).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('CUSTOMER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('MANAGER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible({
    timeout: 20_000,
  })

  void resolutionState
}

export async function provisionAcceptedManagerRolePickerState(
  browser: Browser,
  page: Page,
  workerStorageState: string,
): Promise<AcceptedManagerProvisioning> {
  clearSprint23AcceptedManagerState()

  const inviteFixture = buildManagerInviteFixture()
  const restaurants = await navigateToOwnerManagers(page, workerStorageState)
  const selectedRestaurant = restaurants[0]

  const managersResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      responsePathEndsWith(response.url(), OWNER_ENDPOINTS.restaurantManagers(selectedRestaurant.id)),
    { timeout: 20_000 },
  )
  const invitationsResponsePromise = page.waitForResponse(
    (response) => isOwnerInvitationsResponse(response.url(), response.request().method()),
    { timeout: 20_000 },
  )

  await selectRestaurantScope(page, selectedRestaurant.name)

  const [managersResponse, invitationsResponse] = await Promise.all([
    managersResponsePromise,
    invitationsResponsePromise,
  ])
  expect(managersResponse.status()).toBe(200)
  expect(invitationsResponse.status()).toBe(200)

  await page.getByRole('button', { name: 'Invite Manager', exact: true }).click()

  const inviteDialog = page.getByRole('dialog')
  await expect(inviteDialog.getByRole('heading', { name: 'Invite a new Manager', exact: true })).toBeVisible()
  await inviteDialog.getByLabel('Manager name').fill(inviteFixture.name)
  await inviteDialog.getByLabel('Email address').fill(inviteFixture.email)

  const createManagerResponsePromise = page.waitForResponse(
    (response) =>
      isOwnerManagerCreateResponse(response.url(), response.request().method(), selectedRestaurant.id),
    { timeout: 20_000 },
  )
  const refreshInvitationsResponsePromise = page.waitForResponse(
    (response) => isOwnerInvitationsResponse(response.url(), response.request().method()),
    { timeout: 20_000 },
  )

  await inviteDialog.getByRole('button', { name: 'Send Invitation', exact: true }).click()

  const [createManagerResponse, refreshInvitationsResponse] = await Promise.all([
    createManagerResponsePromise,
    refreshInvitationsResponsePromise,
  ])

  expect(createManagerResponse.status()).toBe(201)
  expect(refreshInvitationsResponse.status()).toBe(200)
  expect((await createManagerResponse.json()) as Record<string, unknown>).toMatchObject({
    email: inviteFixture.email,
    role: 'MANAGER',
  })

  const { invitationUrl, token } = await waitForMailpitInvitation(inviteFixture.email)

  const inviteeContext = await browser.newContext({ serviceWorkers: 'block' })
  const inviteePage = await inviteeContext.newPage()

  try {
    await inviteePage.goto(invitationUrl)
    await expect(inviteePage).toHaveURL(
      new RegExp(`^${playwrightHarnessEnv.baseURL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/invitation/${encodeURIComponent(token)}$`),
    )
    await expect(inviteePage.getByText(inviteFixture.email)).toBeVisible()
    await expect(inviteePage.getByText(/Choose the right continuation/i)).toBeVisible()

    await inviteePage.getByRole('link', { name: /create account/i }).click()
    await completeInvitationRegistration(inviteePage, inviteFixture, token)

    await expect(
      inviteePage.getByRole('button', { name: /accept(?: manager)? invitation/i }),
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
    await inviteePage.getByRole('button', { name: /accept(?: manager)? invitation/i }).click()

    const acceptInvitationResponse = await acceptInvitationResponsePromise
    expect(acceptInvitationResponse.status()).toBe(200)

  const storedSession = await waitForAcceptedManagerRoles(inviteePage)

    const sortedRoles = [...storedSession.roles].sort()
    expect(sortedRoles).toEqual(['CUSTOMER', 'MANAGER'])

    const metadata = {
      managerEmail: inviteFixture.email,
      restaurantId: selectedRestaurant.id,
      restaurantName: selectedRestaurant.name,
      persistedAt: new Date().toISOString(),
    } satisfies Sprint23AcceptedManagerMetadata

    await persistSprint23AcceptedManagerState(inviteePage, {
      managerEmail: metadata.managerEmail,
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
}

export async function ensureAcceptedManagerRolePickerState(
  browser: Browser,
  page: Page,
  workerStorageState: string,
) {
  const existingMetadata = readSprint23AcceptedManagerMetadata()

  if (existingMetadata) {
    return existingMetadata
  }

  return (await provisionAcceptedManagerRolePickerState(browser, page, workerStorageState)).metadata
}