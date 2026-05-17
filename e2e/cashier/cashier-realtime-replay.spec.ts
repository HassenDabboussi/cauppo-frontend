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

test('cashier reconnect replays missed updates when notification-service reports replaySafe=true', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const readiness = readSprint26CashierLaneReadiness()
  test.skip(
    !readiness.replaySafe,
    'Sprint 26 replay proof only runs when notification-service reports replaySafe=true.',
  )

  const harness = await createCashierCertificationHarness(browser, page, workerStorageState)
  let initialSocket: SocketCapture | null = null
  let replaySocket: SocketCapture | null = null

  try {
    initialSocket = await connectNotificationSocket(harness.cashierPage)
    const proof = await seedServedCashierOrder(harness, 'Cashier Replay')

    await expect
      .poll(
        async () =>
          findOrderMessage(
            (await initialSocket?.readMessages()) ?? [],
            (message) =>
              message.routingKey === 'order.status_changed' &&
              message.data?.orderId === proof.orderId &&
              message.data?.newStatus === 'SERVED',
          ),
        { timeout: 20_000 },
      )
      .not.toBeNull()

    const servedEnvelope = findOrderMessage(
      await initialSocket.readMessages(),
      (message) =>
        message.routingKey === 'order.status_changed' &&
        message.data?.orderId === proof.orderId &&
        message.data?.newStatus === 'SERVED',
    )

    if (!servedEnvelope?.occurredAt || !servedEnvelope.eventId) {
      throw new Error('A reconnect cursor could not be derived from the served-order live event.')
    }

    await initialSocket.close()
    initialSocket = null

    await payCashierOrder(harness.cashierApiContext, proof.orderId, harness.cashierActorId)

    replaySocket = await connectNotificationSocket(harness.cashierPage, {
      lastEventAt: servedEnvelope.occurredAt,
      lastEventId: servedEnvelope.eventId,
    })

    await expect
      .poll(
        async () =>
          findOrderMessage(
            (await replaySocket?.readMessages()) ?? [],
            (message) =>
              message.type === 'order_update' &&
              message.routingKey === 'order.paid' &&
              message.data?.orderId === proof.orderId,
          ),
        { timeout: 20_000 },
      )
      .not.toBeNull()
  } finally {
    if (initialSocket) {
      await initialSocket.close().catch(() => {})
    }
    if (replaySocket) {
      await replaySocket.close().catch(() => {})
    }
    await disposeCashierCertificationHarness(harness)
  }
})
