import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  type Browser,
  type Fixtures,
  type Locator,
  type Page,
  type Request as PlaywrightRequest,
  type PlaywrightTestArgs,
  type PlaywrightTestOptions,
  type PlaywrightWorkerArgs,
  type PlaywrightWorkerOptions,
  type Response,
  type Route,
  expect,
  request,
} from '@playwright/test'

import type {
  AuthActiveRoleSessionSuccessResponse,
  AuthAppOwnedLoginSuccessResponse,
  AuthMyRolesSuccessResponse,
  AuthUserSummary,
  RolePayload,
} from '../contracts/rest/auth.contract'
import {
  beginAppOwnedLogin,
  selectOwnerRole,
  waitForSettledOwnerBootstrap,
} from './phase-3-auth-proof'
import { ownerSuiteIdentity, playwrightHarnessEnv } from './test-env.js'

export const ownerEmail = ownerSuiteIdentity.email
export const ownerPassword = ownerSuiteIdentity.password

const playwrightBaseUrl = playwrightHarnessEnv.baseURL
const authStorageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '.auth')
const ownerStorageStateLockPath = path.join(authStorageDirectory, 'owner-shared.lock')
const AUTH_STORAGE_KEY = 'cauppo_auth_v1'
const AUTH_STORAGE_VERSION = 3
const OWNER_STORAGE_FIXTURE_TIMEOUT_MS = 120_000
const OWNER_STORAGE_LOCK_STALE_MS = 2 * 60_000
const OWNER_STORAGE_WAIT_STEP_MS = 500

type StoredAuthSession = {
  version: typeof AUTH_STORAGE_VERSION
  tokenSet: AuthAppOwnedLoginSuccessResponse['session']['tokenSet']
  binding: AuthAppOwnedLoginSuccessResponse['session']['binding']
  roles: RolePayload[]
  activeRole: AuthActiveRoleSessionSuccessResponse | null
  user: AuthUserSummary | null
}

type StorageStateLocalStorageEntry = {
  name?: string
  value?: string
}

type StorageStateOrigin = {
  origin?: string
  localStorage?: StorageStateLocalStorageEntry[]
}

type PersistedStorageState = {
  origins?: StorageStateOrigin[]
}

type PersistedStorageStateValidationResult = { ok: true } | { ok: false; reason: string }

type ReleaseLock = () => void

type OwnerStorageStatePath = Extract<PlaywrightTestOptions['storageState'], string>

type OwnerStorageStateWorkerFixtures = {
  workerStorageState: OwnerStorageStatePath
}

type OwnerStorageStateFixtures = Fixtures<
  { storageState: OwnerStorageStatePath },
  OwnerStorageStateWorkerFixtures,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
>

export type RuntimeCollectors = {
  consoleErrors: string[]
  pageErrors: string[]
  requestFailures: string[]
  serverErrors: string[]
  unauthorizedResponses: string[]
}

const GENERIC_NOT_FOUND_CONSOLE_ERROR =
  'Failed to load resource: the server responded with a status of 404 (Not Found)'

type EnsureOwnerRouteOptions = {
  destination: string
  readyLocator: Locator
}

type OwnerRouteRecoveryState = 'login' | 'owner-route' | 'role-picker'

type OwnerProfileWorkspaceNavigationOptions = {
  cardTitle: string
  destination: string
  readyLocator: Locator
}

type RuntimeCollectorOptions = {
  trackUnauthorizedResponses?: boolean
}

type DelayedResponseOptions = {
  delayMs: number
  method: 'POST' | 'PUT'
  pathname: string
}

export type OwnerRestaurantCreateFixture = {
  name: string
  address: string
  phone: string
  description: string
  logoImageUrl: string
  coverImageUrl: string
  timezone: 'Europe/Paris'
  serviceMode: 'SELF_SERVICE'
  mondayOpen: string
  mondayClose: string
}

type OwnerRestaurantListReadResponse = {
  restaurants: Array<{
    id: string
    name: string
  }>
}

type OwnerRestaurantCreateResponse = {
  id: string
  name: string
}

export type OwnerRestaurantPreconditionResult = {
  created: boolean
  restaurantId: string
  restaurantName: string
}

type EnsureOwnerRestaurantExistsOptions = {
  forceCreate?: boolean
}

