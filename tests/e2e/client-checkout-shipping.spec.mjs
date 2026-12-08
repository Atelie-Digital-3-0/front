import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

const addresses = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    zip_code: '01001-000',
    street: 'Rua E2E Principal',
    number: '10',
    complement: null,
    neighborhood: 'Sé',
    city: 'São Paulo',
    state: 'SP',
    main: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    zip_code: '01310-100',
    street: 'Avenida E2E Secundária',
    number: '20',
    complement: null,
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
    main: false,
  },
]

const cart = {
  items: [{
    product_variant_id: '00000000-0000-4000-8000-000000000201',
    product_id: '00000000-0000-4000-8000-000000000202',
    store_id: '00000000-0000-4000-8000-000000000203',
    sku: 'E2E-SKU-1',
    color: null,
    size: null,
    quantity: 1,
    unit_price: 49.9,
    previous_unit_price: null,
    subtotal: 49.9,
    available_stock: 10,
    status: 'AVAILABLE',
    added_at: '2026-01-01T10:00:00Z',
    updated_at: '2026-01-01T10:00:00Z',
  }],
  total_items: 1,
  total_quantity: 1,
  total_price: 49.9,
  removed_items: [],
}

const quotes = [
  {
    store_id: cart.items[0].store_id,
    quote_id: 'quote-e2e-pac',
    service_id: 'PAC',
    carrier: 'Correios',
    price_in_cents: 1850,
    delivery_days: 6,
    expires_at: '2030-01-01T00:00:00Z',
  },
  {
    store_id: cart.items[0].store_id,
    quote_id: 'quote-e2e-sedex',
    service_id: 'SEDEX',
    carrier: 'Correios',
    price_in_cents: 2490,
    delivery_days: 3,
    expires_at: '2030-01-01T00:00:00Z',
  },
]

test('client selects a delivery address and shipping option', async ({ page }) => {
  const quoteRequests = []

  await page.route('**/api/accounts/me/addresses*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      content: addresses,
      total_elements: addresses.length,
      number: 0,
      size: 100,
      total_pages: 1,
    }),
  }))

  await page.route('**/api/carts', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(cart),
  }))

  await page.route('**/api/orders/checkouts/quotes', async route => {
    quoteRequests.push(route.request().postDataJSON())
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(quotes) })
  })

  await loginAsClient(page)
  await page.goto('/checkout/shipping')

  await expect(page).toHaveURL(/\/checkout\/shipping$/)
  await expect(page.getByRole('heading', { name: 'Opções de Entrega' })).toBeVisible()

  const mainAddress = page.getByRole('radio', { name: /Rua E2E Principal, 10/ })
  await expect(mainAddress).toBeChecked()
  await expect.poll(() => quoteRequests.some(request => request.address_id === addresses[0].id)).toBeTruthy()

  const alternateAddress = page.getByRole('radio', { name: /Avenida E2E Secundária, 20/ })
  await alternateAddress.check()
  await expect.poll(() => quoteRequests.some(request => request.address_id === addresses[1].id)).toBeTruthy()

  const pacOption = page.getByRole('radio', { name: /Correios — PAC/ })
  await expect(pacOption).toBeVisible()
  await pacOption.check()

  await expect(pacOption).toBeChecked()
  await expect(page.getByText('R$ 68,40', { exact: true })).toBeVisible()
  expect(quoteRequests.at(-1)).toMatchObject({
    address_id: addresses[1].id,
    items: [{
      product_id: cart.items[0].product_id,
      sku_id: cart.items[0].product_variant_id,
      quantity: 1,
    }],
  })
})
