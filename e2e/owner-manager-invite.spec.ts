import { type Page, type Response, test as base, expect } from '@playwright/test'

import {
  OWNER_ENDPOINTS,
  type OwnerCreateRestaurantManagerReceipt,
} from '../contracts/rest/owner.contract'
import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
  delayNextResponseDelivery,
  ensureOwnerRestaurantExists,
  observeMutationAsTimedOut,
  persistOwnerStorageState,
  reloadOwnerRoute,
  restoreOwnerRoute,
} from './owner-auth'

type OwnerRestaurantListItem = {
  id: string
  name: string
}

type OwnerRestaurantListResponse = {
  restaurants: ReadonlyArray<OwnerRestaurantListItem>
}

type OwnerRestaurantManager = {
  id: string
  roleId: string | null
  name: string
  email: string
  isActive: boolean
}

type OwnerRestaurantManagersResponse = {
  managers: ReadonlyArray<OwnerRestaurantManager>
}

type OwnerManagerInvitation = {
  invitationId: string
  email: string
  name: string
  role: string
  contextId: string
  status: string
  expiresAt: string
  createdAt: string
  cancelledAt?: string | null
}

type OwnerInvitationListResponse = {
  invitations: ReadonlyArray<OwnerManagerInvitation>
}

type ManagerInviteFixture = {
  email: string
  name: string
}

const pendingDateTimeFormatter = new Intl.DateTimeFormat('en-TN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const invitationDateFormatter = new Intl.DateTimeFormat('en-TN', {
  dateStyle: 'medium',
})
const dayInMilliseconds = 24 * 60 * 60 * 1000

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial' })

function buildManagerInviteFixture(): ManagerInviteFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  return {
    email: `owner-manager-${uniqueSuffix}@cauppo.test`,
    name: `Owner Manager ${uniqueSuffix}`,
  }
}

function formatPendingDateTime(value: string) {
  return pendingDateTimeFormatter.format(new Date(value))
}

function formatInvitationDate(value: string) {
  return invitationDateFormatter.format(new Date(value))
}

function formatInvitationValidityCopy(value: string, now = Date.now()) {
  const expiresAt = Date.parse(value)

  if (Number.isNaN(expiresAt)) {
    return 'Expiry unavailable'
  }

  if (expiresAt <= now) {
    return `Expired ${formatInvitationDate(value)}`
  }

  const daysRemaining = Math.max(1, Math.ceil((expiresAt - now) / dayInMilliseconds))

  return `In ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} (${formatInvitationDate(value)})`
}

function normalizeInvitationEmail(value: string) {
  return value.trim().toLowerCase()
}

function resolveInvitationTimestamp(value: string) {
  const parsed = Date.parse(value)

  return Number.isNaN(parsed) ? null : parsed
}

function isSameInvitationThread(left: OwnerManagerInvitation, right: OwnerManagerInvitation) {
  return (
    normalizeInvitationEmail(left.email) === normalizeInvitationEmail(right.email) &&
    left.role === right.role &&
    left.contextId === right.contextId
  )
}

function compareInvitationRecency(left: OwnerManagerInvitation, right: OwnerManagerInvitation) {
  const leftCreatedAt =
    resolveInvitationTimestamp(left.createdAt) ?? resolveInvitationTimestamp(left.expiresAt) ?? 0
  const rightCreatedAt =
    resolveInvitationTimestamp(right.createdAt) ?? resolveInvitationTimestamp(right.expiresAt) ?? 0

  if (leftCreatedAt !== rightCreatedAt) {
    return rightCreatedAt - leftCreatedAt
  }

  const leftExpiresAt = resolveInvitationTimestamp(left.expiresAt) ?? 0
  const rightExpiresAt = resolveInvitationTimestamp(right.expiresAt) ?? 0

  if (leftExpiresAt !== rightExpiresAt) {
    return rightExpiresAt - leftExpiresAt
  }

  return right.invitationId.localeCompare(left.invitationId)
}

function findLatestInvitationInThread(
  invitations: ReadonlyArray<OwnerManagerInvitation>,
  target: OwnerManagerInvitation,
) {
  return invitations
    .filter((invitation) => isSameInvitationThread(invitation, target))
    .sort(compareInvitationRecency)[0]
}