function delay(milliseconds: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

function buildStoredAuthSession({
  activeRole,
  binding,
  roles,
  tokenSet,
  user,
}: {
  activeRole: AuthActiveRoleSessionSuccessResponse | null
  binding: AuthAppOwnedLoginSuccessResponse['session']['binding']
  roles: RolePayload[]
  tokenSet: AuthAppOwnedLoginSuccessResponse['session']['tokenSet']
  user: AuthUserSummary | null
}): StoredAuthSession {
  return {
    version: AUTH_STORAGE_VERSION,
    tokenSet,
    binding,
    roles,
    activeRole,
    user,
  }
}

function prioritizeSelectedRole(
  selectedRole: RolePayload,
  roles: readonly RolePayload[],
): RolePayload[] {
  return [selectedRole, ...roles.filter((role) => role.roleId !== selectedRole.roleId)]
}

function buildAppUrl(baseURL: string, routePath: string): string {
  return new URL(routePath, baseURL).toString()
}

export function buildOwnerRestaurantCreateFixture(): OwnerRestaurantCreateFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  return {
    name: `Owner E2E Bistro ${uniqueSuffix}`,
    address: `88 Verification Avenue ${uniqueSuffix}, Tunis`,
    phone: '+216 71 555 010',
    description: `Real-stack owner restaurant verification ${uniqueSuffix}`,
    logoImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${uniqueSuffix}/logo.png`,
    coverImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${uniqueSuffix}/cover.png`,
    timezone: 'Europe/Paris',
    serviceMode: 'SELF_SERVICE',
    mondayOpen: '10:00',
    mondayClose: '22:00',
  }
}

function buildWorkerStorageStatePath(workerIndex: number): string {
  return path.join(authStorageDirectory, `owner-worker-${workerIndex}.json`)
}

function buildLoginUrl(baseURL: string): string {
  return buildAppUrl(baseURL, '/login')
}

function describeOwnerIdentityRecord() {
  return `${ownerSuiteIdentity.recordPath} and ${ownerSuiteIdentity.envFilePath}`
}

function removePersistedOwnerStorageState(storageStatePath: string) {
  fs.rmSync(storageStatePath, { force: true })
}

function assertRecordedOwnerRole(role: RolePayload | undefined, context: string) {
  if (!role || role.role !== 'OWNER') {
    throw new Error(`${context} must resolve an OWNER role from ${describeOwnerIdentityRecord()}.`)
  }

  if (role.roleId !== ownerSuiteIdentity.ownerRoleId) {
    throw new Error(
      `${context} returned OWNER roleId ${role.roleId}; expected ${ownerSuiteIdentity.ownerRoleId} from ${describeOwnerIdentityRecord()}.`,
    )
  }

  if (role.contextId !== ownerSuiteIdentity.organizationId) {
    throw new Error(
      `${context} returned OWNER contextId ${role.contextId}; expected ${ownerSuiteIdentity.organizationId} from ${describeOwnerIdentityRecord()}.`,
    )
  }

  if (role.contextName !== ownerSuiteIdentity.organizationName) {
    throw new Error(
      `${context} returned OWNER contextName ${role.contextName ?? '<missing>'}; expected ${ownerSuiteIdentity.organizationName} from ${describeOwnerIdentityRecord()}.`,
    )
  }
}

function assertRecordedOwnerUser(user: AuthUserSummary | null | undefined, context: string) {
  if (!user?.email) {
    throw new Error(`${context} did not include an authenticated user email.`)
  }

  if (user.email !== ownerSuiteIdentity.email) {
    throw new Error(
      `${context} authenticated ${user.email}; expected ${ownerSuiteIdentity.email} from ${describeOwnerIdentityRecord()}.`,
    )
  }
}

function parseStoredAuthSession(storageStatePath: string): StoredAuthSession | null {
  const rawState = fs.readFileSync(storageStatePath, 'utf8')
  const parsedState = JSON.parse(rawState) as PersistedStorageState
  const storageOrigin = parsedState.origins?.find(
    (origin) => origin.origin === new URL(playwrightBaseUrl).origin,
  )
  const authEntry = storageOrigin?.localStorage?.find((entry) => entry.name === AUTH_STORAGE_KEY)

  if (!authEntry?.value) {
    return null
  }

  return JSON.parse(authEntry.value) as StoredAuthSession
}

function validatePersistedOwnerStorageState(
  storageStatePath: string,
): PersistedStorageStateValidationResult {
  try {
    const rawState = fs.readFileSync(storageStatePath, 'utf8')
    const parsedState = JSON.parse(rawState) as PersistedStorageState
    const expectedOrigin = new URL(playwrightBaseUrl).origin
    const storageOrigin = parsedState.origins?.find((origin) => origin.origin === expectedOrigin)

    if (!storageOrigin) {
      return {
        ok: false,
        reason: `Persisted owner storage state ${storageStatePath} targets a stale origin. Expected ${expectedOrigin}.`,
      }
    }

    const authEntry = storageOrigin.localStorage?.find((entry) => entry.name === AUTH_STORAGE_KEY)

    if (!authEntry?.value) {
      return {
        ok: false,
        reason: `Persisted owner storage state ${storageStatePath} does not contain ${AUTH_STORAGE_KEY} for ${expectedOrigin}.`,
      }
    }

    const storedSession = JSON.parse(authEntry.value) as StoredAuthSession

    assertRecordedOwnerUser(storedSession.user, `Persisted owner storage state ${storageStatePath}`)
    assertRecordedOwnerRole(
      storedSession.roles.find((role) => role.role === 'OWNER'),
      `Persisted owner storage state ${storageStatePath}`,
    )

    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : String(error),
    }
  }
}

