import { chromium } from '@playwright/test'

import {
  createSprint27CustomerJourneyHarness,
  createSprint27WaiterTableAndMenu,
  disposeSprint27CustomerJourneyHarness,
  navigateScannerToTable,
} from './customer/sprint27-customer-proof.ts'

const workerStorageState = process.argv[2]

if (!workerStorageState) {
  throw new Error('Expected worker storage state path as argv[2].')
}

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  storageState: workerStorageState,
  serviceWorkers: 'block',
})
const page = await context.newPage()

const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)

try {
  const { table } = await createSprint27WaiterTableAndMenu(
    harness.managerApiContext,
    'Sprint27-Debug',
  )

  const tableContextResponse = await harness.customerApiContext.get(
    `/api/v1/tables/${table.id}/context`,
  )
  const tableContextText = await tableContextResponse.text()

  await navigateScannerToTable(harness.customerPage, table.id)

  const pathname = new URL(harness.customerPage.url()).pathname
  const visibleTexts = await harness.customerPage.locator('body').allTextContents()
  const buttons = await harness.customerPage.getByRole('button').allTextContents()
  const links = await harness.customerPage.getByRole('link').allTextContents()

  console.log(
    JSON.stringify(
      {
        buttons,
        links,
        pathname,
        table,
        tableContextResponseStatus: tableContextResponse.status(),
        tableContextText,
        visibleTextSample: visibleTexts.join('\n').slice(0, 4000),
      },
      null,
      2,
    ),
  )
} finally {
  await disposeSprint27CustomerJourneyHarness(harness)
  await context.close().catch(() => {})
  await browser.close().catch(() => {})
}
