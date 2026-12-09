import { test, expect } from '@playwright/test'
import { loginAsArtisan } from './support/artisan-auth.mjs'

const orderId = '00000000-0000-4000-8000-000000000a01'
const storeId = '00000000-0000-4000-8000-000000000a02'
const invoiceKey = '12345678901234567890123456789012345678901234'

const order = {
  id: orderId,
  checkout_id: '00000000-0000-4000-8000-000000000a03',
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

const store = {
  id: storeId,
  artisan_id: '00000000-0000-4000-8000-000000000a04',
  name: 'Ateliê E2E Isolado',
  phone: '(11) 98888-7777',
  email: 'e2e-store@atelie.dev',
  description: 'Loja para testes automatizados.',
  category: { id: '00000000-0000-4000-8000-000000000a05', name: 'Decoração' },
  image: null,
  banner: null,
  address: {
    id: '00000000-0000-4000-8000-000000000a06',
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

test('artisan generates a shipping label and confirms package drop-off', async ({ page }) => {
  let labelRequest
  let dropOffConfirmed = false

  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(store),
  }))
  await page.route(`**/api/orders/artisans/${orderId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(order),
  }))
  await page.route(`**/api/orders/artisans/${orderId}/shipment`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      id: '00000000-0000-4000-8000-000000000a07',
      status: dropOffConfirmed ? 'SHIPPED' : 'PENDING',
      quoted_amount: 1850,
      actual_amount: dropOffConfirmed ? 1850 : null,
    }),
  }))
  await page.route(`**/api/orders/artisans/${orderId}/items`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify([{
      product_id: '00000000-0000-4000-8000-000000000a08',
      sku_id: '00000000-0000-4000-8000-000000000a09',
      name: 'Caneca artesanal E2E',
      variation: 'Verde / Único',
      unit_price_in_cents: 4990,
      quantity: 1,
      subtotal: 4990,
    }]),
  }))
  await page.route(`**/api/orders/artisans/${orderId}/addresses`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(addresses),
  }))
  await page.route(`**/api/orders/artisans/${orderId}/label`, async route => {
    if (route.request().method() === 'GET') {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ status: 'PENDING', print_url: null, actual_amount: null }),
      })
    }
    labelRequest = route.request().postDataJSON()
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ status: 'LABEL_GENERATED', print_url: null, actual_amount: 1850 }),
    })
  })
  await page.route(`**/api/orders/artisans/${orderId}/drop-off`, route => {
    dropOffConfirmed = true
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        id: '00000000-0000-4000-8000-000000000a07',
        status: 'SHIPPED',
        quoted_amount: 1850,
        actual_amount: 1850,
      }),
    })
  })

  await loginAsArtisan(page)
  await page.goto(`/artisan/orders/${orderId}`)

  await expect(page.getByRole('heading', { name: 'Gerar etiqueta de envio' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Chave da NF-e' }).fill(invoiceKey)
  await page.getByRole('textbox', { name: 'Inscrição estadual' }).fill('ISENTO')
  await page.getByRole('button', { name: 'Comprar e gerar etiqueta' }).click()

  await expect(page.getByText('Etiqueta gerada. Imprima antes de postar o pacote.')).toBeVisible()
  expect(labelRequest).toEqual({ invoice_key: invoiceKey, state_register: 'ISENTO' })
  await expect(page.getByRole('button', { name: 'Confirmar entrega no centro de distribuição' })).toBeVisible()

  await page.getByRole('button', { name: 'Confirmar entrega no centro de distribuição' }).click()

  await expect(page.getByText('ENVIADO', { exact: true })).toBeVisible()
  await expect(page.getByText('Envio: Em transporte', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirmar entrega no centro de distribuição' })).toHaveCount(0)
})
