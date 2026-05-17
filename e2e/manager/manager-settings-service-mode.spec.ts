import {
  type APIRequestContext,
  type BrowserContext,
  type Page,
  type Response,
  expect,
  request as playwrightRequest,
  test as base,
} from '@playwright/test'

import {
  MANAGER_RESTAURANT_ENDPOINTS,
  type ManagerRestaurantRecord,
  type ManagerRestaurantServiceModeState,
  type ManagerServiceMode,
} from '../../contracts/rest/manager-settings.contract'
import { MANAGER_MENU_ENDPOINTS } from '../../contracts/rest/manager-menu.contract'
import { MANAGER_TABLE_ENDPOINTS } from '../../contracts/rest/manager-table.contract'
import type {
  GetMenuSuccessResponse,
  GetTableContextSuccessResponse,
} from '../../contracts/rest/menu.contract'
import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
} from '../owner-auth'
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

test.describe.configure({ mode: 'serial' })

type CreateOrderProbeResponse = {
  id: string
  serviceMode: ManagerServiceMode
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'PAID' | 'CANCELLED'
  tableId: string
  tableSessionId: string
}

type CreateTableSessionProbeResponse = {
  tableSession: {
    id: string
  }
}

function responsePathEndsWith(url: string, endpoint: string): boolean {
  return new URL(url).pathname.endsWith(endpoint)
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function removeMatchingEntries(entries: string[], pattern: RegExp) {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    if (pattern.test(entries[index])) {
      entries.splice(index, 1)
    }
  }
}

function expectReadOk(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)
}

function expectNonEmptyString(value: unknown, label: string): string {
  expect(typeof value, `${label} should be a string`).toBe('string')
  expect((value as string).trim(), `${label} should not be empty`).not.toBe('')
  return value as string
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
    `Sprint 23 Task 15.11 could not restore the accepted manager role-picker state from Task 15.1 within 180000 ms.${lastFailure ? ` Last failure: ${lastFailure}` : ''}`,
  )
}

async function createApiContext(page: Page): Promise<APIRequestContext> {
  const session = await readStoredAuthSession(page)

  if (!session.activeRole) {
    throw new Error('Active-role session was not established before an authenticated API probe.')
  }

  return playwrightRequest.newContext({
    baseURL: playwrightHarnessEnv.baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
      Authorization: `Bearer ${session.tokenSet.accessToken}`,
      'X-Cauppo-Active-Role': session.activeRole.activeRoleSessionRef,
    },
    storageState: undefined,
  })
}

async function ensureProofTable(managerApiContext: APIRequestContext, proofLabel: string) {
  const createdNumber = `${proofLabel} ${Date.now()}`
  const createResponse = await managerApiContext.post(`/api${MANAGER_TABLE_ENDPOINTS.tables}`, {
    data: {
      capacity: 4,
      location: 'Sprint 23 settings proof',
      number: createdNumber,
    },
  })

  expect([200, 201]).toContain(createResponse.status())
  const createdBody = (await createResponse.json()) as Record<string, unknown>

  return {
    id: expectNonEmptyString(createdBody.id, 'Created proof table id'),
    number: createdNumber,
  }
}

function getExpectedOrderStatus(serviceMode: ManagerServiceMode) {
  return serviceMode === 'SELF_SERVICE' ? 'ACCEPTED' : 'PENDING'
}

async function ensureOrderableMenuItem(managerApiContext: APIRequestContext) {
  const createdCategoryResponse = await managerApiContext.post(
    `/api${MANAGER_MENU_ENDPOINTS.categories}`,
    {
      data: {
        name: `Sprint 23 settings menu proof ${Date.now()}`,
        sortOrder: 1,
      },
    },
  )
  expect([200, 201]).toContain(createdCategoryResponse.status())
  const createdCategoryBody = (await createdCategoryResponse.json()) as Record<string, unknown>
  const categoryId = expectNonEmptyString(createdCategoryBody.id, 'Created proof menu category id')

  const createdItemResponse = await managerApiContext.post(`/api${MANAGER_MENU_ENDPOINTS.items}`, {
    data: {
      categoryId,
      description: 'Compose-backed manager settings proof item.',
      name: `Sprint 23 settings item proof ${Date.now()}`,
      price: 12.5,
    },
  })
  expect([200, 201]).toContain(createdItemResponse.status())
  const createdItemBody = (await createdItemResponse.json()) as Record<string, unknown>
  const itemId = expectNonEmptyString(createdItemBody.id, 'Created proof menu item id')

  const availabilityResponse = await managerApiContext.patch(
    `/api${MANAGER_MENU_ENDPOINTS.itemAvailability(itemId)}`,
    {
      data: {
        isAvailable: true,
      },
    },
  )
  expect(availabilityResponse.status()).toBe(200)
}

