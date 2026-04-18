import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
const pageErrors = []
const consoleErrors = []

page.on('pageerror', (error) => pageErrors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') {
    consoleErrors.push(message.text())
  }
})

await page.goto('http://127.0.0.1:3000/login', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('text=Welcome to Cauppo')
await page.waitForSelector('#login-form')

console.log(`PAGE_URL=${page.url()}`)
console.log(`WELCOME_VISIBLE=${await page.getByText('Welcome to Cauppo').isVisible()}`)
console.log(`LOGIN_FORM_VISIBLE=${await page.locator('#login-form').isVisible()}`)
console.log(`PAGEERROR_COUNT=${pageErrors.length}`)
console.log(`CONSOLE_ERROR_COUNT=${consoleErrors.length}`)

if (pageErrors[0]) {
  console.log(`FIRST_PAGEERROR=${pageErrors[0]}`)
}

if (consoleErrors[0]) {
  console.log(`FIRST_CONSOLE_ERROR=${consoleErrors[0]}`)
}

await browser.close()