function matchesDestinationPath(pathname: string, destination: string) {
  return pathname === destination || pathname === `${destination}/`
}

function isOwnerPath(pathname: string) {
  return /\/owner(?:\/|$)/.test(pathname)
}

function isLoginPath(pathname: string) {
  return /\/login(?:\/|$)/.test(pathname)
}

function isRolePickerPath(pathname: string) {
  return /\/role-picker(?:\/|$)/.test(pathname)
}

function isExpectedAuthNavigationRequestFailure(request: PlaywrightRequest) {
  const failureText = request.failure()?.errorText

  if (!failureText) {
    return false
  }

  const requestUrl = new URL(request.url())

  return (
    requestUrl.origin === 'http://app.cauppo.localhost' &&
    failureText === 'net::ERR_ABORTED' &&
    request.method() === 'GET' &&
    requestUrl.pathname.startsWith('/api/v1/owner/')
  )
}

export function isOwnerRestaurantsListResponse(response: Response) {
  return (
    response.request().method() === 'GET' &&
    /\/v1\/owner\/restaurants$/.test(new URL(response.url()).pathname)
  )
}

export function isOwnerRestaurantCreateResponse(response: Response) {
  return (
    response.request().method() === 'POST' &&
    /\/v1\/owner\/restaurants$/.test(new URL(response.url()).pathname)
  )
}

export async function openOwnerRestaurantCreateSheet(page: Page) {
  await expect(page).toHaveURL(/\/owner\/restaurants$/)
  await page.getByRole('button', { name: 'Create Restaurant', exact: true }).click()

  const sheet = page.getByRole('dialog')

  await expect(sheet.getByRole('heading', { name: 'Create Restaurant', exact: true })).toBeVisible()
  await expect(sheet.getByLabel('Restaurant Name')).toBeVisible()
  await expect(sheet.getByLabel('Address')).toBeVisible()
  await expect(sheet.getByLabel('Phone Number')).toBeVisible()
  await expect(sheet.getByRole('combobox', { name: 'Timezone' })).toBeVisible()
  await expect(sheet.getByRole('combobox', { name: 'Service Mode' })).toBeVisible()
  await expect(sheet.getByLabel('Logo Image URL')).toBeVisible()
  await expect(sheet.getByLabel('Cover Image URL')).toBeVisible()
  await expect(sheet.getByLabel('Description')).toBeVisible()
  await expect(sheet.getByText('Opening Hours', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/owner\/restaurants$/)

  return sheet
}

export async function fillCanonicalOwnerRestaurantFields(
  page: Page,
  sheet: Locator,
  fixture: OwnerRestaurantCreateFixture,
) {
  await sheet.getByLabel('Restaurant Name').fill(fixture.name)
  await sheet.getByLabel('Address').fill(fixture.address)
  await sheet.getByLabel('Phone Number').fill(fixture.phone)
  await sheet.getByLabel('Logo Image URL').fill(fixture.logoImageUrl)
  await sheet.getByLabel('Cover Image URL').fill(fixture.coverImageUrl)
  await sheet.getByLabel('Description').fill(fixture.description)

  await sheet.getByRole('combobox', { name: 'Timezone' }).click()
  await page.getByRole('option', { name: fixture.timezone }).click()

  await sheet.getByRole('combobox', { name: 'Service Mode' }).click()
  await page.getByRole('option', { name: 'Self service' }).click()

  await page.locator('#opening-hours-monday').click()
  await page.locator('input[type="time"]').nth(0).fill(fixture.mondayOpen)
  await page.locator('input[type="time"]').nth(1).fill(fixture.mondayClose)
}

async function waitForOwnerRouteOrLogin(page: Page, readyLocator: Locator) {
  const loginEmailField = page.getByLabel('Email').first()
  const rolePickerOption = page.getByRole('radio').first()
  const rolePickerContinueButton = page.getByRole('button', { name: /^continue$/i }).first()
  let recoveryState: OwnerRouteRecoveryState | null = null

  await expect(async () => {
    if (await readyLocator.isVisible()) {
      recoveryState = 'owner-route'
      return
    }

    if (await loginEmailField.isVisible().catch(() => false)) {
      recoveryState = 'login'
      return
    }

    if (
      /\/role-picker(?:\/|$)/.test(new URL(page.url()).pathname) &&
      (await rolePickerOption.isVisible().catch(() => false)) &&
      (await rolePickerContinueButton.isVisible().catch(() => false))
    ) {
      recoveryState = 'role-picker'
      return
    }

    throw new Error(
      `Waiting for either the target owner route or the login page. Current URL: ${page.url()}`,
    )
  }).toPass({ timeout: 20_000 })

  if (!recoveryState) {
    throw new Error('Owner route recovery state was expected but not captured.')
  }

  return {
    loginEmailField,
    recoveryState,
  }
}

export function attachOwnerRuntimeCollectors(
  page: Page,
  options: RuntimeCollectorOptions = {},
): RuntimeCollectors {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const requestFailures: string[] = []
  const serverErrors: string[] = []
  const unauthorizedResponses: string[] = []

  page.on('console', (message) => {
    if (message.type() !== 'error') {
      return
    }

    consoleErrors.push(message.text())
  })

  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })

  page.on('requestfailed', (request) => {
    if (isExpectedAuthNavigationRequestFailure(request)) {
      return
    }

    requestFailures.push(
      `${request.method()} ${request.url()} :: ${request.failure()?.errorText ?? 'unknown failure'}`,
    )
  })

  page.on('response', (response) => {
    if (options.trackUnauthorizedResponses && response.status() === 401) {
      unauthorizedResponses.push(`${response.request().method()} ${response.url()}`)
    }

    if (response.status() < 500) {
      return
    }

    serverErrors.push(`${response.status()} ${response.request().method()} ${response.url()}`)
  })

  return {
    consoleErrors,
    pageErrors,
    requestFailures,
    serverErrors,
    unauthorizedResponses,
  }
}

