import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { type Page, type Response, test as base, expect } from '@playwright/test'

import {
  OWNER_ENDPOINTS,
  type OwnerCancelOrganizationTransferResponse,
  type OwnerOrganizationTransferReceipt,
  type OwnerOrganizationTransferResponse,
} from '../contracts/rest/owner.contract'
import {
  assertNoOwnerRuntimeFailures,
  attachOwnerRuntimeCollectors,
  createOwnerStorageStateFixtures,
  openOwnerWorkspaceDestinationFromProfile,
  persistOwnerStorageState,
  restoreOwnerRoute,
} from './owner-auth'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/profile'),
)

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const workspaceRoot = path.resolve(frontendRoot, '..')
const composeEnvFilePath = path.join(workspaceRoot, 'envs', '.env.test')
const approvedComposeUserServiceDatabaseName = readApprovedComposeUserServiceDatabaseName()
const approvedApiBaseUrl = readApprovedApiBaseUrl()

type TransferRecipientFixture = {
  email: string
  name: string
  password: string
  forwardedIp: string
}

function buildSyntheticForwardedIp() {
  const entropy = `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
  let hash = 0

  for (const character of entropy) {
    hash = (hash * 33 + character.charCodeAt(0)) >>> 0
  }

  return `198.51.${(hash >>> 8) % 256}.${(hash % 254) + 1}`
}

function buildTransferRecipientFixture(): TransferRecipientFixture {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  return {
    email: `owner-transfer-${uniqueSuffix}@cauppo.test`,
    name: `Owner Transfer Recipient ${uniqueSuffix}`,
    password: 'TestPass123!',
    forwardedIp: buildSyntheticForwardedIp(),
  }
}

function getResponsePathname(response: Response) {
  return new URL(response.url()).pathname
}

function isOwnerTransferReadResponse(response: Response) {
  return (
    response.request().method() === 'GET' &&
    getResponsePathname(response).endsWith(OWNER_ENDPOINTS.organizationTransfer)
  )
}

function isOwnerTransferCreateResponse(response: Response) {
  return (
    response.request().method() === 'POST' &&
    getResponsePathname(response).endsWith(OWNER_ENDPOINTS.organizationTransfer)
  )
}

function isOwnerTransferCancelResponse(response: Response) {
  return (
    response.request().method() === 'DELETE' &&
    /\/v1\/owner\/organization\/transfer\/[^/]+$/.test(getResponsePathname(response))
  )
}

function expectOwnerTransferReadOk(response: Response, label: string) {
  expect(response.status(), `${label} expected HTTP 200 from ${response.url()}`).toBe(200)
}

function parseDotEnv(envFilePath: string) {
  const entries: Record<string, string> = {}

  for (const rawLine of fs.readFileSync(envFilePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()

    if (line.length === 0 || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')

    if (separatorIndex <= 0) {
      continue
    }

    entries[line.slice(0, separatorIndex).trim()] = line.slice(separatorIndex + 1).trim()
  }

  return entries
}

function readApprovedComposeUserServiceDatabaseName() {
  const composeEnvEntries = parseDotEnv(composeEnvFilePath)
  const rawUserServiceDatabaseUrl = composeEnvEntries.USER_SERVICE_DATABASE_URL

  if (!rawUserServiceDatabaseUrl) {
    throw new Error(
      `Approved compose env file is missing USER_SERVICE_DATABASE_URL: ${composeEnvFilePath}`,
    )
  }

  let databaseUrl: URL

  try {
    databaseUrl = new URL(rawUserServiceDatabaseUrl)
  } catch {
    throw new Error(
      `Approved compose env file has an invalid USER_SERVICE_DATABASE_URL: ${rawUserServiceDatabaseUrl}`,
    )
  }

  const databaseName = databaseUrl.pathname.replace(/^\//, '')

  if (!databaseName) {
    throw new Error(
      `Approved compose USER_SERVICE_DATABASE_URL does not include a database name: ${rawUserServiceDatabaseUrl}`,
    )
  }

  return databaseName
}

function readApprovedApiBaseUrl() {
  const apiBaseUrl = process.env.FRONTEND_VITE_API_BASE_URL

  if (!apiBaseUrl) {
    throw new Error('Frontend E2E harness is missing FRONTEND_VITE_API_BASE_URL.')
  }

  return apiBaseUrl.replace(/\/$/, '')
}

function expectOwnerTransferMutationStatus(response: Response, status: number, label: string) {
  expect(response.status(), `${label} expected HTTP ${status} from ${response.url()}`).toBe(status)
}

async function expectRecipientControlsHidden(page: Page) {
  const hiddenControlNames = [/^Accept/i, /^Decline/i, /^Complete/i, /^Pay/i] as const

  for (const name of hiddenControlNames) {
    await expect(page.getByRole('button', { name })).toHaveCount(0)
    await expect(page.getByRole('link', { name })).toHaveCount(0)
  }
}

function forceTransferExpiredInDatabase(transferId: string) {
  const sql = `UPDATE ownership_transfers
SET expires_at = NOW() - INTERVAL '2 hours'
WHERE id = '${transferId}' AND status = 'PENDING'
RETURNING id, status, expires_at::text;`

  try {
    const output = execFileSync(
      'docker',
      [
        'compose',
        '--env-file',
        composeEnvFilePath,
        'exec',
        '-T',
        'postgres',
        'psql',
        '-U',
        'postgres',
        '-d',
        approvedComposeUserServiceDatabaseName,
        '-A',
        '-t',
        '-F',
        '|',
        '-c',
        sql,
      ],
      {
        cwd: workspaceRoot,
        encoding: 'utf8',
        maxBuffer: 1024 * 1024,
        timeout: 120_000,
      },
    ).trim()

    expect(output, `Expected a durable expiry update for transfer ${transferId}.`).not.toBe('')

    const [updatedTransferId, updatedStatus] = output.split('|')

    expect(updatedTransferId).toBe(transferId)
    expect(updatedStatus).toBe('PENDING')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    throw new Error(`Failed to force transfer ${transferId} overdue in Postgres: ${message}`)
  }
}

async function formatOwnerDateTime(page: Page, value: string) {
  return page.evaluate((isoValue) => {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoValue))
  }, value)
}

async function expectVisibleTransferState(
  page: Page,
  transfer: NonNullable<OwnerOrganizationTransferResponse['transfer']>,
) {
  await expect(page.getByText(`To: ${transfer.targetEmail}`, { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByText(transfer.status, { exact: true }).first()).toBeVisible({
    timeout: 20_000,
  })

  const formattedExpiresAt = await formatOwnerDateTime(page, transfer.expiresAt)
  await expect(page.getByText(`Expires: ${formattedExpiresAt}`, { exact: true })).toBeVisible({
    timeout: 20_000,
  })

  if (transfer.status === 'PENDING') {
    await expect(page.getByRole('button', { name: 'Cancel transfer', exact: true })).toBeVisible({
      timeout: 20_000,
    })
  } else {
    await expect(page.getByRole('button', { name: 'Cancel transfer', exact: true })).toHaveCount(0)
  }

  if (transfer.status === 'CANCELLED' && transfer.cancelledAt) {
    const formattedCancelledAt = await formatOwnerDateTime(page, transfer.cancelledAt)
    await expect(
      page.getByText(`Current state: Cancelled by you ${formattedCancelledAt}`, { exact: true }),
    ).toBeVisible({ timeout: 20_000 })
  }

  await expect(page.getByText('Current-owner visibility', { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await expectRecipientControlsHidden(page)
}

async function ensureTransferRecipientAccount(page: Page, recipient: TransferRecipientFixture) {
  const response = await page.request.post(`${approvedApiBaseUrl}/v1/auth/register`, {
    data: {
      name: recipient.name,
      email: recipient.email,
      password: recipient.password,
    },
    headers: {
      'x-forwarded-for': recipient.forwardedIp,
      'x-real-ip': recipient.forwardedIp,
    },
  })

  expect(
    [201, 409].includes(response.status()),
    `Expected recipient registration to return 201 or 409 from ${response.url()}, received ${response.status()}.`,
  ).toBe(true)
}

test('Sprint 10 Task 6.8: current owner initiates a live ownership transfer, sees pending visibility with expiresAt, then cancels into the owner-side cancelled state', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const transferHeading = page.getByRole('heading', { name: 'Ownership Transfer', exact: true })

  const initialTransferReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
    timeout: 20_000,
  })

  await test.step('enter the owner transfer route from the profile workspace and confirm recipient-side controls are absent', async () => {
    await openOwnerWorkspaceDestinationFromProfile(page, workerStorageState, {
      cardTitle: 'Ownership transfer',
      destination: '/owner/transfer',
      readyLocator: transferHeading,
    })

    await expect(transferHeading).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/owner\/transfer$/)
    await expect(page.getByText('Current owner only', { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await expectRecipientControlsHidden(page)
  })

  const initialTransferRead = await initialTransferReadPromise
  expectOwnerTransferReadOk(initialTransferRead, 'Initial owner transfer read')

  const initialTransferBody =
    (await initialTransferRead.json()) as OwnerOrganizationTransferResponse

  await test.step('clear any existing pending transfer so the live test can initiate a fresh request', async () => {
    const existingTransfer = initialTransferBody.transfer

    if (existingTransfer?.status !== 'PENDING') {
      if (existingTransfer) {
        await expectVisibleTransferState(page, existingTransfer)
      }

      return
    }

    await expectVisibleTransferState(page, existingTransfer)

    const cancelResponsePromise = page.waitForResponse(isOwnerTransferCancelResponse, {
      timeout: 20_000,
    })
    const cancelledReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
      timeout: 20_000,
    })

    await page.getByRole('button', { name: 'Cancel transfer', exact: true }).click()

    const cancelResponse = await cancelResponsePromise
    expectOwnerTransferMutationStatus(cancelResponse, 200, 'Precondition owner transfer cancel')

    const cancelledRead = await cancelledReadPromise
    expectOwnerTransferReadOk(cancelledRead, 'Post-precondition owner transfer read')

    const cancelledBody = (await cancelledRead.json()) as OwnerOrganizationTransferResponse

    expect(cancelledBody.transfer).not.toBeNull()
    expect(cancelledBody.transfer?.status).toBe('CANCELLED')

    if (cancelledBody.transfer) {
      await expectVisibleTransferState(page, cancelledBody.transfer)
    }
  })

  await test.step('initiate a fresh live transfer and verify pending visibility includes the returned expiresAt', async () => {
    const recipient = buildTransferRecipientFixture()
    const createTransferResponsePromise = page.waitForResponse(isOwnerTransferCreateResponse, {
      timeout: 20_000,
    })
    const pendingReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
      timeout: 20_000,
    })

    await ensureTransferRecipientAccount(page, recipient)

    await page.getByLabel('Recipient email').fill(recipient.email)
    await page.getByLabel('Confirmation').fill('TRANSFER')
    await expect(page.getByRole('button', { name: 'Initiate transfer', exact: true })).toBeEnabled()
    await expectRecipientControlsHidden(page)

    await page.getByRole('button', { name: 'Initiate transfer', exact: true }).click()

    const createTransferResponse = await createTransferResponsePromise
    expectOwnerTransferMutationStatus(createTransferResponse, 201, 'Owner transfer initiate')

    const createTransferBody =
      (await createTransferResponse.json()) as OwnerOrganizationTransferReceipt
    expect(createTransferBody).toEqual(
      expect.objectContaining({
        transferId: expect.any(String),
        status: 'PENDING',
        expiresAt: expect.any(String),
        createdAt: expect.any(String),
      }),
    )

    const pendingRead = await pendingReadPromise
    expectOwnerTransferReadOk(pendingRead, 'Pending owner transfer read')

    const pendingBody = (await pendingRead.json()) as OwnerOrganizationTransferResponse

    expect(pendingBody.transfer).not.toBeNull()
    expect(pendingBody.transfer).toMatchObject({
      transferId: createTransferBody.transferId,
      status: 'PENDING',
      targetEmail: recipient.email,
      expiresAt: createTransferBody.expiresAt,
    })

    if (!pendingBody.transfer) {
      throw new Error('Expected the initiated transfer to remain visible to the current owner.')
    }

    await expect(page.getByText('Transfer initiated', { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await expectVisibleTransferState(page, pendingBody.transfer)
  })

  await test.step('cancel the pending transfer and verify the owner-side cancelled state still excludes recipient completion controls', async () => {
    const cancelTransferResponsePromise = page.waitForResponse(isOwnerTransferCancelResponse, {
      timeout: 20_000,
    })
    const cancelledReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
      timeout: 20_000,
    })

    await page.getByRole('button', { name: 'Cancel transfer', exact: true }).click()

    const cancelTransferResponse = await cancelTransferResponsePromise
    expectOwnerTransferMutationStatus(cancelTransferResponse, 200, 'Owner transfer cancel')

    const cancelTransferBody =
      (await cancelTransferResponse.json()) as OwnerCancelOrganizationTransferResponse
    expect(cancelTransferBody).toEqual(
      expect.objectContaining({
        transferId: expect.any(String),
        status: 'CANCELLED',
        cancelledAt: expect.any(String),
      }),
    )

    const cancelledRead = await cancelledReadPromise
    expectOwnerTransferReadOk(cancelledRead, 'Cancelled owner transfer read')

    const cancelledBody = (await cancelledRead.json()) as OwnerOrganizationTransferResponse

    expect(cancelledBody.transfer).not.toBeNull()
    expect(cancelledBody.transfer).toMatchObject({
      transferId: cancelTransferBody.transferId,
      status: 'CANCELLED',
      cancelledAt: cancelTransferBody.cancelledAt,
    })

    if (!cancelledBody.transfer) {
      throw new Error('Expected the cancelled transfer to remain visible to the current owner.')
    }

    await expect(
      page.getByRole('heading', { name: 'Transfer cancelled', exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await expectVisibleTransferState(page, cancelledBody.transfer)
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})

test('Sprint 10 Task 6.9: current owner sees expired transfer visibility on /owner/transfer and no recipient acceptance, completion, or payment actions', async ({
  page,
  workerStorageState,
}) => {
  test.setTimeout(120_000)

  const collectors = attachOwnerRuntimeCollectors(page, { trackUnauthorizedResponses: true })
  const transferHeading = page.getByRole('heading', { name: 'Ownership Transfer', exact: true })

  const initialTransferReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
    timeout: 20_000,
  })

  await test.step('enter the owner transfer route from the profile workspace and confirm current-owner-only visibility', async () => {
    await openOwnerWorkspaceDestinationFromProfile(page, workerStorageState, {
      cardTitle: 'Ownership transfer',
      destination: '/owner/transfer',
      readyLocator: transferHeading,
    })

    await expect(transferHeading).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/owner\/transfer$/)
    await expect(page.getByText('Current owner only', { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await expectRecipientControlsHidden(page)
  })

  const initialTransferRead = await initialTransferReadPromise
  expectOwnerTransferReadOk(initialTransferRead, 'Initial owner transfer read for expiry flow')

  const initialTransferBody =
    (await initialTransferRead.json()) as OwnerOrganizationTransferResponse

  await test.step('clear any existing pending transfer so the expiry flow can create a fresh live request', async () => {
    const existingTransfer = initialTransferBody.transfer

    if (existingTransfer?.status !== 'PENDING') {
      if (existingTransfer) {
        await expectVisibleTransferState(page, existingTransfer)
      }

      return
    }

    await expectVisibleTransferState(page, existingTransfer)

    const cancelResponsePromise = page.waitForResponse(isOwnerTransferCancelResponse, {
      timeout: 20_000,
    })
    const cancelledReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
      timeout: 20_000,
    })

    await page.getByRole('button', { name: 'Cancel transfer', exact: true }).click()

    const cancelResponse = await cancelResponsePromise
    expectOwnerTransferMutationStatus(
      cancelResponse,
      200,
      'Precondition owner transfer cancel for expiry flow',
    )

    const cancelledRead = await cancelledReadPromise
    expectOwnerTransferReadOk(
      cancelledRead,
      'Post-precondition owner transfer read for expiry flow',
    )

    const cancelledBody = (await cancelledRead.json()) as OwnerOrganizationTransferResponse

    expect(cancelledBody.transfer).not.toBeNull()
    expect(cancelledBody.transfer?.status).toBe('CANCELLED')

    if (cancelledBody.transfer) {
      await expectVisibleTransferState(page, cancelledBody.transfer)
    }
  })

  const recipient = buildTransferRecipientFixture()
  let createdTransfer: OwnerOrganizationTransferReceipt | null = null

  await test.step('initiate a fresh live transfer that can be moved into an overdue durable state', async () => {
    const createTransferResponsePromise = page.waitForResponse(isOwnerTransferCreateResponse, {
      timeout: 20_000,
    })
    const pendingReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
      timeout: 20_000,
    })

    await ensureTransferRecipientAccount(page, recipient)

    await page.getByLabel('Recipient email').fill(recipient.email)
    await page.getByLabel('Confirmation').fill('TRANSFER')
    await expect(page.getByRole('button', { name: 'Initiate transfer', exact: true })).toBeEnabled()
    await expectRecipientControlsHidden(page)

    await page.getByRole('button', { name: 'Initiate transfer', exact: true }).click()

    const createTransferResponse = await createTransferResponsePromise
    expectOwnerTransferMutationStatus(
      createTransferResponse,
      201,
      'Owner transfer initiate for expiry flow',
    )

    createdTransfer = (await createTransferResponse.json()) as OwnerOrganizationTransferReceipt
    expect(createdTransfer).toEqual(
      expect.objectContaining({
        transferId: expect.any(String),
        status: 'PENDING',
        expiresAt: expect.any(String),
        createdAt: expect.any(String),
      }),
    )

    const pendingRead = await pendingReadPromise
    expectOwnerTransferReadOk(pendingRead, 'Pending owner transfer read before expiry promotion')

    const pendingBody = (await pendingRead.json()) as OwnerOrganizationTransferResponse

    expect(pendingBody.transfer).not.toBeNull()
    expect(pendingBody.transfer).toMatchObject({
      transferId: createdTransfer.transferId,
      status: 'PENDING',
      targetEmail: recipient.email,
      expiresAt: createdTransfer.expiresAt,
    })

    if (!pendingBody.transfer) {
      throw new Error(
        'Expected the newly initiated transfer to remain visible before expiry promotion.',
      )
    }

    await expectVisibleTransferState(page, pendingBody.transfer)
  })

  await test.step('force the live transfer overdue in Postgres and verify the next owner read promotes it to EXPIRED', async () => {
    if (!createdTransfer) {
      throw new Error('Expected a created transfer before forcing the overdue precondition.')
    }

    forceTransferExpiredInDatabase(createdTransfer.transferId)
    const expiredReadPromise = page.waitForResponse(isOwnerTransferReadResponse, {
      timeout: 20_000,
    })

    await page.reload()
    await expect(transferHeading).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/owner\/transfer$/)

    const expiredRead = await expiredReadPromise
    expectOwnerTransferReadOk(expiredRead, 'Expired owner transfer read')

    const expiredBody = (await expiredRead.json()) as OwnerOrganizationTransferResponse

    expect(expiredBody.transfer).not.toBeNull()
    expect(expiredBody.transfer).toMatchObject({
      transferId: createdTransfer.transferId,
      status: 'EXPIRED',
      targetEmail: recipient.email,
      expiredAt: expect.any(String),
    })

    if (!expiredBody.transfer) {
      throw new Error(
        'Expected the overdue transfer to remain visible to the current owner as EXPIRED.',
      )
    }

    expect(new Date(expiredBody.transfer.expiresAt).getTime()).toBeLessThan(Date.now())

    await expectVisibleTransferState(page, expiredBody.transfer)

    const formattedExpiredAt = await formatOwnerDateTime(
      page,
      expiredBody.transfer.expiredAt ?? expiredBody.transfer.expiresAt,
    )

    await expect(page.getByText('Transfer expired', { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await expect(
      page.getByText(`Current state: Expired ${formattedExpiredAt}`, { exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByText(
        'This request can no longer be accepted. Start a new transfer when you are ready to offer ownership again.',
        { exact: true },
      ),
    ).toBeVisible({ timeout: 20_000 })
    await expectRecipientControlsHidden(page)
  })

  await persistOwnerStorageState(page, workerStorageState)
  assertNoOwnerRuntimeFailures(collectors, { trackUnauthorizedResponses: true })
})