function hasInvitationAdvanced(previous: OwnerManagerInvitation, next: OwnerManagerInvitation) {
  if (previous.invitationId !== next.invitationId) {
    return true
  }

  const previousExpiresAt = resolveInvitationTimestamp(previous.expiresAt)
  const nextExpiresAt = resolveInvitationTimestamp(next.expiresAt)

  if (previousExpiresAt !== null && nextExpiresAt !== null && nextExpiresAt > previousExpiresAt) {
    return true
  }

  const previousCreatedAt = resolveInvitationTimestamp(previous.createdAt)
  const nextCreatedAt = resolveInvitationTimestamp(next.createdAt)

  return previousCreatedAt !== null && nextCreatedAt !== null && nextCreatedAt > previousCreatedAt
}

function getResponsePathname(response: Response): string {
  return new URL(response.url()).pathname
}

function responsePathEndsWith(response: Response, endpoint: string): boolean {
  return getResponsePathname(response).endsWith(endpoint)
}

function isOwnerRestaurantListResponse(response: Response): boolean {
  return (
    response.request().method() === 'GET' &&
    responsePathEndsWith(response, OWNER_ENDPOINTS.restaurants)
  )
}

function isOwnerInvitationsResponse(response: Response): boolean {
  return (
    response.request().method() === 'GET' &&
    responsePathEndsWith(response, OWNER_ENDPOINTS.invitations)
  )
}

function isOwnerManagersResponse(response: Response, restaurantId: string): boolean {
  return (
    response.request().method() === 'GET' &&
    responsePathEndsWith(response, OWNER_ENDPOINTS.restaurantManagers(restaurantId))
  )
}

function isOwnerManagerCreateResponse(response: Response, restaurantId: string): boolean {
  return (
    response.request().method() === 'POST' &&
    responsePathEndsWith(response, OWNER_ENDPOINTS.restaurantManagers(restaurantId))
  )
}

async function reloadOwnerManagersWorkspace(page: Page, workerStorageState: string) {
  const managersHeading = page.getByRole('heading', { name: 'Managers', exact: true })
  const restaurantsResponsePromise = page.waitForResponse(isOwnerRestaurantListResponse, {
    timeout: 20_000,
  })

  await restoreOwnerRoute(page, workerStorageState, {
    destination: '/owner/managers',
    readyLocator: managersHeading,
  })

  const restaurantsResponse = await restaurantsResponsePromise
  expect(restaurantsResponse.status()).toBe(200)

  await persistOwnerStorageState(page, workerStorageState)

  return (await restaurantsResponse.json()) as OwnerRestaurantListResponse
}

async function navigateToOwnerManagers(page: Page, workerStorageState: string) {
  const managersHeading = page.getByRole('heading', { name: 'Managers', exact: true })
  const restaurantsResponsePromise = page.waitForResponse(isOwnerRestaurantListResponse, {
    timeout: 20_000,
  })

  await restoreOwnerRoute(page, workerStorageState, {
    destination: '/owner/managers',
    readyLocator: managersHeading,
  })

  const restaurantsResponse = await restaurantsResponsePromise
  expect(restaurantsResponse.status()).toBe(200)

  let restaurantsBody = (await restaurantsResponse.json()) as OwnerRestaurantListResponse

  if (restaurantsBody.restaurants.length === 0) {
    await ensureOwnerRestaurantExists(page, workerStorageState)
    restaurantsBody = await reloadOwnerManagersWorkspace(page, workerStorageState)
    expect(restaurantsBody.restaurants.length).toBeGreaterThan(0)
  }

  await persistOwnerStorageState(page, workerStorageState)

  return restaurantsBody.restaurants
}

async function selectRestaurantScope(page: Page, restaurantName: string, duplicateIndex = 0) {
  await page.getByRole('combobox', { name: 'Restaurant Scope' }).click()
  await page.getByRole('option', { name: restaurantName, exact: true }).nth(duplicateIndex).click()
  await expect(page.getByRole('button', { name: 'Invite Manager', exact: true })).toBeEnabled()
}