export function assertNoOwnerRuntimeFailures(
  collectors: RuntimeCollectors,
  options: RuntimeCollectorOptions = {},
) {
  expect
    .soft(collectors.consoleErrors, `Console errors: ${collectors.consoleErrors.join(' | ')}`)
    .toEqual([])
  expect
    .soft(collectors.pageErrors, `Page errors: ${collectors.pageErrors.join(' | ')}`)
    .toEqual([])
  expect
    .soft(collectors.requestFailures, `Request failures: ${collectors.requestFailures.join(' | ')}`)
    .toEqual([])
  expect
    .soft(collectors.serverErrors, `Server errors: ${collectors.serverErrors.join(' | ')}`)
    .toEqual([])

  if (options.trackUnauthorizedResponses) {
    expect
      .soft(
        collectors.unauthorizedResponses,
        `Unauthorized responses: ${collectors.unauthorizedResponses.join(' | ')}`,
      )
      .toEqual([])
  }
}

export function consumeExpectedActiveRoleRefreshSessionNotFoundConsoleError(
  collectors: RuntimeCollectors,
  response: Response,
  errorCode: string,
) {
  const responseUrl = new URL(response.url())

  if (
    response.request().method() !== 'POST' ||
    response.status() !== 404 ||
    !responseUrl.pathname.endsWith('/v1/auth/active-role/refresh') ||
    errorCode !== 'SESSION_NOT_FOUND'
  ) {
    return
  }

  const expectedConsoleIndex = collectors.consoleErrors.indexOf(GENERIC_NOT_FOUND_CONSOLE_ERROR)

  if (expectedConsoleIndex !== -1) {
    collectors.consoleErrors.splice(expectedConsoleIndex, 1)
  }
}

export async function observeMutationAsTimedOut(
  page: Page,
  responsePromise: Promise<Response>,
  timeoutMs: number,
) {
  return Promise.race([
    responsePromise.then(() => 'completed' as const),
    page.waitForTimeout(timeoutMs).then(() => 'timed-out' as const),
  ])
}

export async function delayNextResponseDelivery(page: Page, options: DelayedResponseOptions) {
  let hasDelayedResponse = false
  const urlPattern = `**${options.pathname}`

  const handler = async (route: Route) => {
    const request = route.request()

    if (
      hasDelayedResponse ||
      request.method() !== options.method ||
      new URL(request.url()).pathname !== options.pathname
    ) {
      await route.continue()
      return
    }

    hasDelayedResponse = true

    const response = await route.fetch()
    await delay(options.delayMs)
    await route.fulfill({ response })
  }

  await page.route(urlPattern, handler)

  return async () => {
    await page.unroute(urlPattern, handler)
  }
}

export async function loginAsOwner(page: Page, storageStatePath: string, destination = '/owner') {
  await bootstrapOwnerViaAppOwnedLogin(page, playwrightBaseUrl, 'Browser-driven owner login')

  if (!matchesDestinationPath(new URL(page.url()).pathname, destination)) {
    await page.goto(destination)
  }

  await waitForOwnerAuthResolution(page)
  await persistOwnerStorageState(page, storageStatePath)
}

