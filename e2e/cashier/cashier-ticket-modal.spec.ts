import { expect, test as base } from '@playwright/test'

import {
  CASHIER_ENDPOINTS,
  type CashierTicketResponse,
} from '../../contracts/rest/cashier.contract'
import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createCashierCertificationHarness,
  disposeCashierCertificationHarness,
  seedServedCashierOrder,
} from './cashier-certification-harness'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

test('cashier ticket modal renders receipt details for a live payable order', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createCashierCertificationHarness(browser, page, workerStorageState)

  try {
    const proof = await seedServedCashierOrder(harness, 'Cashier Ticket')
    const ticketResponse = await harness.cashierApiContext.get(
      `/api${CASHIER_ENDPOINTS.byId(proof.orderId)}`,
    )
    expect(ticketResponse.status()).toBe(200)
    const ticket = (await ticketResponse.json()) as CashierTicketResponse
    expect(ticket.items.length).toBeGreaterThan(0)
    const firstTicketItem = ticket.items[0]

    await harness.cashierPage.goto('/cashier')
    await expect(harness.cashierPage).toHaveURL(/\/cashier(?:\/|$)/, { timeout: 20_000 })
    const seededOrderCard = harness.cashierPage
      .getByRole('button')
      .filter({ hasText: `#${proof.orderId}` })
      .first()

    await expect(seededOrderCard).toBeVisible({ timeout: 20_000 })
    await seededOrderCard.click()

    await expect(
      harness.cashierPage.getByRole('heading', { name: 'Order ticket', exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(harness.cashierPage.getByText(new RegExp(`#${proof.orderId}$`))).toBeVisible()
    await expect(
      harness.cashierPage.getByText(`${firstTicketItem.quantity ?? 0}x ${firstTicketItem.name}`, {
        exact: true,
      }),
    ).toBeVisible()
    await expect(
      harness.cashierPage
        .getByRole('dialog')
        .getByText(formatCurrency(ticket.total), { exact: true })
        .last(),
    ).toBeVisible()
    await expect(
      harness.cashierPage.getByText('Cashier receipt view', { exact: true }),
    ).toBeVisible()
    await expect(
      harness.cashierPage.getByRole('button', { name: 'Mark paid', exact: true }),
    ).toBeVisible()
  } finally {
    await disposeCashierCertificationHarness(harness)
  }
})