test('Sprint 10 owner matrix: owner sends a manager invitation and expects pending visibility from the canonical invitations feed', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page)
  const inviteFixture = buildManagerInviteFixture()

  const restaurants =
    await test.step('restore the owner session and load the managers workspace', async () => {
      return navigateToOwnerManagers(page, workerStorageState)
    })

  const selectedRestaurant = restaurants[0]

  await test.step('select a restaurant scope and confirm the roster and pending feeds load', async () => {
    const managersResponsePromise = page.waitForResponse(
      (response) => isOwnerManagersResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )
    const invitationsResponsePromise = page.waitForResponse(isOwnerInvitationsResponse, {
      timeout: 20_000,
    })

    await selectRestaurantScope(page, selectedRestaurant.name)

    const [managersResponse, invitationsResponse] = await Promise.all([
      managersResponsePromise,
      invitationsResponsePromise,
    ])

    expect(managersResponse.status()).toBe(200)
    expect(invitationsResponse.status()).toBe(200)
  })

  await test.step('send a manager invitation and verify the pending row is backed by GET /v1/invitations', async () => {
    await page.getByRole('button', { name: 'Invite Manager', exact: true }).click()

    const sheet = page.getByRole('dialog')
    await expect(
      sheet.getByRole('heading', { name: 'Invite a new Manager', exact: true }),
    ).toBeVisible()

    await sheet.getByLabel('Manager name').fill(inviteFixture.name)
    await sheet.getByLabel('Email address').fill(inviteFixture.email)

    const createResponsePromise = page.waitForResponse(
      (response) => isOwnerManagerCreateResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )
    const invitationsRefreshPromise = page.waitForResponse(isOwnerInvitationsResponse, {
      timeout: 20_000,
    })

    await sheet.getByRole('button', { name: 'Send Invitation', exact: true }).click()

    const [createResponse, invitationsRefreshResponse] = await Promise.all([
      createResponsePromise,
      invitationsRefreshPromise,
    ])

    expect(createResponse.status()).toBe(201)

    const createBody = (await createResponse.json()) as OwnerCreateRestaurantManagerReceipt &
      Record<string, unknown>
    expect(createBody).toMatchObject({
      email: inviteFixture.email,
      isActive: false,
      name: inviteFixture.name,
      restaurantId: selectedRestaurant.id,
      role: 'MANAGER',
      status: 'PENDING',
    })
    expect(createBody).not.toHaveProperty('expiresAt')

    expect(invitationsRefreshResponse.status()).toBe(200)

    const invitationsBody = (await invitationsRefreshResponse.json()) as OwnerInvitationListResponse
    const pendingInvite = invitationsBody.invitations.find(
      (invitation) => invitation.email === inviteFixture.email,
    )

    expect(pendingInvite).toMatchObject({
      contextId: selectedRestaurant.id,
      email: inviteFixture.email,
      name: inviteFixture.name,
      role: 'MANAGER',
      status: 'PENDING',
    })
    expect(typeof pendingInvite?.expiresAt).toBe('string')

    if (!pendingInvite) {
      throw new Error(`Expected a pending invitation for ${inviteFixture.email}.`)
    }

    await expect(sheet.getByText('Invitation sent', { exact: true })).toBeVisible()
    await expect(page.getByText('Sent invitations refreshed', { exact: true })).toBeVisible()

    await sheet.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(sheet).toBeHidden()

    const pendingRow = page.getByRole('row').filter({
      has: page.getByText(inviteFixture.email, { exact: true }),
    })

    await expect(pendingRow).toBeVisible()
    await expect(pendingRow).toContainText(inviteFixture.name)
    await expect(pendingRow).toContainText('Pending')
    await expect(pendingRow).toContainText(formatInvitationValidityCopy(pendingInvite.expiresAt))
    await expect(pendingRow).toContainText('Cancel Invite')
    await expect(pendingRow).toContainText('Resend Invite')
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors)
})

