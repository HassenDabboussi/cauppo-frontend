import { Buffer } from 'node:buffer'
import path from 'node:path'

import { chromium } from '@playwright/test'

async function main() {
  const authHeader = `Basic ${Buffer.from('mailpit:cauppo-mailpit', 'utf8').toString('base64')}`
  const messagesResponse = await fetch('http://127.0.0.1:8025/api/v1/messages', {
    headers: { Authorization: authHeader },
  })
  const messagesBody = await messagesResponse.json()
  const message = [...(messagesBody.messages ?? [])].sort((left, right) => {
    const leftCreatedAt = Date.parse(
      String(left.Created ?? left.created ?? left.Date ?? left.date ?? ''),
    )
    const rightCreatedAt = Date.parse(
      String(right.Created ?? right.created ?? right.Date ?? right.date ?? ''),
    )
    return (
      (Number.isFinite(rightCreatedAt) ? rightCreatedAt : 0) -
      (Number.isFinite(leftCreatedAt) ? leftCreatedAt : 0)
    )
  })[0]

  if (!message?.ID) {
    throw new Error('No Mailpit message found.')
  }

  const detailResponse = await fetch(
    `http://127.0.0.1:8025/api/v1/message/${encodeURIComponent(message.ID)}`,
    {
      headers: { Authorization: authHeader },
    },
  )
  const detail = await detailResponse.json()
  const bodyText = [detail.Text, detail.HTML, detail.Snippet]
    .filter((value) => typeof value === 'string' && value.length > 0)
    .join('\n')
  const invitationUrl = bodyText.match(/https?:\/\/[^\s"'<>]+\/invitation\/[a-zA-Z0-9-]+/)?.[0]

  if (!invitationUrl) {
    throw new Error('No invitation URL found in latest Mailpit message.')
  }

  const browser = await chromium.launch({ headless: true })
  const ownerStorageStatePath = path.resolve(process.cwd(), 'e2e/.auth/owner-worker-0.json')
  const scenarios = [
    { label: 'clean', contextOptions: {} },
    { label: 'owner-storage', contextOptions: { storageState: ownerStorageStatePath } },
  ]

  try {
    for (const scenario of scenarios) {
      const context = await browser.newContext(scenario.contextOptions)
      try {
        const page = await context.newPage()
        await page.goto(invitationUrl, { timeout: 15000, waitUntil: 'domcontentloaded' })
        await page.waitForTimeout(1500)

        const summary = {
          label: scenario.label,
          url: page.url(),
          chooseContinuation: await page.getByText(/Choose the right continuation/i).count(),
          createAccountLinks: await page.getByRole('link', { name: /create account/i }).count(),
          acceptButtons: await page
            .getByRole('button', { name: /accept(?: manager)? invitation/i })
            .count(),
          mismatchAlerts: await page.getByText(/Switching to the invited account/i).count(),
          bodyText: await page.locator('body').innerText(),
        }

        console.log(JSON.stringify(summary, null, 2))
      } finally {
        await context.close().catch(() => {})
      }
    }
  } finally {
    await browser.close().catch(() => {})
  }
}

await main()
