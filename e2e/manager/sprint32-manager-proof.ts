import { Buffer } from 'node:buffer'

import { type APIRequestContext, type Browser, type BrowserContext, type Page, expect, request as playwrightRequest } from '@playwright/test'

import { OWNER_ENDPOINTS } from '../../contracts/rest/owner.contract'
import { completeAppOwnedLogin } from '../final-auth-proof'
import { restoreOwnerRoute } from '../owner-auth'
import { readStoredAuthSession, waitForApiResponse } from '../phase-3-auth-proof'
import { playwrightHarnessEnv } from '../test-env.js'
import { resolveSprint32PreferredAcceptedManagerFixture } from '../sprint32-all-issues-fixtures.js'
import {
  persistSprint32AcceptedManagerState,
  readSprint32AcceptedManagerMetadata,
  type Sprint32AcceptedManagerMetadata,
} from './sprint32-manager-proof-state'

type OwnerRestaurantListItem = {
  id: string
  name: string
}

type OwnerRestaurantListResponse = {
  restaurants: ReadonlyArray<OwnerRestaurantListItem>
}

type ManagerInviteFixture = {
  email: string
  firstName: string
  lastName: string
  name: string
  password: string
}

type AcceptedManagerProvisioning = {
  invitationUrl: string
  inviteFixture: ManagerInviteFixture
  metadata: Sprint32AcceptedManagerMetadata
  token: string
}

export type Sprint32AcceptedManagerSession = {
  apiContext: APIRequestContext
  context: BrowserContext
  metadata: Sprint32AcceptedManagerMetadata
  page: Page
}

const acceptedManagerPassword = 'Task15Invite123!'
const acceptedManagerEmailPattern = /^sprint32-aligned-manager-.*@test\.local$/i

const mailpitHeaders = {
  Authorization: `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`,
}

function buildManagerInviteFixture(): ManagerInviteFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const firstName = 'Sprint32'
  const lastName = `Manager${uniqueSuffix}`

  return {
    email: `sprint32-aligned-manager-${uniqueSuffix}@test.local`,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    password: acceptedManagerPassword,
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
  return (
    method === 'POST' && responsePathEndsWith(url, OWNER_ENDPOINTS.restaurantManagers(restaurantId))
  )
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

  const restaurantsBody = (await restaurantsResponse.json()) as OwnerRestaurantListResponse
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

  let registerResponse = null

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const registerResponsePromise = waitForApiResponse(page, 'POST', /\/v1\/auth\/register$/)

    await page.getByRole('button', { name: 'Create account', exact: true }).click()

    registerResponse = await registerResponsePromise

    if (registerResponse.status() === 201) {
      break
    }

    if (registerResponse.status() !== 429 || attempt === 4) {
      break
    }

    const retryAfterHeader = await registerResponse.headerValue('retry-after')
    const retryAfterSeconds = Number.parseInt(retryAfterHeader ?? '', 10)
    const retryDelayMs = Number.isFinite(retryAfterSeconds)
      ? Math.max(retryAfterSeconds, 1) * 1000
      : (attempt + 1) * 10_000

    await page.waitForTimeout(retryDelayMs)
  }

  expect(
    registerResponse?.status(),
    `Accepted manager invitation registration failed at ${registerResponse?.url() ?? 'unknown endpoint'}`,
  ).toBe(201)

  await expect.poll(() => new URL(page.url()).pathname, { timeout: 60_000 }).not.toBe('/register')

  await expect(page).toHaveURL(new RegExp(`/invitation/${encodeURIComponent(token)}$`), {
    timeout: 60_000,
  })
}

async function waitForAcceptedManagerRoles(page: Page) {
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
    .toEqual(['CUSTOMER', 'MANAGER'])

  if (!settledSession) {
    throw new Error('Accepted manager roles never settled into the expected dual-role state.')
  }

  return settledSession
}