test('Sprint 10 owner matrix: owner retries an uncertain manager invitation outcome and requires an authoritative owner-only final-state read', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page)
  const inviteFixture = buildManagerInviteFixture()

  const restaurants =
    await test.step('restore the owner session and load the managers workspace', async () => {
      return navigateToOwnerManagers(page, workerStorageState)
    })

  const selectedRestaurant = restaurants[0]

  await test.step('select a restaurant scope and load both owner-only read contracts', async () => {
    const managersResponsePromise = page.waitForResponse(
      (response) => isOwnerManagersResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )
    const invitationsResponsePromise = page.waitForResponse(isOwnerInvitationsResponse, {
      timeout: 20_000,
    })

    await selectRestaurantScope(page, selectedRestaurant.name)

    const [managersResponse, invitationsResponse] = await Promise.all([
      managersResponsePromise,
      invitationsResponsePromise,
    ])

    expect(managersResponse.status()).toBe(200)
    expect(invitationsResponse.status()).toBe(200)
  })

  await test.step('treat the first live invite mutation as uncertain before its response is observed', async () => {
    await page.getByRole('button', { name: 'Invite Manager', exact: true }).click()

    const sheet = page.getByRole('dialog')
    await expect(
      sheet.getByRole('heading', { name: 'Invite a new Manager', exact: true }),
    ).toBeVisible()

    await sheet.getByLabel('Manager name').fill(inviteFixture.name)
    await sheet.getByLabel('Email address').fill(inviteFixture.email)

    const createResponsePromise = page.waitForResponse(
      (response) => isOwnerManagerCreateResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )
    const postCreateManagersRefreshPromise = page
      .waitForResponse((response) => isOwnerManagersResponse(response, selectedRestaurant.id), {
        timeout: 20_000,
      })
      .catch(() => null)
    const postCreateInvitationsRefreshPromise = page
      .waitForResponse(isOwnerInvitationsResponse, { timeout: 20_000 })
      .catch(() => null)
    const clearDelayedResponse = await delayNextResponseDelivery(page, {
      delayMs: 150,
      method: 'POST',
      pathname: `/api${OWNER_ENDPOINTS.restaurantManagers(selectedRestaurant.id)}`,
    })

    try {
      await sheet.getByRole('button', { name: 'Send Invitation', exact: true }).click()

      const observation = await observeMutationAsTimedOut(page, createResponsePromise, 25)
      expect(
        observation,
        'Expected to hit the uncertain-outcome boundary before the initial manager invite response resolved.',
      ).toBe('timed-out')

      const createResponse = await createResponsePromise
      expect(createResponse.status()).toBe(201)

      const createBody = (await createResponse.json()) as OwnerCreateRestaurantManagerReceipt &
        Record<string, unknown>
      expect(createBody).toMatchObject({
        email: inviteFixture.email,
        isActive: false,
        name: inviteFixture.name,
        restaurantId: selectedRestaurant.id,
        role: 'MANAGER',
        status: 'PENDING',
      })
      expect(createBody).not.toHaveProperty('expiresAt')

      const [postCreateManagersRefresh, postCreateInvitationsRefresh] = await Promise.all([
        postCreateManagersRefreshPromise,
        postCreateInvitationsRefreshPromise,
      ])

      if (postCreateManagersRefresh) {
        expect(postCreateManagersRefresh.status()).toBe(200)
      }

      if (postCreateInvitationsRefresh) {
        expect(postCreateInvitationsRefresh.status()).toBe(200)
      }
    } finally {
      await clearDelayedResponse()
    }
  })

  await test.step('reload the workspace and require the next owner-only reads to reveal the authoritative state', async () => {
    await reloadOwnerManagersWorkspace(page, workerStorageState)

    const managersReadPromise = page.waitForResponse(
      (response) => isOwnerManagersResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )
    const invitationsReadPromise = page.waitForResponse(isOwnerInvitationsResponse, {
      timeout: 20_000,
    })

    await selectRestaurantScope(page, selectedRestaurant.name)

    const [managersReadResponse, invitationsReadResponse] = await Promise.all([
      managersReadPromise,
      invitationsReadPromise,
    ])

    expect(managersReadResponse.status()).toBe(200)
    expect(invitationsReadResponse.status()).toBe(200)

    const managersBody = (await managersReadResponse.json()) as OwnerRestaurantManagersResponse
    const invitationsBody = (await invitationsReadResponse.json()) as OwnerInvitationListResponse
    const pendingInvite = invitationsBody.invitations.find(
      (invitation) =>
        invitation.email === inviteFixture.email &&
        invitation.contextId === selectedRestaurant.id &&
        invitation.role === 'MANAGER' &&
        invitation.status === 'PENDING',
    )

    if (pendingInvite) {
      const pendingRow = page.getByRole('row').filter({
        has: page.getByText(inviteFixture.email, { exact: true }),
      })

      await expect(pendingRow).toBeVisible()
      await expect(pendingRow).toContainText(formatInvitationValidityCopy(pendingInvite.expiresAt))
      return
    }

    await page.getByRole('button', { name: 'Invite Manager', exact: true }).click()

    const retrySheet = page.getByRole('dialog')
    await expect(
      retrySheet.getByRole('heading', { name: 'Invite a new Manager', exact: true }),
    ).toBeVisible()

    await retrySheet.getByLabel('Manager name').fill(inviteFixture.name)
    await retrySheet.getByLabel('Email address').fill(inviteFixture.email)

    const retryCreateResponsePromise = page.waitForResponse(
      (response) => isOwnerManagerCreateResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )

    await retrySheet.getByRole('button', { name: 'Send Invitation', exact: true }).click()

    const retryCreateResponse = await retryCreateResponsePromise

    if (retryCreateResponse.status() === 201) {
      throw new Error(
        `Authoritative owner final state missing after uncertain invite outcome for ${inviteFixture.email}: rerun returned a second 201 write receipt instead of pending or roster visibility.`,
      )
    }

    const retryErrorBody = (await retryCreateResponse.json()) as Record<string, unknown>
    expect(retryCreateResponse.status()).toBe(409)
    expect(retryErrorBody).toMatchObject({
      code: 'ALREADY_MANAGER',
    })

    await reloadOwnerManagersWorkspace(page, workerStorageState)

    const rosterResponsePromise = page.waitForResponse(
      (response) => isOwnerManagersResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )
    const pendingResponsePromise = page.waitForResponse(isOwnerInvitationsResponse, {
      timeout: 20_000,
    })

    await selectRestaurantScope(page, selectedRestaurant.name)

    const [rosterResponse, pendingResponse] = await Promise.all([
      rosterResponsePromise,
      pendingResponsePromise,
    ])

    expect(rosterResponse.status()).toBe(200)
    expect(pendingResponse.status()).toBe(200)

    const rosterBody = (await rosterResponse.json()) as OwnerRestaurantManagersResponse
    const rosterManager = rosterBody.managers.find(
      (manager) => manager.email === inviteFixture.email,
    )

    expect(
      rosterManager,
      `Expected ${inviteFixture.email} to resolve into the assignment roster after an ALREADY_MANAGER retry result.`,
    ).toBeTruthy()

    if (!rosterManager) {
      throw new Error(
        `Expected ${inviteFixture.email} to resolve into the assignment roster after an ALREADY_MANAGER retry result.`,
      )
    }

    await page
      .getByRole('tab', {
        name: rosterManager.isActive ? 'Active Roster' : 'Inactive Roster',
      })
      .click()
    await expect(page.getByText(inviteFixture.email, { exact: true })).toBeVisible()
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors)
})

