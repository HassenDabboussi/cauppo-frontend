import { type Page, type Response, test as base, expect } from '@playwright/test'

import {
  type OwnerRestaurantCreateFixture as RestaurantFixture,
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  buildOwnerRestaurantCreateFixture as buildRestaurantFixture,
  createOwnerStorageStateFixtures,
  delayNextResponseDelivery,
  fillCanonicalOwnerRestaurantFields as fillCanonicalRestaurantFields,
  isOwnerRestaurantCreateResponse,
  isOwnerRestaurantsListResponse,
  observeMutationAsTimedOut,
  openOwnerRestaurantCreateSheet as openCreateSheet,
  persistOwnerStorageState,
  reloadOwnerRoute,
  restoreOwnerRoute,
} from './owner-auth'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/restaurants'),
)

test.describe.configure({ mode: 'serial' })

type RestaurantUpdateFixture = {
  description: string
  logoImageUrl: string
  coverImageUrl: string
  timezone: 'Africa/Tunis'
  serviceMode: 'WAITER'
}

type RestaurantUpdateExpectation = RestaurantUpdateFixture & {
  hadPartialSaveWarning: boolean
  originalLogoImageUrl: string
  originalCoverImageUrl: string
}

type OwnerRestaurantResponse = {
  id: string
  name: string
  address?: string
  phone?: string
  description?: string
  logoImageUrl?: string
  coverImageUrl?: string
  timezone?: string
  serviceMode?: 'WAITER' | 'SELF_SERVICE'
  warnings?: Array<{
    code: string
    message?: string
    unsavedFields?: string[]
  }>
}

type OwnerRestaurantListReadResponse = {
  restaurants: Array<{
    id: string
    name: string
    address?: string | null
    timezone?: string | null
    serviceMode?: 'WAITER' | 'SELF_SERVICE' | null
  }>
}

type OwnerRestaurantDeleteResponse = {
  id: string
  name: string
  isActive: false
  message: string
}