async function bootstrapOwnerViaAppOwnedLogin(page: Page, baseURL: string, context: string) {
  await page.goto(buildLoginUrl(baseURL))
  await beginAppOwnedLogin(page, {
    email: ownerSuiteIdentity.email,
    password: ownerSuiteIdentity.password,
  })

  let settledBootstrap = await waitForSettledOwnerBootstrap(page)

  if (settledBootstrap.kind === 'role-picker') {
    await selectOwnerRole(page)
    settledBootstrap = await waitForSettledOwnerBootstrap(page)
  }

  expect(
    settledBootstrap.kind,
    `${context} expected the app-owned login bootstrap to resolve an owner workspace.`,
  ).toBe('owner')

  assertRecordedOwnerUser(settledBootstrap.session.user, context)
  assertRecordedOwnerRole(
    settledBootstrap.session.roles.find((role): role is RolePayload => role.role === 'OWNER'),
    context,
  )
}

export async function restoreOwnerRoute(
  page: Page,
  storageStatePath: string,
  options: EnsureOwnerRouteOptions,
) {
  await page.goto(options.destination)

  const { loginEmailField, recoveryState } = await waitForOwnerRouteOrLogin(
    page,
    options.readyLocator,
  )

  if (
    recoveryState === 'login' ||
    (isLoginPath(new URL(page.url()).pathname) &&
      (await loginEmailField.isVisible().catch(() => false)))
  ) {
    await loginAsOwner(page, storageStatePath, options.destination)
  } else if (recoveryState === 'role-picker') {
    await selectOwnerRole(page)
  }

  if (!matchesDestinationPath(new URL(page.url()).pathname, options.destination)) {
    await page.goto(options.destination)
  }

  await expect(options.readyLocator).toBeVisible({ timeout: 20_000 })
  await persistOwnerStorageState(page, storageStatePath)
}

export async function reloadOwnerRoute(
  page: Page,
  storageStatePath: string,
  options: EnsureOwnerRouteOptions,
) {
  await page.reload()

  const { loginEmailField, recoveryState } = await waitForOwnerRouteOrLogin(
    page,
    options.readyLocator,
  )

  if (
    recoveryState === 'login' ||
    (isLoginPath(new URL(page.url()).pathname) &&
      (await loginEmailField.isVisible().catch(() => false)))
  ) {
    await loginAsOwner(page, storageStatePath, options.destination)
  } else if (recoveryState === 'role-picker') {
    await selectOwnerRole(page)
  }

  if (!matchesDestinationPath(new URL(page.url()).pathname, options.destination)) {
    await page.goto(options.destination)
  }

  await expect(options.readyLocator).toBeVisible({ timeout: 20_000 })
  await persistOwnerStorageState(page, storageStatePath)
}

export async function openOwnerWorkspaceDestinationFromProfile(
  page: Page,
  storageStatePath: string,
  options: OwnerProfileWorkspaceNavigationOptions,
) {
  const profileHeading = page.getByRole('heading', { name: 'Organization Profile', exact: true })

  await restoreOwnerRoute(page, storageStatePath, {
    destination: '/owner/profile',
    readyLocator: profileHeading,
  })

  const destinationCard = page
    .getByRole('heading', { name: options.cardTitle, exact: true })
    .locator('xpath=ancestor::*[.//a][1]')
  const destinationLink = destinationCard.getByRole('link', {
    name: 'Open destination',
    exact: true,
  })

  await expect(destinationLink).toBeVisible({ timeout: 20_000 })
  await destinationLink.click()
  await expect(page).toHaveURL(new RegExp(`${options.destination.replace(/\//g, '\\/')}$`))
  await expect(options.readyLocator).toBeVisible({ timeout: 20_000 })
  await persistOwnerStorageState(page, storageStatePath)
}

