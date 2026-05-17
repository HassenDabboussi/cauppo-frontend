import type { APIRequestContext, Browser, Page } from '@playwright/test'
import { expect } from '@playwright/test'

import {
  CASHIER_ENDPOINTS,
  type CashierOrdersResponse,
  type CashierPayOrderResponse,
  type CashierQueueOrder,
  type CashierSummaryResponse,
} from '../../contracts/rest/cashier.contract'
import { KITCHEN_ENDPOINTS } from '../../contracts/rest/kitchen.contract'
import {
  type WaiterServeOrderResponse,
  WAITER_ORDERS_ENDPOINTS,
} from '../../contracts/rest/waiter-orders.contract'
import {
  selectCashierRole,
  ensureAcceptedCashierRolePickerState,
  provisionAcceptedCashierRolePickerState,
  restoreAcceptedCashierRolePickerState,
} from './accepted-cashier-proof'
import { selectChefRole } from '../kitchen/accepted-chef-proof'
import {
  acceptOrder,
  createActiveRoleApiContext,
  createCustomerOrder,
  createKitchenCertificationHarness,
  createOrderableMenuItem,
  createProofTable,
  disposeKitchenCertificationHarness,
  ensureServiceMode,
  type CreatedMenuProof,
  type CreatedProofTable,
  type KitchenCertificationHarness,
} from '../kitchen/remediation-proof-helpers'
import { readStoredAuthSession } from '../phase-3-auth-proof'

export type CashierCertificationHarness = KitchenCertificationHarness & {
  chefApiContext: APIRequestContext
  cashierContext: Awaited<ReturnType<Browser['newContext']>>
  cashierPage: Page
  cashierApiContext: APIRequestContext
  cashierActorId: string
}

export type ServedCashierOrderProof = {
  table: CreatedProofTable
  menuItem: CreatedMenuProof
  orderId: string
  totalPrice: number
  servedOrder: WaiterServeOrderResponse
}

function expectNonEmptyString(value: unknown, label: string): string {
  expect(typeof value, `${label} should be a string`).toBe('string')
  expect((value as string).trim(), `${label} should not be empty`).not.toBe('')
  return value as string
}

export async function createCashierCertificationHarness(
  browser: Browser,
  page: Page,
  workerStorageState: string,
): Promise<CashierCertificationHarness> {
  const kitchenHarness = await createKitchenCertificationHarness(browser, page, workerStorageState)

  await ensureAcceptedCashierRolePickerState(browser).catch(async () => {
    await provisionAcceptedCashierRolePickerState(browser)
  })

  const { cashierContext, cashierPage } = await restoreAcceptedCashierRolePickerState(browser)

  await selectCashierRole(cashierPage)
  await expect
    .poll(
      async () => (await readStoredAuthSession(cashierPage)).activeRole?.selectedRole.role ?? null,
    )
    .toBe('CASHIER')

  await selectChefRole(kitchenHarness.chefPage)
  await expect
    .poll(
      async () =>
        (await readStoredAuthSession(kitchenHarness.chefPage)).activeRole?.selectedRole.role ??
        null,
    )
    .toBe('CHEF')

  const chefApiContext = await createActiveRoleApiContext(kitchenHarness.chefPage)
  const cashierApiContext = await createActiveRoleApiContext(cashierPage)
  const cashierSession = await readStoredAuthSession(cashierPage)

  return {
    ...kitchenHarness,
    chefApiContext,
    cashierContext,
    cashierPage,
    cashierApiContext,
    cashierActorId: expectNonEmptyString(cashierSession.binding?.subject, 'Cashier actor subject'),
  }
}

export async function disposeCashierCertificationHarness(harness: CashierCertificationHarness) {
  await harness.chefApiContext.dispose().catch(() => {})
  await harness.cashierApiContext.dispose().catch(() => {})
  await harness.cashierContext.close().catch(() => {})
  await disposeKitchenCertificationHarness(harness)
}

export async function readCashierQueue(
  cashierApiContext: APIRequestContext,
  status?: 'PAID',
): Promise<CashierOrdersResponse> {
  const response = await cashierApiContext.get(`/api${CASHIER_ENDPOINTS.collection}`, {
    params: status ? { status } : undefined,
  })

  expect(response.status()).toBe(200)
  return (await response.json()) as CashierOrdersResponse
}

export async function readCashierSummary(
  cashierApiContext: APIRequestContext,
): Promise<CashierSummaryResponse> {
  const response = await cashierApiContext.get(`/api${CASHIER_ENDPOINTS.summary}`)
  expect(response.status()).toBe(200)
  return (await response.json()) as CashierSummaryResponse
}

export async function waitForCashierQueueOrder(
  cashierApiContext: APIRequestContext,
  orderId: string,
  status?: 'PAID',
  timeoutMs = 30_000,
): Promise<CashierQueueOrder> {
  const deadline = Date.now() + timeoutMs
  let lastOrders: ReadonlyArray<CashierQueueOrder> = []

  while (Date.now() < deadline) {
    const ordersResponse = await readCashierQueue(cashierApiContext, status)
    lastOrders = ordersResponse.orders
    const matchedOrder = ordersResponse.orders.find((order) => order.id === orderId)

    if (matchedOrder) {
      return matchedOrder
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 1_000)
    })
  }

  throw new Error(
    `Cashier order ${orderId} was not visible in ${status ?? 'queue'} reads within ${timeoutMs} ms. Last observed orders: ${lastOrders.map((order) => order.id).join(', ') || 'none'}`,
  )
}

export async function payCashierOrder(
  cashierApiContext: APIRequestContext,
  orderId: string,
  cashierActorId: string,
): Promise<CashierPayOrderResponse> {
  const response = await cashierApiContext.post(`/api${CASHIER_ENDPOINTS.pay(orderId)}`, {
    data: {
      paid_by: cashierActorId,
    },
  })

  expect(response.status()).toBe(200)
  return (await response.json()) as CashierPayOrderResponse
}

export async function seedServedCashierOrder(
  harness: CashierCertificationHarness,
  label: string,
): Promise<ServedCashierOrderProof> {
  await ensureServiceMode(harness.managerApiContext, 'WAITER')
  const table = await createProofTable(harness.managerApiContext, label)
  const menuItem = await createOrderableMenuItem(harness.managerApiContext)
  const order = await createCustomerOrder(harness.customerApiContext, table, menuItem, 'WAITER')

  await acceptOrder(harness.waiterApiContext, order.id)

  const prepareOrderResponse = await harness.chefApiContext.post(
    `/api${KITCHEN_ENDPOINTS.prepare(order.id)}`,
    { data: {} },
  )
  expect(prepareOrderResponse.status()).toBe(200)

  const readyOrderResponse = await harness.chefApiContext.post(
    `/api${KITCHEN_ENDPOINTS.readyAction(order.id)}`,
    { data: {} },
  )
  expect(readyOrderResponse.status()).toBe(200)

  const serveOrderResponse = await harness.waiterApiContext.post(
    `/api${WAITER_ORDERS_ENDPOINTS.serve(order.id)}`,
    { data: {} },
  )
  expect(serveOrderResponse.status()).toBe(200)

  const servedOrder = (await serveOrderResponse.json()) as WaiterServeOrderResponse
  expect(servedOrder.status).toBe('SERVED')
  expect(servedOrder.tableNumber).toBe(table.number)

  await waitForCashierQueueOrder(harness.cashierApiContext, order.id)

  return {
    table,
    menuItem,
    orderId: order.id,
    totalPrice: servedOrder.totalPrice,
    servedOrder,
  }
}