test('Sprint 10 owner matrix: owner resends a pending or expired manager invitation inline and keeps roster visibility assignment-only', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page)

  const restaurants =
    await test.step('restore the owner session and load the managers workspace', async () => {
      return navigateToOwnerManagers(page, workerStorageState)
    })

  const selectedRestaurant = restaurants[0]
  let resendTargetInvitation: OwnerManagerInvitation

  const rosterSeed =
    await test.step('select a restaurant scope and load assignment roster plus canonical invitations', async () => {
      const managersResponsePromise = page.waitForResponse(
        (response) => isOwnerManagersResponse(response, selectedRestaurant.id),
        { timeout: 20_000 },
      )
      const invitationsResponsePromise = page.waitForResponse(isOwnerInvitationsResponse, {
        timeout: 20_000,
      })

      await selectRestaurantScope(page, selectedRestaurant.name)

      const [managersResponse, invitationsResponse] = await Promise.all([
        managersResponsePromise,
        invitationsResponsePromise,
      ])

      expect(managersResponse.status()).toBe(200)
      expect(invitationsResponse.status()).toBe(200)

      return {
        invitations: (await invitationsResponse.json()) as OwnerInvitationListResponse,
        managers: (await managersResponse.json()) as OwnerRestaurantManagersResponse,
      }
    })

  const rosterAnchor = rosterSeed.managers.managers[0] ?? null
  const expiredInvitation = rosterSeed.invitations.invitations.find(
    (invitation) =>
      invitation.contextId === selectedRestaurant.id &&
      invitation.role === 'MANAGER' &&
      invitation.status === 'EXPIRED',
  )

  await test.step('confirm the roster remains visible and separate from invitation rows', async () => {
    await expect(page.getByRole('heading', { name: 'Manager Roster', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Active Roster', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Inactive Roster', exact: true })).toBeVisible()

    if (rosterAnchor) {
      await page
        .getByRole('tab', {
          name: rosterAnchor.isActive ? 'Active Roster' : 'Inactive Roster',
          exact: true,
        })
        .click()
      await expect(page.getByText(rosterAnchor.email, { exact: true })).toBeVisible()
    }

    if (rosterAnchor) {
      await expect(
        page.getByRole('row').filter({ has: page.getByText(rosterAnchor.email, { exact: true }) }),
      ).not.toContainText('Cancel Invite')
    }
  })

  await test.step('prepare a live pending or expired invitation row for inline resend', async () => {
    if (expiredInvitation) {
      resendTargetInvitation = expiredInvitation

      const expiredRow = page.getByRole('row').filter({
        has: page.getByText(expiredInvitation.email, { exact: true }),
      })

      await expect(expiredRow).toHaveCount(1)
      await expect(expiredRow).toContainText('Expired')
      await expect(expiredRow).toContainText(
        `Expired ${formatInvitationDate(expiredInvitation.expiresAt)}`,
      )
    } else {
      const inviteFixture = buildManagerInviteFixture()

      await page.getByRole('button', { name: 'Invite Manager', exact: true }).click()

      const sheet = page.getByRole('dialog')
      await expect(
        sheet.getByRole('heading', { name: 'Invite a new Manager', exact: true }),
      ).toBeVisible()

      await sheet.getByLabel('Manager name').fill(inviteFixture.name)
      await sheet.getByLabel('Email address').fill(inviteFixture.email)

      const createResponsePromise = page.waitForResponse(
        (response) => isOwnerManagerCreateResponse(response, selectedRestaurant.id),
        { timeout: 20_000 },
      )
      const invitationsRefreshPromise = page.waitForResponse(isOwnerInvitationsResponse, {
        timeout: 20_000,
      })

      await sheet.getByRole('button', { name: 'Send Invitation', exact: true }).click()

      const [createResponse, invitationsRefreshResponse] = await Promise.all([
        createResponsePromise,
        invitationsRefreshPromise,
      ])

      expect(createResponse.status()).toBe(201)

      const createBody = (await createResponse.json()) as OwnerCreateRestaurantManagerReceipt &
        Record<string, unknown>
      expect(createBody).toMatchObject({
        email: inviteFixture.email,
        isActive: false,
        name: inviteFixture.name,
        restaurantId: selectedRestaurant.id,
        role: 'MANAGER',
        status: 'PENDING',
      })
      expect(createBody).not.toHaveProperty('expiresAt')

      expect(invitationsRefreshResponse.status()).toBe(200)

      const invitationsBody =
        (await invitationsRefreshResponse.json()) as OwnerInvitationListResponse
      const pendingInvitation = invitationsBody.invitations.find(
        (invitation) =>
          invitation.email === inviteFixture.email &&
          invitation.contextId === selectedRestaurant.id &&
          invitation.role === 'MANAGER' &&
          invitation.status === 'PENDING',
      )

      expect(pendingInvitation).toBeTruthy()

      resendTargetInvitation = pendingInvitation as OwnerManagerInvitation

      await expect(sheet.getByText('Invitation sent', { exact: true })).toBeVisible()
      await sheet.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(sheet).toBeHidden()

      const pendingRow = page.getByRole('row').filter({
        has: page.getByText(inviteFixture.email, { exact: true }),
      })

      await expect(pendingRow).toHaveCount(1)
      await expect(pendingRow).toContainText('Pending')
      await expect(pendingRow).toContainText('Resend Invite')
      await expect(pendingRow).toContainText('Cancel Invite')
    }

    await expect(page.getByText(resendTargetInvitation.email, { exact: true })).toHaveCount(1)
  })

  await test.step('resend using the explicit lifecycle confirmation without opening the invite sheet', async () => {
    const invitationRow = page.getByRole('row').filter({
      has: page.getByText(resendTargetInvitation.email, { exact: true }),
    })

    await expect(invitationRow).toHaveCount(1)

    const resendResponsePromise = page.waitForResponse(
      (response) => isOwnerManagerCreateResponse(response, selectedRestaurant.id),
      { timeout: 20_000 },
    )
    const firstInvitationsReadPromise = page.waitForResponse(isOwnerInvitationsResponse, {
      timeout: 20_000,
    })

    await invitationRow.getByRole('button', { name: 'Resend Invite', exact: true }).click()

    const resendDialog = page.getByRole('alertdialog')
    await expect(resendDialog).toBeVisible()
    await expect(resendDialog).toContainText('fresh 7-day manager invitation')
    await expect(
      page.getByRole('heading', { name: 'Invite a new Manager', exact: true }),
    ).toHaveCount(0)

    await resendDialog.getByRole('button', { name: 'Resend Invitation', exact: true }).click()

    await expect(
      invitationRow.getByRole('button', { name: 'Resending...', exact: true }),
    ).toBeVisible()
    await expect(resendDialog).toBeHidden()

    const [resendResponse, firstInvitationsReadResponse] = await Promise.all([
      resendResponsePromise,
      firstInvitationsReadPromise,
    ])

    expect(resendResponse.status()).toBe(201)
    expect(resendResponse.request().postDataJSON()).toEqual({
      email: resendTargetInvitation.email,
      name: resendTargetInvitation.name,
    })

    expect(firstInvitationsReadResponse.status()).toBe(200)

    let refreshedInvitationsBody =
      (await firstInvitationsReadResponse.json()) as OwnerInvitationListResponse
    let refreshedInvitation = findLatestInvitationInThread(
      refreshedInvitationsBody.invitations,
      resendTargetInvitation,
    )

    if (
      !refreshedInvitation ||
      !hasInvitationAdvanced(resendTargetInvitation, refreshedInvitation)
    ) {
      const secondInvitationsReadResponse = await page.waitForResponse(isOwnerInvitationsResponse, {
        timeout: 20_000,
      })

      expect(secondInvitationsReadResponse.status()).toBe(200)

      refreshedInvitationsBody =
        (await secondInvitationsReadResponse.json()) as OwnerInvitationListResponse
      refreshedInvitation = findLatestInvitationInThread(
        refreshedInvitationsBody.invitations,
        resendTargetInvitation,
      )
    }

    expect(refreshedInvitation).toBeTruthy()
    expect(
      hasInvitationAdvanced(resendTargetInvitation, refreshedInvitation as OwnerManagerInvitation),
    ).toBe(true)
    expect(refreshedInvitation).toMatchObject({
      contextId: selectedRestaurant.id,
      email: resendTargetInvitation.email,
      name: resendTargetInvitation.name,
      role: 'MANAGER',
      status: 'PENDING',
    })

    const lifecycleRows = page.getByRole('row').filter({
      has: page.getByText(resendTargetInvitation.email, { exact: true }),
    })
    const updatedInvitationRow = lifecycleRows.filter({
      has: page.getByText('Fresh validity window confirmed from the latest invitation read.', {
        exact: true,
      }),
    })

    await expect(lifecycleRows).toHaveCount(2)
    await expect(updatedInvitationRow).toHaveCount(1)
    await expect(updatedInvitationRow).toContainText('Pending')
    await expect(updatedInvitationRow).toContainText('In 7 days')
    await expect(updatedInvitationRow).toContainText(
      'Fresh validity window confirmed from the latest invitation read.',
    )
    await expect(
      updatedInvitationRow.getByRole('button', { name: 'Cancel Invite', exact: true }),
    ).toBeVisible()

    if (rosterAnchor) {
      await page
        .getByRole('tab', {
          name: rosterAnchor.isActive ? 'Active Roster' : 'Inactive Roster',
          exact: true,
        })
        .click()
      await expect(page.getByText(rosterAnchor.email, { exact: true })).toBeVisible()
    }
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors)
})
