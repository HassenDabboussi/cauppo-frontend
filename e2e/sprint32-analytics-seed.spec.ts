import { expect, test as base } from '@playwright/test'

import { createOwnerStorageStateFixtures } from './owner-auth'
import {
  createSprint32AnalyticsSeedHarness,
  disposeSprint32AnalyticsSeedHarness,
  seedSprint32PaidSharedOrder,
} from './sprint32-analytics-seed-proof'

const test = base.extend<Record<string, never>, { workerStorageState: string }>(
  createOwnerStorageStateFixtures('/owner/managers'),
)

test(
  'Sprint 32 analytics seed proof creates a paid shared-table order through the real stack',
  async ({ browser, page, workerStorageState }) => {
    const harness = await createSprint32AnalyticsSeedHarness(
      browser,
      page,
      workerStorageState,
      'Sprint32-Seed',
    )

    try {
      const seededOrder = await seedSprint32PaidSharedOrder(harness)

      expect(seededOrder.orderId).toBeTruthy()
      expect(seededOrder.tableId).toBe(harness.fixture.table.id)
      expect(seededOrder.tableSessionId).toBeTruthy()
    } finally {
      await disposeSprint32AnalyticsSeedHarness(harness)
    }
  },
)
