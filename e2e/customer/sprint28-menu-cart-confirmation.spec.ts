import { expect, test } from '@playwright/test'

import {
  applySprint28PromoCodeInCart,
  createSprint28CustomerSession,
  createSprint28ActiveCodePromotion,
  createSprint28TableFixture,
  disposeSprint28CustomerSession,
  disposeSprint28ManagerSession,
  sprint28CustomerProductTimeoutMs,
} from './sprint28-customer-product-proof'

test.describe.configure({ mode: 'serial', timeout: sprint28CustomerProductTimeoutMs })

test('sprint 29 shared cart uses backend readiness and guarded confirmation actions', async ({
  browser,
}) => {
  const fixture = await createSprint28TableFixture(browser, 'MenuCart')
  const customer = await createSprint28CustomerSession(browser)
  const promotion = await createSprint28ActiveCodePromotion(fixture.manager.apiContext)

  try {
    await customer.page.goto(`/table/${fixture.table.id}/menu`)
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/menu`)
    await expect(customer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await customer.page.goBack()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/menu`)
    await expect(customer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await customer.page.reload()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/menu`)
    await expect(customer.page.getByPlaceholder('Search menu…')).toBeVisible({ timeout: 30_000 })

    await customer.page.getByRole('button', { name: /^cart$/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/cart`)
    await expect(customer.page.getByText(/your cart is empty/i)).toBeVisible({ timeout: 30_000 })

    await customer.page.reload()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/cart`)
    await expect(customer.page.getByText(/your cart is empty/i)).toBeVisible({ timeout: 30_000 })

    await customer.page.getByRole('button', { name: /^hub$/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe('/profile/active-orders')
    await customer.page
      .getByRole('button', { name: /scan to order/i })
      .first()
      .click()
    await expect(customer.page.getByRole('heading', { name: /scan another table/i })).toBeVisible({
      timeout: 20_000,
    })
    await customer.page.getByRole('button', { name: /stay here/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe('/profile/active-orders')
    await customer.page.getByRole('button', { name: /log out/i }).click()
    await expect(
      customer.page.getByRole('heading', { name: /log out and leave this session/i }),
    ).toBeVisible({ timeout: 20_000 })
    await customer.page.getByRole('button', { name: /stay here/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe('/profile/active-orders')
    await customer.page.goBack()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe(`/table/${fixture.table.id}/cart`)

    await customer.page.getByRole('button', { name: /browse menu/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe(`/table/${fixture.table.id}/menu`)

    await customer.page
      .getByRole('button', { name: new RegExp(`View ${fixture.menuItem.itemName}`, 'i') })
      .first()
      .click()
    await expect(customer.page.getByRole('button', { name: /add to cart/i })).toBeVisible({
      timeout: 30_000,
    })
    await customer.page.getByRole('button', { name: /add to cart/i }).click()

    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(`/table/${fixture.table.id}/cart`)
    await expect(customer.page.getByText('Shared cart', { exact: true })).toBeVisible({
      timeout: 30_000,
    })
    await expect(customer.page.getByText(fixture.menuItem.itemName).first()).toBeVisible()
    await expect(customer.page.getByText(/not ready/i).first()).toBeVisible()

    await customer.page.getByRole('button', { name: /scan again/i }).click()
    await expect(customer.page.getByRole('heading', { name: /scan another table/i })).toBeVisible({
      timeout: 20_000,
    })
    await expect(customer.page.getByRole('button', { name: /stay here/i })).toBeVisible()
    await customer.page.getByRole('button', { name: /stay here/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe(`/table/${fixture.table.id}/cart`)

    const totalBeforePromo = await customer.page
      .getByText(/^Total$/)
      .locator('..')
      .locator('span')
      .last()
      .innerText()
    await applySprint28PromoCodeInCart(customer.page, promotion.code)
    await expect(customer.page.getByText(/Promo applied/i)).toBeVisible()
    await expect(customer.page.getByText(/Discount/i)).toBeVisible()
    const totalAfterPromo = await customer.page
      .getByText(/^Total$/)
      .locator('..')
      .locator('span')
      .last()
      .innerText()
    expect(totalAfterPromo, 'Promo should change the cart total before order placement').not.toBe(
      totalBeforePromo,
    )

    await customer.page.getByRole('button', { name: /ready to order/i }).click()
    await expect(customer.page.getByRole('heading', { name: /you're all set/i })).toBeVisible({
      timeout: 30_000,
    })
    await expect(
      customer.page.getByRole('link', { name: 'Track Order', exact: true }),
    ).toBeVisible()
    await expect(
      customer.page.getByRole('button', { name: /scan again to order more/i }),
    ).toBeVisible()
    await expect(customer.page.getByRole('button', { name: /back to menu/i })).toHaveCount(0)
    await expect(customer.page.getByRole('button', { name: /^hub$/i })).toHaveCount(0)
    await expect(customer.page.getByRole('button', { name: /^cart$/i })).toHaveCount(0)

    const trackOrderHref = await customer.page
      .getByRole('link', { name: 'Track Order', exact: true })
      .getAttribute('href')
    expect(trackOrderHref, 'Track Order should link to an order route').toMatch(/^\/order\/[^/]+$/)

    await customer.page.getByRole('button', { name: /scan again to order more/i }).click()
    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 20_000 })
      .toBe('/scanner')
    await expect(customer.page.getByRole('heading', { name: /scan your table qr/i })).toBeVisible({
      timeout: 20_000,
    })
    await customer.page.goBack()
    await expect(customer.page.getByRole('heading', { name: /you're all set/i })).toHaveCount(0)

    await customer.page.goto(trackOrderHref ?? '/profile/active-orders')

    await expect
      .poll(async () => new URL(customer.page.url()).pathname, { timeout: 30_000 })
      .toBe(trackOrderHref)
  } finally {
    await disposeSprint28CustomerSession(customer)
    await disposeSprint28ManagerSession(fixture.manager)
  }
})
