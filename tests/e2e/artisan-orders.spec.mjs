import { test, expect } from '@playwright/test'
import { loginAsArtisan } from './support/artisan-auth.mjs'

const storeId = '00000000-0000-4000-8000-000000000901'
const paidOrderId = '00000000-0000-4000-8000-000000000902'
const deliveredOrderId = '00000000-0000-4000-8000-000000000903'

const paidOrder = {
  id: paidOrderId,
  checkout_id: '00000000-0000-4000-8000-000000000904',
  store_id: storeId,
  status: 'PAID',
  products_amount: 4990,
  shipping_amount: 1850,
  total_amount: 6840,
  commission_amount: 499,
  customer_name: 'Cliente de Teste E2E',
  abacate_pay_fee_amount: 80,
  abacate_pay_fee_estimated: true,
}

const deliveredOrder = {
  ...paidOrder,
  id: deliveredOrderId,
  checkout_id: '00000000-0000-4000-8000-000000000905',
  status: 'DELIVERED',
}

const pageOfOrders = (content) => ({
  content,
  total_elements: content.length,
  total_pages: 1,
  number: 0,
  size: 10,
})

const addresses = {
  origin: {
    postal_code: '01310-100',
    street: 'Rua do Ateliê',
    number: '15',
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
  },
  destination: {
    postal_code: '01001-000',
    street: 'Avenida dos E2E',
    number: '200',
    neighborhood: 'Sé',
    city: 'São Paulo',
    state: 'SP',
  },
}

const store = {
  id: storeId,
  artisan_id: '00000000-0000-4000-8000-000000000906',
  name: 'Ateliê E2E Isolado',
  phone: '(11) 98888-7777',
  email: 'e2e-store@atelie.dev',
  description: 'Loja para testes automatizados.',
  category: { id: '00000000-0000-4000-8000-000000000907', name: 'Decoração' },
  image: null,
  banner: null,
  address: {
    id: '00000000-0000-4000-8000-000000000908',
    street: 'Rua do Ateliê',
    number: '15',
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
    zip_code: '01310-100',
    complement: null,
  },
  created_at: '2026-12-01T12:00:00Z',
  updated_at: '2026-12-01T12:00:00Z',
}

test('artisan filters orders and views order details', async ({ page }) => {
  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(store),
  }))

  await page.route('**/api/orders/artisans?*', route => {
    const requestUrl = new URL(route.request().url())
    const content = requestUrl.searchParams.get('status') === 'PAID'
      ? [paidOrder]
      : [paidOrder, deliveredOrder]
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(pageOfOrders(content)) })
  })

  await page.route('**/api/orders/artisans/*/shipment', route => {
    const orderId = route.request().url().includes(paidOrderId) ? paidOrderId : deliveredOrderId
    const status = orderId === paidOrderId ? 'SHIPPED' : 'DELIVERED'
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        id: '00000000-0000-4000-8000-000000000909',
        status,
        quoted_amount: 1850,
        actual_amount: 1850,
      }),
    })
  })

  await page.route(`**/api/orders/artisans/${paidOrderId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(paidOrder),
  }))
  await page.route(`**/api/orders/artisans/${paidOrderId}/items`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify([{
      product_id: '00000000-0000-4000-8000-000000000910',
      sku_id: '00000000-0000-4000-8000-000000000911',
      name: 'Caneca artesanal E2E',
      variation: 'Verde / Único',
      unit_price_in_cents: 4990,
      quantity: 1,
      subtotal: 4990,
    }]),
  }))
  await page.route(`**/api/orders/artisans/${paidOrderId}/addresses`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(addresses),
  }))
  await page.route(`**/api/orders/artisans/${paidOrderId}/label`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ status: 'SHIPPED', print_url: null, actual_amount: 1850 }),
  }))

  await loginAsArtisan(page)
  await page.goto('/artisan/orders')

  await expect(page.getByText(paidOrderId, { exact: true })).toBeVisible()
  await expect(page.getByText(deliveredOrderId, { exact: true })).toBeVisible()
  await expect(page.getByText('Cliente de Teste E2E', { exact: true })).toHaveCount(2)

  await page.getByLabel('Status').selectOption('PAID')
  await expect(page.getByText(paidOrderId, { exact: true })).toBeVisible()
  await expect(page.getByText(deliveredOrderId, { exact: true })).toHaveCount(0)

  await page.getByRole('row').filter({ hasText: paidOrderId }).getByRole('button', { name: 'Ver detalhes' }).click()

  await expect(page).toHaveURL(`/artisan/orders/${paidOrderId}`)
  await expect(page.getByRole('heading', { name: 'Pedido', exact: true })).toBeVisible()
  await expect(page.getByText('PAGO', { exact: true })).toBeVisible()
  await expect(page.getByText('Caneca artesanal E2E', { exact: true })).toBeVisible()
  await expect(page.getByText('Cliente de Teste E2E', { exact: true })).toBeVisible()
  await expect(page.getByText('Avenida dos E2E, 200 · Sé', { exact: true })).toBeVisible()
  await expect(page.getByText('Envio: Em transporte', { exact: true })).toBeVisible()
  await expect(page.getByText('Líquido dos produtos para a loja', { exact: true })).toBeVisible()
})
