import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

const purchaseId = '00000000-0000-4000-8000-000000000401'
const paidOrderId = '00000000-0000-4000-8000-000000000402'
const storeId = '00000000-0000-4000-8000-000000000403'

const paidPurchase = {
  id: purchaseId,
  created_at: '2026-12-01T12:00:00Z',
  products_amount: 4990,
  shipping_amount: 1850,
  total_amount: 6840,
  orders: [{
    id: paidOrderId,
    checkout_id: purchaseId,
    store_id: storeId,
    status: 'PAID',
    products_amount: 4990,
    shipping_amount: 1850,
    total_amount: 6840,
    commission_amount: 499,
    customer_name: 'Cliente E2E',
    abacate_pay_fee_amount: 80,
    abacate_pay_fee_estimated: true,
    items: [{
      product_id: '00000000-0000-4000-8000-000000000404',
      sku_id: '00000000-0000-4000-8000-000000000405',
      name: 'Caneca E2E',
      variation: 'Azul',
      unit_price_in_cents: 4990,
      quantity: 1,
      subtotal: 4990,
    }],
  }],
}

const deliveredPurchase = {
  ...paidPurchase,
  id: '00000000-0000-4000-8000-000000000406',
  orders: paidPurchase.orders.map(order => ({
    ...order,
    id: '00000000-0000-4000-8000-000000000407',
    checkout_id: '00000000-0000-4000-8000-000000000406',
    status: 'DELIVERED',
  })),
}

const purchasePage = {
  content: [paidPurchase, deliveredPurchase],
  total_elements: 2,
  total_pages: 1,
  number: 0,
  size: 100,
}

const shippingAddresses = {
  origin: {
    postal_code: '01310-100',
    street: 'Rua da Loja',
    number: '50',
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
  },
  destination: {
    postal_code: '01001-000',
    street: 'Avenida dos Testes',
    number: '200',
    neighborhood: 'Sé',
    city: 'São Paulo',
    state: 'SP',
  },
}

test('client filters order history and views a paid purchase', async ({ page }) => {
  await page.route(`**/api/orders/customer/purchases/${purchaseId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(paidPurchase),
  }))

  await page.route('**/api/orders/customer/purchases*', route => {
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(purchasePage) })
  })

  await page.route(`**/api/orders/customer/${paidOrderId}/shipment`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      id: '00000000-0000-4000-8000-000000000408',
      status: 'SHIPPED',
      quoted_amount: 1850,
      actual_amount: 1850,
    }),
  }))

  await page.route(`**/api/orders/customer/${paidOrderId}/addresses`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(shippingAddresses),
  }))

  await page.route(`**/api/stores/${storeId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ name: 'Loja de Artesanato E2E' }),
  }))

  await loginAsClient(page)
  await page.goto('/orders/list')

  await expect(page.getByText('2 Pedidos', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(purchaseId) })).toBeVisible()
  await expect(page.getByRole('button', { name: /00000000-0000-4000-8000-000000000406/ })).toBeVisible()

  await page.getByRole('button', { name: 'Pago', exact: true }).click()
  await expect(page.getByText('1 Pedido', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(purchaseId) })).toBeVisible()
  await expect(page.getByRole('button', { name: /00000000-0000-4000-8000-000000000406/ })).toHaveCount(0)

  await page.getByRole('button', { name: new RegExp(purchaseId) }).click()

  await expect(page).toHaveURL(new RegExp(`/orders/purchases/${purchaseId}$`))
  await expect(page.getByRole('heading', { name: 'Sua compra' })).toBeVisible()
  await expect(page.getByText('Loja de Artesanato E2E')).toBeVisible()
  await expect(page.getByText('Caneca E2E')).toBeVisible()
  await expect(page.getByText('Endereço de entrega')).toBeVisible()
  await expect(page.getByText('Avenida dos Testes, 200 · Sé')).toBeVisible()
  await expect(page.getByText('Envio: Em transporte')).toBeVisible()
})