export async function ensureOwnerRestaurantExists(
  page: Page,
  storageStatePath: string,
  options: EnsureOwnerRestaurantExistsOptions = {},
): Promise<OwnerRestaurantPreconditionResult> {
  const restaurantsHeading = page.getByRole('heading', { name: 'Restaurants', exact: true })
  const restaurantsListResponsePromise = page.waitForResponse(isOwnerRestaurantsListResponse, {
    timeout: 20_000,
  })

  await restoreOwnerRoute(page, storageStatePath, {
    destination: '/owner/restaurants',
    readyLocator: restaurantsHeading,
  })

  const restaurantsListResponse = await restaurantsListResponsePromise
  expect(
    restaurantsListResponse.status(),
    `Expected owner restaurants list read to return 200 from ${restaurantsListResponse.url()}`,
  ).toBe(200)

  const restaurantsListBody =
    (await restaurantsListResponse.json()) as OwnerRestaurantListReadResponse
  const existingRestaurant = restaurantsListBody.restaurants[0]

  if (existingRestaurant && !options.forceCreate) {
    await persistOwnerStorageState(page, storageStatePath)

    return {
      created: false,
      restaurantId: existingRestaurant.id,
      restaurantName: existingRestaurant.name,
    }
  }

  const fixture = buildOwnerRestaurantCreateFixture()
  const sheet = await openOwnerRestaurantCreateSheet(page)
  await fillCanonicalOwnerRestaurantFields(page, sheet, fixture)

  const createRestaurantResponsePromise = page.waitForResponse(isOwnerRestaurantCreateResponse, {
    timeout: 20_000,
  })

  await sheet.getByRole('button', { name: 'Create Restaurant', exact: true }).click()

  const createRestaurantResponse = await createRestaurantResponsePromise
  expect(
    createRestaurantResponse.status(),
    `Expected owner restaurant create to return 201 from ${createRestaurantResponse.url()}`,
  ).toBe(201)

  const createRestaurantBody =
    (await createRestaurantResponse.json()) as OwnerRestaurantCreateResponse

  await expect(page.getByText('Restaurant created', { exact: true })).toBeVisible()
  await expect(page.getByText(fixture.name, { exact: true })).toBeVisible()
  await persistOwnerStorageState(page, storageStatePath)

  return {
    created: true,
    restaurantId: createRestaurantBody.id,
    restaurantName: createRestaurantBody.name,
  }
}

async function waitForOwnerAuthResolution(page: Page) {
  const ownerNavigation = page.getByRole('navigation', {
    name: 'Owner navigation',
  })
  const rolePickerOption = page.getByRole('radio').first()
  const rolePickerContinueButton = page.getByRole('button', { name: /^continue$/i }).first()
  const loginEmailField = page.getByLabel('Email').first()
  const loginError = page.getByText(/Invalid email or password\.|Unable to sign in right now\./)

  await expect(async () => {
    const pathname = new URL(page.url()).pathname

    if (isOwnerPath(pathname) && (await ownerNavigation.isVisible())) {
      return
    }

    if (
      isRolePickerPath(pathname) ||
      ((await rolePickerOption.isVisible().catch(() => false)) &&
        (await rolePickerContinueButton.isVisible().catch(() => false)))
    ) {
      return
    }

    if (
      isLoginPath(pathname) ||
      (await loginEmailField.isVisible().catch(() => false)) ||
      (await loginError.isVisible())
    ) {
      return
    }

    throw new Error(`Waiting for owner auth resolution. Current URL: ${page.url()}`)
  }).toPass({ timeout: 20_000 })
}

async function continueOwnerBootstrapFromRolePicker(page: Page, context: string) {
  if (!isRolePickerPath(new URL(page.url()).pathname)) {
    return
  }

  let settledBootstrap = await waitForSettledOwnerBootstrap(page)

  if (settledBootstrap.kind === 'role-picker') {
    await selectOwnerRole(page)
    settledBootstrap = await waitForSettledOwnerBootstrap(page)
  }

  expect(
    settledBootstrap.kind,
    `${context} expected the owner bootstrap continuation to resolve an owner workspace.`,
  ).toBe('owner')
}

async function createOwnerActiveRoleWithRetry(
  authContext: Awaited<ReturnType<typeof request.newContext>>,
  loginBody: AuthAppOwnedLoginSuccessResponse,
  roleId: string,
): Promise<AuthActiveRoleSessionSuccessResponse> {
  let lastStatus = 0
  let lastBody = ''

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const activeRoleResponse = await authContext.post('/api/v1/auth/active-role', {
      data: {
        roleId,
        sid: loginBody.session.binding.sid,
        clientId: loginBody.session.binding.clientId,
        authTime: loginBody.session.binding.authTime,
        sessionExpiresAt: loginBody.session.binding.sessionExpiresAt,
        refreshExpiresAt: loginBody.session.binding.refreshExpiresAt,
      },
      headers: {
        Authorization: `Bearer ${loginBody.session.tokenSet.accessToken}`,
      },
    })

    lastStatus = activeRoleResponse.status()
    lastBody = await activeRoleResponse.text()

    if (lastStatus === 200) {
      return JSON.parse(lastBody) as AuthActiveRoleSessionSuccessResponse
    }

    if (lastStatus !== 429 || attempt === 3) {
      break
    }

    const retryAfterSeconds = Number.parseInt(activeRoleResponse.headers()['retry-after'] ?? '', 10)
    const retryDelayMs =
      Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
        ? retryAfterSeconds * 1000
        : attempt * 10_000

    await delay(retryDelayMs)
  }

  throw new Error(
    `Expected /api/v1/auth/active-role to return 200 during owner auth bootstrap. Last status: ${lastStatus}. Last body: ${lastBody}`,
  )
}

