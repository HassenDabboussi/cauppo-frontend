import { expect } from '@playwright/test'

import {
  createSprint27CustomerJourneyHarness,
  createSprint27WaiterTableAndMenu,
  disposeSprint27CustomerJourneyHarness,
  sprint27CustomerTimeoutMs,
  test,
} from './sprint27-customer-proof'

test.describe.configure({ mode: 'serial', timeout: sprint27CustomerTimeoutMs })

test('sprint 27 customer scanner resolves a real table context after direct landing on /scanner', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)

  try {
    const { table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Scanner',
    )
    const manualTargetInput = harness.customerPage.getByPlaceholder('Paste table link or table ID')
    const continueButton = harness.customerPage.getByRole('button', {
      name: 'Continue',
      exact: true,
    })

    await harness.customerPage.goto('/scanner')
    await expect(
      harness.customerPage.getByRole('heading', { name: /scan your table qr/i }),
    ).toBeVisible()

    await manualTargetInput.fill('not-a-cauppo-target')
    await expect(continueButton).toBeDisabled()

    await manualTargetInput.fill(table.id)
    await expect(continueButton).toBeEnabled()
    await continueButton.click()

    await expect(harness.customerPage).toHaveURL(new RegExp(`/table/${table.id}$`), {
      timeout: 20_000,
    })
    await expect(
      harness.customerPage.getByRole('button', { name: 'Start Shared Session', exact: true }),
    ).toBeVisible()
    await expect(
      harness.customerPage.getByRole('button', { name: 'Order Independently', exact: true }),
    ).toBeVisible()
    await expect(
      harness.customerPage.getByRole('button', { name: 'Browse Menu Only', exact: true }),
    ).toBeVisible()
  } finally {
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})