async function createOrderProbe(
  managerApiContext: APIRequestContext,
  customerPage: Page,
  customerApiContext: APIRequestContext,
  tableId: string,
  expectedServiceMode: ManagerServiceMode,
) {
  const tableContextResponse = await customerApiContext.get(`/api/v1/tables/${tableId}/context`)
  expect(tableContextResponse.status()).toBe(200)

  const tableContextBody = (await tableContextResponse.json()) as GetTableContextSuccessResponse
  expect(tableContextBody.restaurant.serviceMode).toBe(expectedServiceMode)

  await customerPage.goto(`/table/${tableId}`)
  await expect.poll(() => new URL(customerPage.url()).pathname).toBe(`/table/${tableId}`)
  await expect(customerPage.getByRole('button', { name: /Start Shared Session/i })).toBeVisible({
    timeout: 20_000,
  })

  const createSessionResponse = await customerApiContext.post('/api/v1/customer/table-sessions', {
    data: {
      participationMode: 'SHARED_ORDER',
      tableId,
    },
  })
  const createSessionRawBody = await createSessionResponse.text()
  expect(
    [200, 201],
    `Customer table session creation returned ${createSessionResponse.status()} with body ${createSessionRawBody}`,
  ).toContain(createSessionResponse.status())
  const createSessionBody = JSON.parse(createSessionRawBody) as CreateTableSessionProbeResponse
  const tableSessionId = expectNonEmptyString(
    createSessionBody.tableSession?.id,
    'Created proof table session id',
  )

  const menuResponse = await customerApiContext.get(`/api/v1/menus/${tableContextBody.menuId}`)
  expect(menuResponse.status()).toBe(200)
  let menuBody = (await menuResponse.json()) as GetMenuSuccessResponse
  let firstAvailableItem = menuBody.categories
    .flatMap((category) => category.items)
    .find((item) => item.isAvailable)

  if (!firstAvailableItem) {
    await ensureOrderableMenuItem(managerApiContext)
    await expect
      .poll(
        async () => {
          const refreshedMenuResponse = await customerApiContext.get(
            `/api/v1/menus/${tableContextBody.menuId}`,
          )
          if (refreshedMenuResponse.status() !== 200) {
            return false
          }

          const refreshedMenuBody = (await refreshedMenuResponse.json()) as GetMenuSuccessResponse
          return refreshedMenuBody.categories
            .flatMap((category) => category.items)
            .some((item) => item.isAvailable)
        },
        { timeout: 20_000 },
      )
      .toBe(true)

    const refreshedMenuResponse = await customerApiContext.get(
      `/api/v1/menus/${tableContextBody.menuId}`,
    )
    expect(refreshedMenuResponse.status()).toBe(200)
    menuBody = (await refreshedMenuResponse.json()) as GetMenuSuccessResponse
    firstAvailableItem = menuBody.categories
      .flatMap((category) => category.items)
      .find((item) => item.isAvailable)

    if (!firstAvailableItem) {
      throw new Error(`No available menu item was found for menu ${tableContextBody.menuId}.`)
    }
  }

  const createOrderResponse = await customerApiContext.post('/api/v1/orders', {
    data: {
      items: [
        {
          menuItemId: firstAvailableItem.id,
          quantity: 1,
          selectedExtras: [],
        },
      ],
      participationMode: 'SHARED_ORDER',
      tableId,
      tableSessionId,
    },
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': `sprint23-task15-11-${tableId}-${Date.now()}`,
      'X-Trace-ID': `trace-sprint23-task15-11-${Date.now()}`,
    },
  })

  expect(createOrderResponse.status()).toBe(201)
  const createOrderBody = (await createOrderResponse.json()) as CreateOrderProbeResponse
  expect(createOrderBody.serviceMode).toBe(expectedServiceMode)
  expect(createOrderBody.status).toBe(getExpectedOrderStatus(expectedServiceMode))
  expect(createOrderBody.tableId).toBe(tableId)
  expect(createOrderBody.tableSessionId).toBe(tableSessionId)

  return createOrderBody
}