async function finalizeOwnerSession(
  authContext: Awaited<ReturnType<typeof request.newContext>>,
  loginBody: AuthAppOwnedLoginSuccessResponse,
): Promise<StoredAuthSession> {
  assertRecordedOwnerUser(loginBody.session.user, 'Owner bootstrap login')

  const rolesResponse = await authContext.get('/api/v1/auth/my-roles', {
    headers: {
      Authorization: `Bearer ${loginBody.session.tokenSet.accessToken}`,
    },
  })

  expect(
    rolesResponse.status(),
    `Owner role hydration failed for ${ownerEmail}. Expected 200 from /api/v1/auth/my-roles.`,
  ).toBe(200)

  const rolesBody = (await rolesResponse.json()) as AuthMyRolesSuccessResponse
  const availableRoles = rolesBody.roles.filter((role) => role.isActive)
  const ownerRole = availableRoles.find((role) => role.role === 'OWNER')

  expect(ownerRole, `Expected an OWNER role for ${ownerEmail} during auth bootstrap.`).toBeTruthy()
  if (!ownerRole) {
    throw new Error(`Expected an OWNER role for ${ownerEmail} during auth bootstrap.`)
  }
  assertRecordedOwnerRole(ownerRole, 'Owner bootstrap login role list')

  const activeRole = await createOwnerActiveRoleWithRetry(authContext, loginBody, ownerRole.roleId)

  assertRecordedOwnerRole(activeRole.selectedRole, 'Owner bootstrap active-role response')

  return buildStoredAuthSession({
    activeRole,
    binding: loginBody.session.binding,
    roles: prioritizeSelectedRole(activeRole.selectedRole, availableRoles),
    tokenSet: loginBody.session.tokenSet,
    user: loginBody.session.user,
  })
}

async function canReusePersistedOwnerSession(
  browser: Browser,
  baseURL: string,
  validationPath: string,
  storageStatePath: string,
) {
  if (!fs.existsSync(storageStatePath)) {
    return false
  }

  const validation = validatePersistedOwnerStorageState(storageStatePath)

  if (!validation.ok) {
    removePersistedOwnerStorageState(storageStatePath)
    return false
  }

  const context = await browser.newContext({ storageState: storageStatePath })
  const page = await context.newPage()

  try {
    await page.goto(buildAppUrl(baseURL, validationPath))
    await waitForOwnerAuthResolution(page)
    await continueOwnerBootstrapFromRolePicker(
      page,
      `Persisted owner storage state ${storageStatePath}`,
    )

    const pathname = new URL(page.url()).pathname

    if (!isOwnerPath(pathname)) {
      return false
    }

    await context.storageState({ path: storageStatePath })
    return true
  } catch {
    removePersistedOwnerStorageState(storageStatePath)
    return false
  } finally {
    await context.close().catch(() => {})
  }
}

function removeStaleOwnerStorageLock() {
  if (!fs.existsSync(ownerStorageStateLockPath)) {
    return
  }

  const { mtimeMs } = fs.statSync(ownerStorageStateLockPath)

  if (Date.now() - mtimeMs >= OWNER_STORAGE_LOCK_STALE_MS) {
    fs.rmSync(ownerStorageStateLockPath, { force: true })
  }
}

function tryAcquireOwnerStorageLock(): ReleaseLock | null {
  removeStaleOwnerStorageLock()

  try {
    const fileDescriptor = fs.openSync(ownerStorageStateLockPath, 'wx')

    fs.writeFileSync(fileDescriptor, `${process.pid}`)

    return () => {
      fs.closeSync(fileDescriptor)
      fs.rmSync(ownerStorageStateLockPath, { force: true })
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      return null
    }

    throw error
  }
}