function buildRestaurantUpdateFixture(restaurant: RestaurantFixture): RestaurantUpdateFixture {
  const uniqueSuffix = `${Date.now()}-edit`

  return {
    description: `${restaurant.description} updated ${uniqueSuffix}`,
    logoImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${uniqueSuffix}/logo-updated.png`,
    coverImageUrl: `https://cdn.cauppo.com/restaurants/owner-e2e-${uniqueSuffix}/cover-updated.png`,
    timezone: 'Africa/Tunis',
    serviceMode: 'WAITER',
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function isOwnerRestaurantUpdateResponse(response: Response, restaurantId: string) {
  return (
    response.request().method() === 'PUT' &&
    new URL(response.url()).pathname.endsWith(`/v1/owner/restaurants/${restaurantId}`)
  )
}

function isOwnerRestaurantDeleteResponse(response: Response, restaurantId: string) {
  return (
    response.request().method() === 'DELETE' &&
    new URL(response.url()).pathname.endsWith(`/v1/owner/restaurants/${restaurantId}`)
  )
}

async function navigateToRestaurants(page: Page, workerStorageState: string) {
  const restaurantsHeading = page.getByRole('heading', { name: 'Restaurants', exact: true })
  await restoreOwnerRoute(page, workerStorageState, {
    destination: '/owner/restaurants',
    readyLocator: restaurantsHeading,
  })
}

async function openEditSheetFromTable(
  page: Page,
  restaurantName: string,
  restaurantAddress: string,
) {
  const actionButton = page.getByRole('button', {
    name: `Open actions for ${restaurantName}`,
  })

  await expect(async () => {
    if (await actionButton.first().isVisible()) {
      return
    }

    const tableTab = page.getByRole('tab', { name: 'Table' })

    if (!(await tableTab.isVisible())) {
      throw new Error('Waiting for either the owner restaurant table row or the table tab.')
    }

    if ((await tableTab.getAttribute('aria-selected')) !== 'true') {
      await tableTab.click()
    }

    if (!(await actionButton.first().isVisible())) {
      throw new Error('Owner restaurant action button is not visible in the table view yet.')
    }
  }).toPass({ timeout: 20_000 })

  await expect(actionButton).toBeVisible()
  await actionButton.click()
  await page.getByRole('menuitem', { name: 'Edit details', exact: true }).click()

  const sheet = page.getByRole('dialog')

  await expect(sheet.getByRole('heading', { name: 'Edit Restaurant', exact: true })).toBeVisible()
  await expect(sheet.getByLabel('Restaurant Name')).toHaveValue(restaurantName)

  return { matchingRow: actionButton, sheet }
}

async function openDeleteDialogFromTable(
  page: Page,
  restaurantName: string,
  restaurantAddress: string,
) {
  const actionButton = page.getByRole('button', {
    name: `Open actions for ${restaurantName}`,
  })

  await expect(async () => {
    if (await actionButton.first().isVisible()) {
      return
    }

    const tableTab = page.getByRole('tab', { name: 'Table' })

    if (!(await tableTab.isVisible())) {
      throw new Error('Waiting for either the owner restaurant table row or the table tab.')
    }

    if ((await tableTab.getAttribute('aria-selected')) !== 'true') {
      await tableTab.click()
    }

    if (!(await actionButton.first().isVisible())) {
      throw new Error('Owner restaurant action button is not visible in the table view yet.')
    }
  }).toPass({ timeout: 20_000 })

  await expect(actionButton).toBeVisible()
  await actionButton.click()
  await page.getByRole('menuitem', { name: 'Deactivate restaurant', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Deactivate Restaurant', exact: true })

  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(/\/owner\/restaurants$/)

  return { dialog, matchingRow: actionButton }
}

test('Sprint 10 owner matrix: owner creates a restaurant and sees it appear immediately in the owner workspace', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const fixture = buildRestaurantFixture()

  await test.step('restore the owner session and reach owner restaurants', async () => {
    await navigateToRestaurants(page, workerStorageState)
  })

  await test.step('open the create sheet and confirm canonical fields are available', async () => {
    await openCreateSheet(page)
  })

  await test.step('submit the canonical restaurant payload against the live stack', async () => {
    const sheet = page.getByRole('dialog')
    await fillCanonicalRestaurantFields(page, sheet, fixture)

    const createResponsePromise = page.waitForResponse(isOwnerRestaurantCreateResponse, {
      timeout: 20_000,
    })

    await sheet.getByRole('button', { name: 'Create Restaurant', exact: true }).click()

    const createResponse = await createResponsePromise
    expect(createResponse.status()).toBe(201)

    const createBody = (await createResponse.json()) as Record<string, unknown>
    expect(createBody).toMatchObject({
      address: fixture.address,
      coverImageUrl: fixture.coverImageUrl,
      description: fixture.description,
      logoImageUrl: fixture.logoImageUrl,
      name: fixture.name,
      phone: fixture.phone,
      serviceMode: fixture.serviceMode,
      timezone: fixture.timezone,
    })

    await expect(page).toHaveURL(/\/owner\/restaurants$/)
    await expect(page.getByText('Restaurant created', { exact: true })).toBeVisible()
  })

  await test.step('verify the new restaurant appears immediately without leaving the owner workspace', async () => {
    await expect(page).toHaveURL(/\/owner\/restaurants$/)
    await expect(page.getByText(fixture.name, { exact: true })).toBeVisible()

    await page.getByRole('tab', { name: 'Table' }).click()
    const matchingRow = page
      .getByRole('row')
      .filter({ has: page.getByText(fixture.name, { exact: true }) })

    await expect(matchingRow).toBeVisible()
    await expect(matchingRow).toContainText(fixture.address)
    await expect(matchingRow).toContainText('Self service')
    await expect(page).toHaveURL(/\/owner\/restaurants$/)
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})

test('Sprint 10 owner matrix: owner completes canonical restaurant create and sees post-create branding and operational edits persist on reload', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const fixture = buildRestaurantFixture()
  const updatedFixture = buildRestaurantUpdateFixture(fixture)

  await test.step('restore the owner session and reach owner restaurants', async () => {
    await navigateToRestaurants(page, workerStorageState)
  })

  const createdRestaurant =
    await test.step('complete the canonical restaurant create that will be edited in-place', async () => {
      const sheet = await openCreateSheet(page)
      await fillCanonicalRestaurantFields(page, sheet, fixture)

      const createResponsePromise = page.waitForResponse(isOwnerRestaurantCreateResponse, {
        timeout: 20_000,
      })
      const postCreateRestaurantsRefreshPromise = page.waitForResponse(
        isOwnerRestaurantsListResponse,
        {
          timeout: 20_000,
        },
      )

      await sheet.getByRole('button', { name: 'Create Restaurant', exact: true }).click()

      const createResponse = await createResponsePromise
      expect(createResponse.status()).toBe(201)

      const createBody = (await createResponse.json()) as OwnerRestaurantResponse

      expect(createBody).toMatchObject({
        address: fixture.address,
        coverImageUrl: fixture.coverImageUrl,
        description: fixture.description,
        logoImageUrl: fixture.logoImageUrl,
        name: fixture.name,
        phone: fixture.phone,
        serviceMode: fixture.serviceMode,
        timezone: fixture.timezone,
      })

      await expect(page.getByText('Restaurant created', { exact: true })).toBeVisible()

      const postCreateRestaurantsRefresh = await postCreateRestaurantsRefreshPromise
      expect(postCreateRestaurantsRefresh.status()).toBe(200)

      const postCreateRestaurantsBody =
        (await postCreateRestaurantsRefresh.json()) as OwnerRestaurantListReadResponse
      expect(postCreateRestaurantsBody.restaurants).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            address: fixture.address,
            id: createBody.id,
            name: fixture.name,
          }),
        ]),
      )

      return createBody
    })

  const updatedRestaurant =
    await test.step('apply post-create branding and operational edits through the sheet flow', async () => {
      const restaurantsReloadResponsePromise = page.waitForResponse(
        isOwnerRestaurantsListResponse,
        {
          timeout: 20_000,
        },
      )

      await reloadOwnerRoute(page, workerStorageState, {
        destination: '/owner/restaurants',
        readyLocator: page.getByRole('heading', { name: 'Restaurants', exact: true }),
      })

      const restaurantsReloadResponse = await restaurantsReloadResponsePromise
      expect(restaurantsReloadResponse.status()).toBe(200)

      const { sheet } = await openEditSheetFromTable(page, fixture.name, fixture.address)

      await expect(sheet.getByLabel('Logo Image URL')).toHaveValue(fixture.logoImageUrl)
      await expect(sheet.getByLabel('Cover Image URL')).toHaveValue(fixture.coverImageUrl)
      await expect(sheet.getByLabel('Description')).toHaveValue(fixture.description)

      await sheet.getByLabel('Logo Image URL').fill(updatedFixture.logoImageUrl)
      await sheet.getByLabel('Cover Image URL').fill(updatedFixture.coverImageUrl)
      await sheet.getByLabel('Description').fill(updatedFixture.description)

      await sheet.getByRole('combobox', { name: 'Timezone' }).click()
      await page.getByRole('option', { name: updatedFixture.timezone }).click()

      await sheet.getByRole('combobox', { name: 'Service Mode' }).click()
      await page.getByRole('option', { name: 'Waiter service' }).click()

      const updateResponsePromise = page.waitForResponse(
        (response) =>
          isOwnerRestaurantUpdateResponse(response, createdRestaurant.id) &&
          response.status() === 200,
        { timeout: 20_000 },
      )

      await sheet.getByRole('button', { name: 'Save Changes', exact: true }).click()

      const updateResponse = await updateResponsePromise
      expect(updateResponse.status()).toBe(200)

      const updateBody = (await updateResponse.json()) as OwnerRestaurantResponse
      const hadPartialSaveWarning = (updateBody.warnings?.length ?? 0) > 0

      if (hadPartialSaveWarning) {
        await expect(sheet.getByText('Media warning', { exact: true })).toBeVisible()
        await sheet.getByRole('button', { name: 'Cancel', exact: true }).click()
      }

      return {
        ...updatedFixture,
        hadPartialSaveWarning,
        originalLogoImageUrl: fixture.logoImageUrl,
        originalCoverImageUrl: fixture.coverImageUrl,
      } satisfies RestaurantUpdateExpectation
    })

  await test.step('reload the owner workspace and confirm the post-create operational edits persist', async () => {
    const restaurantsReloadResponsePromise = page.waitForResponse(isOwnerRestaurantsListResponse, {
      timeout: 20_000,
    })

    await reloadOwnerRoute(page, workerStorageState, {
      destination: '/owner/restaurants',
      readyLocator: page.getByRole('heading', { name: 'Restaurants', exact: true }),
    })

    const restaurantsReloadResponse = await restaurantsReloadResponsePromise
    expect(restaurantsReloadResponse.status()).toBe(200)

    await page.getByRole('tab', { name: 'Table' }).click()

    const matchingRow = page
      .getByRole('row')
      .filter({ has: page.getByText(fixture.name, { exact: true }) })

    await expect(matchingRow).toBeVisible({ timeout: 20_000 })
    await expect(matchingRow).toContainText(fixture.address)
    await expect(matchingRow).toContainText(updatedRestaurant.timezone ?? updatedFixture.timezone)
    await expect(matchingRow).toContainText(
      (updatedRestaurant.serviceMode ?? updatedFixture.serviceMode) === 'SELF_SERVICE'
        ? 'Self service'
        : 'Waiter service',
    )
  })

  await test.step('reopen the edit sheet after reload and confirm the post-create branding and text fields persist', async () => {
    const { sheet } = await openEditSheetFromTable(page, fixture.name, fixture.address)

    await expect(sheet.getByLabel('Description')).toHaveValue(
      updatedRestaurant.description ?? updatedFixture.description,
    )
    if (updatedRestaurant.hadPartialSaveWarning) {
      await expect(sheet.getByLabel('Logo Image URL')).toHaveValue(
        new RegExp(
          `^(?:${escapeRegExp(updatedRestaurant.originalLogoImageUrl)}|${escapeRegExp(updatedRestaurant.logoImageUrl)})$`,
        ),
      )
      await expect(sheet.getByLabel('Cover Image URL')).toHaveValue(
        new RegExp(
          `^(?:${escapeRegExp(updatedRestaurant.originalCoverImageUrl)}|${escapeRegExp(updatedRestaurant.coverImageUrl)})$`,
        ),
      )
    } else {
      await expect(sheet.getByLabel('Logo Image URL')).toHaveValue(updatedRestaurant.logoImageUrl)
      await expect(sheet.getByLabel('Cover Image URL')).toHaveValue(updatedRestaurant.coverImageUrl)
    }
    await expect(sheet.getByRole('combobox', { name: 'Timezone' })).toContainText(
      updatedRestaurant.timezone ?? updatedFixture.timezone,
    )
    await expect(sheet.getByRole('combobox', { name: 'Service Mode' })).toContainText(
      (updatedRestaurant.serviceMode ?? updatedFixture.serviceMode) === 'SELF_SERVICE'
        ? 'Self service'
        : 'Waiter service',
    )

    await sheet.getByRole('button', { name: 'Cancel', exact: true }).click()
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})

test('Sprint 10 owner matrix: owner treats an uncertain restaurant update as a single write and confirms the authoritative final state on the next read', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const fixture = buildRestaurantFixture()
  const updatedFixture = buildRestaurantUpdateFixture(fixture)
  const observedUpdateRequests: string[] = []
  let authoritativeRestaurantListRead: OwnerRestaurantListReadResponse | null = null

  await test.step('restore the owner session and reach owner restaurants', async () => {
    await navigateToRestaurants(page, workerStorageState)
  })

  const createdRestaurant =
    await test.step('create the canonical restaurant that will exercise the timeout-safe update path', async () => {
      const sheet = await openCreateSheet(page)
      await fillCanonicalRestaurantFields(page, sheet, fixture)

      const createResponsePromise = page.waitForResponse(isOwnerRestaurantCreateResponse, {
        timeout: 20_000,
      })

      await sheet.getByRole('button', { name: 'Create Restaurant', exact: true }).click()

      const createResponse = await createResponsePromise
      expect(createResponse.status()).toBe(201)

      const createBody = (await createResponse.json()) as OwnerRestaurantResponse
      expect(createBody).toMatchObject({
        address: fixture.address,
        coverImageUrl: fixture.coverImageUrl,
        description: fixture.description,
        logoImageUrl: fixture.logoImageUrl,
        name: fixture.name,
        phone: fixture.phone,
        serviceMode: fixture.serviceMode,
        timezone: fixture.timezone,
      })

      return createBody
    })

  await test.step('treat the live update as uncertain before its response is observed', async () => {
    page.on('request', (request) => {
      if (
        request.method() === 'PUT' &&
        new URL(request.url()).pathname.endsWith(`/v1/owner/restaurants/${createdRestaurant.id}`)
      ) {
        observedUpdateRequests.push(request.url())
      }
    })

    const { sheet } = await openEditSheetFromTable(page, fixture.name, fixture.address)

    await sheet.getByLabel('Logo Image URL').fill(updatedFixture.logoImageUrl)
    await sheet.getByLabel('Cover Image URL').fill(updatedFixture.coverImageUrl)
    await sheet.getByLabel('Description').fill(updatedFixture.description)

    await sheet.getByRole('combobox', { name: 'Timezone' }).click()
    await page.getByRole('option', { name: updatedFixture.timezone }).click()

    await sheet.getByRole('combobox', { name: 'Service Mode' }).click()
    await page.getByRole('option', { name: 'Waiter service' }).click()

    const updateResponsePromise = page.waitForResponse(
      (response) => isOwnerRestaurantUpdateResponse(response, createdRestaurant.id),
      { timeout: 20_000 },
    )
    const postUpdateRestaurantsRefreshPromise = page
      .waitForResponse(isOwnerRestaurantsListResponse, { timeout: 20_000 })
      .catch(() => null)
    const clearDelayedResponse = await delayNextResponseDelivery(page, {
      delayMs: 150,
      method: 'PUT',
      pathname: `/api/v1/owner/restaurants/${createdRestaurant.id}`,
    })

    try {
      await sheet.getByRole('button', { name: 'Save Changes', exact: true }).click()

      const observation = await observeMutationAsTimedOut(page, updateResponsePromise, 25)
      expect(
        observation,
        'Expected to exercise the uncertain-outcome boundary before the live update response resolved.',
      ).toBe('timed-out')

      const updateResponse = await updateResponsePromise
      expect(updateResponse.status()).toBe(200)

      const postUpdateRestaurantsRefresh = await postUpdateRestaurantsRefreshPromise

      if (postUpdateRestaurantsRefresh) {
        expect(postUpdateRestaurantsRefresh.status()).toBe(200)
        authoritativeRestaurantListRead =
          (await postUpdateRestaurantsRefresh.json()) as OwnerRestaurantListReadResponse
      }
    } finally {
      await clearDelayedResponse()
    }
  })

  await test.step('confirm the next owner restaurants read shows the authoritative restaurant state', async () => {
    expect(authoritativeRestaurantListRead).toBeTruthy()

    const authoritativeRestaurant = authoritativeRestaurantListRead?.restaurants.find(
      (restaurant) => restaurant.id === createdRestaurant.id,
    )

    expect(authoritativeRestaurant).toMatchObject({
      address: fixture.address,
      id: createdRestaurant.id,
      name: fixture.name,
      serviceMode: updatedFixture.serviceMode,
      timezone: updatedFixture.timezone,
    })
  })

  await test.step('reopen the edit sheet and confirm the latest values persisted without a duplicate update', async () => {
    const restaurantsReloadResponsePromise = page.waitForResponse(isOwnerRestaurantsListResponse, {
      timeout: 20_000,
    })

    await reloadOwnerRoute(page, workerStorageState, {
      destination: '/owner/restaurants',
      readyLocator: page.getByRole('heading', { name: 'Restaurants', exact: true }),
    })

    const restaurantsReloadResponse = await restaurantsReloadResponsePromise
    expect(restaurantsReloadResponse.status()).toBe(200)

    const { sheet } = await openEditSheetFromTable(page, fixture.name, fixture.address)

    await expect(sheet.getByLabel('Description')).toHaveValue(updatedFixture.description)
    await expect(sheet.getByRole('combobox', { name: 'Timezone' })).toContainText(
      updatedFixture.timezone,
    )
    await expect(sheet.getByRole('combobox', { name: 'Service Mode' })).toContainText(
      'Waiter service',
    )
    await expect(sheet.getByLabel('Logo Image URL')).toHaveValue(
      new RegExp(
        `^(?:${escapeRegExp(fixture.logoImageUrl)}|${escapeRegExp(updatedFixture.logoImageUrl)})$`,
      ),
    )
    await expect(sheet.getByLabel('Cover Image URL')).toHaveValue(
      new RegExp(
        `^(?:${escapeRegExp(fixture.coverImageUrl)}|${escapeRegExp(updatedFixture.coverImageUrl)})$`,
      ),
    )
    await sheet.getByRole('button', { name: 'Cancel', exact: true }).click()

    expect(
      observedUpdateRequests,
      'Expected the owner retry-safety path to observe one update request and rely on the next read instead of a duplicate mutation.',
    ).toHaveLength(1)
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})

test('Sprint 10 owner matrix: owner launches delete from /owner/restaurants list actions, types the exact restaurant name, deactivates the restaurant, and sees authoritative inactive semantics without leaving detail routes', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const fixture = buildRestaurantFixture()

  const createdRestaurant =
    await test.step('restore the owner session and create the restaurant that will be deactivated from the restaurants index actions', async () => {
      await navigateToRestaurants(page, workerStorageState)

      const sheet = await openCreateSheet(page)
      await fillCanonicalRestaurantFields(page, sheet, fixture)

      const createResponsePromise = page.waitForResponse(isOwnerRestaurantCreateResponse, {
        timeout: 20_000,
      })

      await sheet.getByRole('button', { name: 'Create Restaurant', exact: true }).click()

      const createResponse = await createResponsePromise
      expect(createResponse.status()).toBe(201)

      const createBody = (await createResponse.json()) as OwnerRestaurantResponse
      expect(createBody).toMatchObject({
        address: fixture.address,
        coverImageUrl: fixture.coverImageUrl,
        description: fixture.description,
        logoImageUrl: fixture.logoImageUrl,
        name: fixture.name,
        phone: fixture.phone,
        serviceMode: fixture.serviceMode,
        timezone: fixture.timezone,
      })

      await expect(page.getByText('Restaurant created', { exact: true })).toBeVisible()
      await expect(page).toHaveURL(/\/owner\/restaurants$/)
      return createBody
    })

  await test.step('launch deactivation only from the restaurants table actions and enforce the exact-name confirmation gate', async () => {
    const { dialog } = await openDeleteDialogFromTable(page, fixture.name, fixture.address)

    await expect(
      dialog.getByText(/delete is launched only from these list actions, not from the edit sheet/i),
    ).toBeVisible()

    const deactivateButton = dialog.getByRole('button', {
      name: 'Deactivate Restaurant',
      exact: true,
    })
    const confirmationInput = dialog.getByRole('textbox', { name: 'Restaurant name', exact: true })

    await expect(deactivateButton).toBeDisabled()

    await confirmationInput.fill('mismatch')
    await expect(
      dialog.getByText(
        /the typed name does not match the current restaurant name, so deactivation stays blocked/i,
      ),
    ).toBeVisible()
    await expect(deactivateButton).toBeDisabled()

    await confirmationInput.fill(`  ${fixture.name}  `)
    await expect(deactivateButton).toBeEnabled()

    const deleteResponsePromise = page.waitForResponse(
      (response) => isOwnerRestaurantDeleteResponse(response, createdRestaurant.id),
      { timeout: 20_000 },
    )
    const postDeleteRestaurantsReadPromise = page.waitForResponse(isOwnerRestaurantsListResponse, {
      timeout: 20_000,
    })

    await deactivateButton.click()

    const [deleteResponse, postDeleteRestaurantsRead] = await Promise.all([
      deleteResponsePromise,
      postDeleteRestaurantsReadPromise,
    ])

    expect(deleteResponse.status()).toBe(200)
    expect(postDeleteRestaurantsRead.status()).toBe(200)

    const deleteBody = (await deleteResponse.json()) as OwnerRestaurantDeleteResponse
    expect(deleteBody).toMatchObject({
      id: createdRestaurant.id,
      isActive: false,
      message: 'Restaurant has been deactivated',
      name: fixture.name,
    })

    await expect(page).toHaveURL(/\/owner\/restaurants$/)

    return deleteBody
  })

  await test.step('confirm the owner restaurants page settles on one of the canonical inactive visibility outcomes without leaving the list route', async () => {
    await expect(page).toHaveURL(/\/owner\/restaurants$/)

    const deletedRow = page
      .getByRole('row')
      .filter({ has: page.getByText(createdRestaurant.name, { exact: true }) })
      .filter({ hasText: fixture.address })

    let visibilityOutcome: 'retained-inactive' | 'removed-from-active' | null = null

    await expect
      .poll(
        async () => {
          const rowCount = await deletedRow.count()

          if (rowCount === 0) {
            visibilityOutcome = 'removed-from-active'
            return visibilityOutcome
          }

          const inactiveBadgeCount = await deletedRow.getByText('Inactive', { exact: true }).count()
          if (inactiveBadgeCount > 0) {
            visibilityOutcome = 'retained-inactive'
            return visibilityOutcome
          }

          return null
        },
        { timeout: 20_000 },
      )
      .not.toBeNull()

    if (visibilityOutcome === 'retained-inactive') {
      await expect(deletedRow).toBeVisible()
      await expect(deletedRow).toContainText('Inactive')
      await expect(
        deletedRow.getByRole('button', { name: `Open actions for ${createdRestaurant.name}` }),
      ).toBeVisible()
      return
    }

    await expect(deletedRow).toHaveCount(0)
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})
