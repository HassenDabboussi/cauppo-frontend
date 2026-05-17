import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from '../owner-auth'
import {
  createCashierCertificationHarness,
  disposeCashierCertificationHarness,
  payCashierOrder,
  seedServedCashierOrder,
} from './cashier-certification-harness'
import {
  connectNotificationSocket,
  findOrderMessage,
  readSprint26CashierLaneReadiness,
  type SocketCapture,
} from './cashier-realtime-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test.describe.configure({ mode: 'serial', timeout: 300_000 })

test('cashier websocket receives generic order_update events for payable entry and paid settlement', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const readiness = readSprint26CashierLaneReadiness()
  expect(readiness.rabbitmqReady).toBe(true)

  const harness = await createCashierCertificationHarness(browser, page, workerStorageState)
  let socketCapture: SocketCapture | null = null

  try {
    socketCapture = await connectNotificationSocket(harness.cashierPage)
    const proof = await seedServedCashierOrder(harness, 'Cashier Realtime')

    await expect
      .poll(
        async () =>
          findOrderMessage(
            (await socketCapture?.readMessages()) ?? [],
            (message) =>
              message.type === 'order_update' &&
              message.routingKey === 'order.status_changed' &&
              message.data?.orderId === proof.orderId &&
              message.data?.newStatus === 'SERVED',
          ),
        { timeout: 20_000 },
      )
      .not.toBeNull()

    await payCashierOrder(harness.cashierApiContext, proof.orderId, harness.cashierActorId)

    await expect
      .poll(
        async () =>
          findOrderMessage(
            (await socketCapture?.readMessages()) ?? [],
            (message) =>
              message.type === 'order_update' &&
              message.routingKey === 'order.paid' &&
              message.data?.orderId === proof.orderId,
          ),
        { timeout: 20_000 },
      )
      .not.toBeNull()
  } finally {
    if (socketCapture) {
      await socketCapture.close().catch(() => {})
    }
    await disposeCashierCertificationHarness(harness)
  }
})
