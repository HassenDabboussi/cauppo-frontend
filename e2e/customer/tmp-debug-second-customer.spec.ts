import {
  createAdditionalSprint27CustomerSession,
  createSprint27CustomerJourneyHarness,
  createSprint27WaiterTableAndMenu,
  disposeSprint27CustomerJourneyHarness,
  navigateScannerToTable,
  sprint27CustomerTimeoutMs,
  startSharedSession,
  test,
} from './sprint27-customer-proof'
import { readStoredAuthSession } from '../phase-3-auth-proof'

const readSessionSnapshot = async (page: Parameters<typeof readStoredAuthSession>[0]) => {
  try {
    const session = await readStoredAuthSession(page)

    return {
      activeRole: session.activeRole,
      binding: session.binding,
      roles: session.roles,
      user: session.user,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

test.describe.configure({ mode: 'serial', timeout: sprint27CustomerTimeoutMs })

test('debug second customer table state after organizer starts shared session', async ({
  browser,
  page,
  workerStorageState,
}) => {
  const harness = await createSprint27CustomerJourneyHarness(browser, page, workerStorageState)
  const secondCustomer = await createAdditionalSprint27CustomerSession(
    browser,
    'sprint27.customer.debug',
  )
  const secondCustomerPage = secondCustomer.page

  try {
    const sessionBeforeNavigation = await readSessionSnapshot(secondCustomerPage)

    const { table } = await createSprint27WaiterTableAndMenu(
      harness.managerApiContext,
      'Sprint27-Debug-Second-Customer',
    )

    await navigateScannerToTable(harness.customerPage, table.id)
    await startSharedSession(harness.customerPage)

    const failedResponses: Array<{
      body?: string
      method: string
      status: number
      url: string
    }> = []
    const consoleMessages: Array<{
      text: string
      type: string
    }> = []
    const failedResponseReads: Array<Promise<void>> = []

    secondCustomerPage.on('console', (message) => {
      consoleMessages.push({
        text: message.text(),
        type: message.type(),
      })
    })

    secondCustomerPage.on('response', (response) => {
      if (response.status() >= 400) {
        failedResponseReads.push(
          (async () => {
            let body: string | undefined

            try {
              body = await response.text()
            } catch {
              body = undefined
            }

            failedResponses.push({
              body,
              method: response.request().method(),
              status: response.status(),
              url: response.url(),
            })
          })(),
        )
      }
    })

    await navigateScannerToTable(secondCustomerPage, table.id)
    await secondCustomerPage.waitForTimeout(2_000)
    await Promise.allSettled(failedResponseReads)

    const buttons = await secondCustomerPage.getByRole('button').allTextContents()
    const headings = await secondCustomerPage.getByRole('heading').allTextContents()
    const text = (await secondCustomerPage.locator('body').textContent()) ?? ''
    const sessionAfterNavigation = await readSessionSnapshot(secondCustomerPage)

    throw new Error(
      JSON.stringify(
        {
          buttons,
          consoleMessages,
          failedResponses,
          headings,
          pathname: new URL(secondCustomerPage.url()).pathname,
          sessionAfterNavigation,
          sessionBeforeNavigation,
          text: text.slice(0, 4000),
        },
        null,
        2,
      ),
    )
  } finally {
    await secondCustomer.context.close().catch(() => {})
    await disposeSprint27CustomerJourneyHarness(harness)
  }
})