async function bootstrapOwnerSession(
  browser: Browser,
  baseURL: string,
  validationPath: string,
  storageStatePath: string,
) {
  const authContext = await request.newContext({
    baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
    storageState: undefined,
  })

  try {
    try {
      const loginResponse = await authContext.post('/api/v1/auth/login', {
        data: {
          email: ownerEmail,
          password: ownerPassword,
        },
      })

      expect(
        loginResponse.status(),
        `Owner login bootstrap failed for ${ownerEmail}. Expected 200 from /api/v1/auth/login.`,
      ).toBe(200)

      const loginBody = (await loginResponse.json()) as AuthAppOwnedLoginSuccessResponse
      const ownerSession = await finalizeOwnerSession(authContext, loginBody)
      const origin = new URL(baseURL).origin
      const context = await browser.newContext({
        storageState: {
          cookies: [],
          origins: [
            {
              origin,
              localStorage: [
                {
                  name: AUTH_STORAGE_KEY,
                  value: JSON.stringify(ownerSession),
                },
              ],
            },
          ],
        },
      })

      try {
        const page = await context.newPage()

        await page.goto(buildAppUrl(baseURL, validationPath))
        await waitForOwnerAuthResolution(page)
        await continueOwnerBootstrapFromRolePicker(page, 'Refreshed owner bootstrap session')

        expect(
          isOwnerPath(new URL(page.url()).pathname),
          'Expected the refreshed owner bootstrap session to land on an owner route.',
        ).toBeTruthy()

        await context.storageState({ path: storageStatePath })

        if (
          !(await canReusePersistedOwnerSession(browser, baseURL, validationPath, storageStatePath))
        ) {
          throw new Error(
            `API-bootstrap owner storage state at ${storageStatePath} could not be reused in a fresh browser context.`,
          )
        }

        return
      } finally {
        await context.close().catch(() => {})
      }
    } catch {
      const fallbackContext = await browser.newContext({ baseURL })

      try {
        const page = await fallbackContext.newPage()

        await bootstrapOwnerViaAppOwnedLogin(
          page,
          baseURL,
          'Browser-driven owner bootstrap session',
        )

        await page.goto(buildAppUrl(baseURL, validationPath))
        await waitForOwnerAuthResolution(page)
        await continueOwnerBootstrapFromRolePicker(page, 'Browser-driven owner bootstrap session')

        const authSessionPayload = page.evaluate((storageKey) => {
          return window.localStorage.getItem(storageKey)
        }, AUTH_STORAGE_KEY)
        const rawStoredSession = await authSessionPayload

        if (!rawStoredSession) {
          throw new Error('Browser-driven owner bootstrap session did not persist auth storage.')
        }

        const storedSession = JSON.parse(rawStoredSession) as StoredAuthSession

        assertRecordedOwnerUser(storedSession.user, 'Browser-driven owner bootstrap session')
        assertRecordedOwnerRole(
          storedSession.roles.find((role) => role.role === 'OWNER'),
          'Browser-driven owner bootstrap session',
        )

        expect(
          isOwnerPath(new URL(page.url()).pathname),
          'Expected the browser-driven owner bootstrap session to land on an owner route.',
        ).toBeTruthy()

        await fallbackContext.storageState({ path: storageStatePath })

        if (
          !(await canReusePersistedOwnerSession(browser, baseURL, validationPath, storageStatePath))
        ) {
          throw new Error(
            `Browser-driven owner storage state at ${storageStatePath} could not be reused in a fresh browser context.`,
          )
        }
      } finally {
        await fallbackContext.close().catch(() => {})
      }
    }
  } finally {
    await authContext.dispose().catch(() => {})
  }
}

async function ensureOwnerStorageState(
  browser: Browser,
  baseURL: string,
  validationPath: string,
  storageStatePath: string,
) {
  fs.mkdirSync(authStorageDirectory, { recursive: true })

  if (await canReusePersistedOwnerSession(browser, baseURL, validationPath, storageStatePath)) {
    return storageStatePath
  }

  const deadline = Date.now() + OWNER_STORAGE_FIXTURE_TIMEOUT_MS

  while (Date.now() < deadline) {
    const releaseLock = tryAcquireOwnerStorageLock()

    if (!releaseLock) {
      if (await canReusePersistedOwnerSession(browser, baseURL, validationPath, storageStatePath)) {
        return storageStatePath
      }

      await delay(OWNER_STORAGE_WAIT_STEP_MS)
      continue
    }

    try {
      if (await canReusePersistedOwnerSession(browser, baseURL, validationPath, storageStatePath)) {
        return storageStatePath
      }

      await bootstrapOwnerSession(browser, baseURL, validationPath, storageStatePath)
      return storageStatePath
    } finally {
      releaseLock()
    }
  }

  throw new Error(`Timed out while preparing owner storage state at ${storageStatePath}.`)
}

export function createOwnerStorageStateFixtures(
  validationPath = '/owner/restaurants',
): OwnerStorageStateFixtures {
  return {
    storageState: async ({ workerStorageState }, use) => {
      await use(workerStorageState)
    },
    workerStorageState: [
      async ({ browser }, use, workerInfo) => {
        const storageStatePath = buildWorkerStorageStatePath(workerInfo.workerIndex)
        const preparedStorageStatePath = await ensureOwnerStorageState(
          browser,
          playwrightBaseUrl,
          validationPath,
          storageStatePath,
        )
        await use(preparedStorageStatePath)
      },
      { scope: 'worker', timeout: OWNER_STORAGE_FIXTURE_TIMEOUT_MS },
    ] as const,
  }
}

export async function persistOwnerStorageState(page: Page, storageStatePath: string) {
  await page.context().storageState({ path: storageStatePath })
}