export async function waitForSprint32AcceptedManagerRolePicker(page: Page) {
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

  const storedSession = await waitForAcceptedManagerRoles(page)
  expect(storedSession.activeRole).toBeNull()

  await expect(page).toHaveURL(/\/role-picker$/)
  await expect(rolePickerHeading).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('CUSTOMER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('MANAGER', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible({
    timeout: 20_000,
  })
}

export async function provisionSprint32AcceptedManagerRolePickerState(
  browser: Browser,
  page: Page,
  workerStorageState: string,
  targetRestaurant: { restaurantId: string; restaurantName: string },
): Promise<AcceptedManagerProvisioning> {
  const inviteFixture = buildManagerInviteFixture()
  const restaurants = await navigateToOwnerManagers(page, workerStorageState)
  const selectedRestaurant =
    restaurants.find((restaurant) => restaurant.id === targetRestaurant.restaurantId) ??
    restaurants.find((restaurant) => restaurant.name === targetRestaurant.restaurantName)

  expect(
    selectedRestaurant,
    `Owner managers route must expose the target staff restaurant ${targetRestaurant.restaurantName}.`,
  ).toBeTruthy()

  const managersResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      responsePathEndsWith(
        response.url(),
        OWNER_ENDPOINTS.restaurantManagers(selectedRestaurant?.id ?? ''),
      ),
    { timeout: 20_000 },
  )
  const invitationsResponsePromise = page.waitForResponse(
    (response) => isOwnerInvitationsResponse(response.url(), response.request().method()),
    { timeout: 20_000 },
  )

  await selectRestaurantScope(page, selectedRestaurant?.name ?? '')

  const [managersResponse, invitationsResponse] = await Promise.all([
    managersResponsePromise,
    invitationsResponsePromise,
  ])
  expect(managersResponse.status()).toBe(200)
  expect(invitationsResponse.status()).toBe(200)

  await page.getByRole('button', { name: 'Invite Manager', exact: true }).click()

  const inviteDialog = page.getByRole('dialog')
  await expect(
    inviteDialog.getByRole('heading', { name: 'Invite a new Manager', exact: true }),
  ).toBeVisible()
  await inviteDialog.getByLabel('Manager name').fill(inviteFixture.name)
  await inviteDialog.getByLabel('Email address').fill(inviteFixture.email)

  const createManagerResponsePromise = page.waitForResponse(
    (response) =>
      isOwnerManagerCreateResponse(
        response.url(),
        response.request().method(),
        selectedRestaurant?.id ?? '',
      ),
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
      new RegExp(
        `^${playwrightHarnessEnv.baseURL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/invitation/${encodeURIComponent(token)}$`,
      ),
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
        responsePathEndsWith(response.url(), `/v1/invitations/${encodeURIComponent(token)}/accept`),
      { timeout: 20_000 },
    )
    await inviteePage.getByRole('button', { name: /accept(?: manager)? invitation/i }).click()

    const acceptInvitationResponse = await acceptInvitationResponsePromise
    expect(acceptInvitationResponse.status()).toBe(200)

    const storedSession = await waitForAcceptedManagerRoles(inviteePage)
    expect([...storedSession.roles].sort()).toEqual(['CUSTOMER', 'MANAGER'])

    const metadata = {
      managerEmail: inviteFixture.email,
      restaurantId: selectedRestaurant?.id ?? '',
      restaurantName: selectedRestaurant?.name ?? '',
      persistedAt: new Date().toISOString(),
    } satisfies Sprint32AcceptedManagerMetadata

    await persistSprint32AcceptedManagerState(inviteePage, {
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

export async function ensureSprint32AcceptedManagerRolePickerState(
  browser: Browser,
  page: Page,
  workerStorageState: string,
  targetRestaurant: { restaurantId: string; restaurantName: string },
) {
  const existingMetadata = readSprint32AcceptedManagerMetadata()

  if (
    existingMetadata &&
    existingMetadata.restaurantId === targetRestaurant.restaurantId &&
    existingMetadata.restaurantName === targetRestaurant.restaurantName
  ) {
    return existingMetadata
  }

  return (
    await provisionSprint32AcceptedManagerRolePickerState(
      browser,
      page,
      workerStorageState,
      targetRestaurant,
    )
  ).metadata
}

export async function restoreSprint32AcceptedManagerRolePickerState(browser: Browser) {
  const deadline = Date.now() + 180_000
  let lastFailure: string | null = null

  while (Date.now() < deadline) {
    const managerFixture = resolveSprint32PreferredAcceptedManagerFixture()
    const managerMetadata = managerFixture?.metadata ?? null

    if (!managerMetadata) {
      await new Promise((resolve) => {
        setTimeout(resolve, 1_000)
      })
      continue
    }

    const managerContext = await browser.newContext({
      storageState: managerFixture.storagePath,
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

      const storedAuthState = await readStoredAuthSession(managerPage)

      if (storedAuthState.user?.email !== managerMetadata.managerEmail) {
        throw new Error(
          `Sprint 32 accepted manager state belongs to ${storedAuthState.user?.email ?? 'unknown'} instead of ${managerMetadata.managerEmail}.`,
        )
      }

      if (storedAuthState.activeRole !== null) {
        throw new Error(
          'Sprint 32 accepted manager handoff should still be at role-picker without an active role.',
        )
      }

      return {
        managerContext,
        managerPage,
      }
    } catch (error) {
      await managerContext.close().catch(() => {})

      try {
        const freshManagerContext = await browser.newContext({ serviceWorkers: 'block' })
        const freshManagerPage = await freshManagerContext.newPage()

        await completeAppOwnedLogin(freshManagerPage, {
          email: managerMetadata.managerEmail,
          password: acceptedManagerPassword,
        })
        await waitForSprint32AcceptedManagerRolePicker(freshManagerPage)

        const storedAuthState = await readStoredAuthSession(freshManagerPage)

        if (storedAuthState.user?.email !== managerMetadata.managerEmail) {
          throw new Error(
            `Sprint 32 accepted manager live login belongs to ${storedAuthState.user?.email ?? 'unknown'} instead of ${managerMetadata.managerEmail}.`,
          )
        }

        return {
          managerContext: freshManagerContext,
          managerPage: freshManagerPage,
        }
      } catch (freshLoginError) {
        lastFailure =
          freshLoginError instanceof Error ? freshLoginError.message : String(freshLoginError)
        await new Promise((resolve) => {
          setTimeout(resolve, 1_000)
        })
      }
    }
  }

  throw new Error(
    `Sprint 32 accepted manager role-picker state could not be restored within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

export async function selectSprint32ManagerRole(page: Page) {
  const managerRoleOption = page.getByRole('radio', { name: /MANAGER/i }).first()
  const managerRoleCard = page.locator('label').filter({ has: managerRoleOption }).first()
  const continueButton = page.getByRole('button', { name: /^continue$/i }).first()

  await expect(managerRoleCard).toBeVisible({ timeout: 20_000 })
  await managerRoleCard.click()
  await expect(managerRoleOption).toHaveAttribute('aria-checked', 'true')
  await continueButton.click()
}

export async function createSprint32AcceptedManagerSession(
  browser: Browser,
): Promise<Sprint32AcceptedManagerSession> {
  const metadata = readSprint32AcceptedManagerMetadata()

  if (!metadata) {
    throw new Error(
      'Sprint 32 accepted manager metadata is missing. Provision the aligned manager role-picker state before creating a manager session.',
    )
  }

  const { managerContext, managerPage } = await restoreSprint32AcceptedManagerRolePickerState(browser)

  await selectSprint32ManagerRole(managerPage)
  await expect
    .poll(
      async () => (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      { timeout: 60_000 },
    )
    .toBe('MANAGER')

  const session = await readStoredAuthSession(managerPage)

  return {
    apiContext: await playwrightRequest.newContext({
      baseURL: playwrightHarnessEnv.baseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
        Authorization: `Bearer ${session.tokenSet.accessToken}`,
        'X-Cauppo-Active-Role': session.activeRole?.activeRoleSessionRef ?? '',
      },
    }),
    context: managerContext,
    metadata,
    page: managerPage,
  }
}