test('Sprint 23 Task 15.11 red phase: accepted manager can change restaurant settings and service mode on the real stack', async ({
  browser,
  page,
  workerStorageState,
}) => {
  test.setTimeout(240_000)

  await ensureAcceptedManagerRolePickerState(browser, page, workerStorageState)

  const { managerContext, managerPage } = await restoreAcceptedManagerRolePickerState(browser)
  let customerContext: BrowserContext | null = null
  let managerApiContext: APIRequestContext | null = null
  let customerApiContext: APIRequestContext | null = null
  let originalServiceMode: ManagerServiceMode | null = null
  const managerRestaurantResponseTrace: string[] = []

  try {
    const managerCollectors = attachOwnerRuntimeCollectors(managerPage, {
      trackUnauthorizedResponses: true,
    })

    managerPage.on('response', (response) => {
      if (!responsePathEndsWith(response.url(), MANAGER_RESTAURANT_ENDPOINTS.restaurant)) {
        return
      }

      void response
        .text()
        .then((body) => {
          managerRestaurantResponseTrace.push(
            `${response.request().method()} ${response.status()} ${response.url()} ${body}`,
          )
        })
        .catch(() => {
          managerRestaurantResponseTrace.push(
            `${response.request().method()} ${response.status()} ${response.url()} <unreadable body>`,
          )
        })
    })

    await selectRole(managerPage, /MANAGER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(managerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('MANAGER')

    managerApiContext = await createApiContext(managerPage)

    const restaurantReadResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        responsePathEndsWith(response.url(), MANAGER_RESTAURANT_ENDPOINTS.restaurant),
      { timeout: 20_000 },
    )
    const serviceModeReadResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        responsePathEndsWith(response.url(), MANAGER_RESTAURANT_ENDPOINTS.serviceMode),
      { timeout: 20_000 },
    )

    await managerPage.goto('/manager/settings')
    await expect.poll(() => new URL(managerPage.url()).pathname).toBe('/manager/settings')
    await expect(managerPage.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible({
      timeout: 20_000,
    })

    const [restaurantReadResponse, serviceModeReadResponse] = await Promise.all([
      restaurantReadResponsePromise,
      serviceModeReadResponsePromise,
    ])
    expectReadOk(restaurantReadResponse, 'Manager settings restaurant read')
    expectReadOk(serviceModeReadResponse, 'Manager settings service-mode read')

    const restaurantBeforeResponse = await managerApiContext.get(
      `/api${MANAGER_RESTAURANT_ENDPOINTS.restaurant}`,
    )
    const serviceModeBeforeResponse = await managerApiContext.get(
      `/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`,
    )
    expect(restaurantBeforeResponse.status()).toBe(200)
    expect(serviceModeBeforeResponse.status()).toBe(200)

    let restaurantBefore = (await restaurantBeforeResponse.json()) as ManagerRestaurantRecord
    const serviceModeBefore =
      (await serviceModeBeforeResponse.json()) as ManagerRestaurantServiceModeState
    originalServiceMode = serviceModeBefore.serviceMode

    const baselineOpeningHours = {
      monday: { open: '09:00', close: '22:00' },
      tuesday: { open: '09:00', close: '22:00' },
      wednesday: { open: '09:00', close: '22:00' },
      thursday: { open: '09:00', close: '22:00' },
      friday: { open: '09:00', close: '23:00' },
      saturday: { open: '10:00', close: '23:00' },
    }

    const needsRestaurantNormalization =
      restaurantBefore.name.trim().length < 2 ||
      !restaurantBefore.phone?.trim() ||
      !restaurantBefore.address?.trim() ||
      !restaurantBefore.openingHours?.monday

    if (needsRestaurantNormalization) {
      const normalizedRestaurantResponse = await managerApiContext.put(
        `/api${MANAGER_RESTAURANT_ENDPOINTS.restaurant}`,
        {
          data: {
            address:
              restaurantBefore.address?.trim() || `Sprint 23 proof address ${Date.now()}, Tunis`,
            description: restaurantBefore.description ?? '',
            name:
              restaurantBefore.name.trim().length >= 2
                ? restaurantBefore.name
                : `Sprint 23 proof restaurant ${Date.now()}`,
            openingHours: baselineOpeningHours,
            phone: restaurantBefore.phone?.trim() || '+21671000000',
          },
        },
      )

      expect(normalizedRestaurantResponse.status()).toBe(200)
      restaurantBefore = (await normalizedRestaurantResponse.json()) as ManagerRestaurantRecord

      const normalizedRestaurantReadbackResponse = await managerApiContext.get(
        `/api${MANAGER_RESTAURANT_ENDPOINTS.restaurant}`,
      )
      expect(normalizedRestaurantReadbackResponse.status()).toBe(200)
      restaurantBefore =
        (await normalizedRestaurantReadbackResponse.json()) as ManagerRestaurantRecord

      expect(restaurantBefore.name.trim().length).toBeGreaterThanOrEqual(2)
      expect(restaurantBefore.phone?.trim().length ?? 0).toBeGreaterThan(0)
      expect(restaurantBefore.address?.trim().length ?? 0).toBeGreaterThan(0)

      const restaurantReloadResponsePromise = managerPage.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          responsePathEndsWith(response.url(), MANAGER_RESTAURANT_ENDPOINTS.restaurant),
        { timeout: 20_000 },
      )

      await managerPage.reload()
      const restaurantReloadResponse = await restaurantReloadResponsePromise
      expectReadOk(
        restaurantReloadResponse,
        'Manager settings restaurant reload after normalization',
      )
      const restaurantReloadBody =
        (await restaurantReloadResponse.json()) as ManagerRestaurantRecord

      expect(restaurantReloadBody.name.trim().length).toBeGreaterThanOrEqual(2)
      expect(restaurantReloadBody.phone?.trim().length ?? 0).toBeGreaterThan(0)
      expect(restaurantReloadBody.address?.trim().length ?? 0).toBeGreaterThan(0)
    }

    const firstProbeTable = await ensureProofTable(managerApiContext, 'Sprint 23 settings proof')

    const restoredCustomerState = await restoreAcceptedManagerRolePickerState(browser)
    customerContext = restoredCustomerState.managerContext
    const customerPage = restoredCustomerState.managerPage
    const customerCollectors = attachOwnerRuntimeCollectors(customerPage, {
      trackUnauthorizedResponses: true,
    })

    await selectRole(customerPage, /CUSTOMER/i)
    await expect
      .poll(
        async () =>
          (await readStoredAuthSession(customerPage)).activeRole?.selectedRole.role ?? null,
      )
      .toBe('CUSTOMER')

    customerApiContext = await createApiContext(customerPage)

    const beforeOrder = await createOrderProbe(
      managerApiContext,
      customerPage,
      customerApiContext,
      firstProbeTable.id,
      serviceModeBefore.serviceMode,
    )

    expect(beforeOrder.status).toBe(getExpectedOrderStatus(serviceModeBefore.serviceMode))

    const updatedName =
      restaurantBefore.name.trim().length >= 2
        ? restaurantBefore.name
        : `Sprint 23 proof restaurant ${Date.now()}`
    const updatedDescription = `Sprint 23 manager settings proof ${Date.now()}`
    const updatedAddress =
      restaurantBefore.address?.trim() || `Sprint 23 proof address ${Date.now()}, Tunis`
    const updatedPhone = restaurantBefore.phone?.trim() || '+21671000000'
    const updatedOpeningHours = [
      'Monday: 09:00-22:00',
      'Tuesday: 09:00-22:00',
      'Wednesday: 09:00-22:00',
      'Thursday: 09:00-22:00',
      'Friday: 09:00-23:00',
      'Saturday: 10:00-23:00',
      'Sunday: Closed',
    ].join('\n')
    const identitySaveResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        responsePathEndsWith(response.url(), MANAGER_RESTAURANT_ENDPOINTS.restaurant),
      { timeout: 20_000 },
    )

    const restaurantNameField = managerPage.locator('#manager-settings-name')
    const phoneField = managerPage.locator('#manager-settings-phone')
    const operatingHoursField = managerPage.locator('#manager-settings-opening-hours')
    const addressField = managerPage.locator('#manager-settings-address')
    const descriptionField = managerPage.locator('#manager-settings-description')

    await addressField.fill(updatedAddress)
    await expect(addressField).toHaveValue(updatedAddress)

    await phoneField.fill(updatedPhone)
    await expect(phoneField).toHaveValue(updatedPhone)

    await operatingHoursField.fill(updatedOpeningHours)
    await expect(operatingHoursField).toHaveValue(updatedOpeningHours)
    await descriptionField.fill(updatedDescription)
    await restaurantNameField.click()
    await restaurantNameField.press('Control+A')
    await restaurantNameField.type(updatedName)
    await expect(restaurantNameField).toHaveValue(updatedName)
    await expect(
      managerPage.getByText(/you have unsaved restaurant identity changes/i),
    ).toBeVisible()
    await managerPage.getByRole('button', { name: /Save restaurant details/i }).click()

    let identitySaveResponse: Response

    try {
      identitySaveResponse = await identitySaveResponsePromise
    } catch (error) {
      const alertMessages = await managerPage
        .getByRole('alert')
        .allInnerTexts()
        .catch(() => [])
      const fieldErrors = await managerPage
        .locator('p.text-red-600')
        .allInnerTexts()
        .catch(() => [])
      const inputSnapshot = await Promise.all([
        managerPage
          .locator('#manager-settings-name')
          .inputValue()
          .catch(() => ''),
        managerPage
          .locator('#manager-settings-phone')
          .inputValue()
          .catch(() => ''),
        managerPage
          .locator('#manager-settings-address')
          .inputValue()
          .catch(() => ''),
        managerPage
          .locator('#manager-settings-opening-hours')
          .inputValue()
          .catch(() => ''),
      ])

      throw new Error(
        [
          error instanceof Error ? error.message : String(error),
          `Manager settings identity save request was not observed. Alerts: ${alertMessages.join(' | ') || 'none'}.`,
          `Field errors: ${fieldErrors.join(' | ') || 'none'}.`,
          `Field snapshot: name="${inputSnapshot[0]}", phone="${inputSnapshot[1]}", address="${inputSnapshot[2]}", openingHoursLength=${inputSnapshot[3].length}.`,
          `Manager restaurant response trace: ${managerRestaurantResponseTrace.join(' || ') || 'none'}.`,
        ].join(' '),
      )
    }

    expectReadOk(identitySaveResponse, 'Manager settings identity write')
    await expect(
      managerPage.getByText(
        /restaurant identity details were saved to the live manager settings contract/i,
      ),
    ).toBeVisible({ timeout: 20_000 })

    const restaurantAfterIdentityResponse = await managerApiContext.get(
      `/api${MANAGER_RESTAURANT_ENDPOINTS.restaurant}`,
    )
    expect(restaurantAfterIdentityResponse.status()).toBe(200)
    const restaurantAfterIdentity =
      (await restaurantAfterIdentityResponse.json()) as ManagerRestaurantRecord
    expect(restaurantAfterIdentity.name).toBe(updatedName)
    expect(restaurantAfterIdentity.description).toBe(updatedDescription)
    expect(restaurantAfterIdentity.address).toBe(updatedAddress)
    expect(restaurantAfterIdentity.phone).toBe(updatedPhone)
    expect(restaurantAfterIdentity.openingHours?.monday).toEqual({ open: '09:00', close: '22:00' })

    const targetServiceMode: ManagerServiceMode =
      serviceModeBefore.serviceMode === 'WAITER' ? 'SELF_SERVICE' : 'WAITER'
    const targetServiceModeLabel =
      targetServiceMode === 'WAITER' ? 'Waiter service' : 'Self-service'
    const targetOperationalText =
      targetServiceMode === 'WAITER'
        ? /new orders stay in the waiter queue first/i
        : /kitchen receives fresh orders immediately after placement/i

    const serviceModeSaveResponsePromise = managerPage.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        responsePathEndsWith(response.url(), MANAGER_RESTAURANT_ENDPOINTS.serviceMode),
      { timeout: 20_000 },
    )

    await managerPage.getByRole('tab', { name: /Service mode/i }).click()
    await expect(managerPage.getByText(/service mode governance/i)).toBeVisible()
    await managerPage.getByRole('combobox', { name: /Service mode/i }).click()
    await managerPage.getByRole('option', { name: targetServiceModeLabel, exact: true }).click()
    await expect(managerPage.getByText(targetOperationalText)).toBeVisible()
    await managerPage.getByRole('button', { name: /Apply service mode/i }).click()

    const serviceModeSaveResponse = await serviceModeSaveResponsePromise
    expectReadOk(serviceModeSaveResponse, 'Manager service-mode write')
    const serviceModeWriteBody =
      (await serviceModeSaveResponse.json()) as ManagerRestaurantServiceModeState
    expect(serviceModeWriteBody.serviceMode).toBe(targetServiceMode)
    expect(serviceModeWriteBody.previousMode).toBe(serviceModeBefore.serviceMode)
    await expect(managerPage.getByText(/service mode saved/i)).toBeVisible({ timeout: 20_000 })
    await expect(
      managerPage.getByText(
        /the new service mode now applies to future orders while in-flight work stays on its current path/i,
      ),
    ).toBeVisible({ timeout: 20_000 })

    const serviceModeAfterResponse = await managerApiContext.get(
      `/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`,
    )
    expect(serviceModeAfterResponse.status()).toBe(200)
    const serviceModeAfter =
      (await serviceModeAfterResponse.json()) as ManagerRestaurantServiceModeState
    expect(serviceModeAfter.serviceMode).toBe(targetServiceMode)

    const secondProbeTable = await ensureProofTable(
      managerApiContext,
      'Sprint 23 service mode proof',
    )
    const afterOrder = await createOrderProbe(
      managerApiContext,
      customerPage,
      customerApiContext,
      secondProbeTable.id,
      targetServiceMode,
    )

    expect(afterOrder.status).toBe(getExpectedOrderStatus(targetServiceMode))
    expect(afterOrder.status).not.toBe(beforeOrder.status)

    removeMatchingEntries(
      managerCollectors.consoleErrors,
      /WebSocket connection to 'ws:\/\/api\.cauppo\.localhost\/v1\/ws' failed: HTTP Authentication failed; no valid credentials available/i,
    )
    removeMatchingEntries(
      customerCollectors.consoleErrors,
      /WebSocket connection to 'ws:\/\/api\.cauppo\.localhost\/v1\/ws' failed: HTTP Authentication failed; no valid credentials available/i,
    )

    assertNoOwnerRuntimeFailures(managerCollectors, { trackUnauthorizedResponses: true })
    assertNoOwnerRuntimeFailures(customerCollectors, { trackUnauthorizedResponses: true })

    await customerApiContext.dispose().catch(() => {})
    customerApiContext = null
    await customerContext.close().catch(() => {})
    customerContext = null
  } finally {
    if (managerApiContext && originalServiceMode) {
      await managerApiContext
        .put(`/api${MANAGER_RESTAURANT_ENDPOINTS.serviceMode}`, {
          data: {
            serviceMode: originalServiceMode,
          },
        })
        .catch(() => null)
    }

    if (customerApiContext) {
      await customerApiContext.dispose().catch(() => {})
    }

    if (managerApiContext) {
      await managerApiContext.dispose().catch(() => {})
    }

    if (customerContext) {
      await customerContext.close().catch(() => {})
    }

    await managerContext.close().catch(() => {})
  }
})
