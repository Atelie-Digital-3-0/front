import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

const checkoutId = '00000000-0000-4000-8000-000000000301'
const pixCode = '00020101021226850014br.gov.bcb.pixE2E-CODE-123'

test('client views Pix payment details and cancels a pending checkout', async ({ page, context }) => {
  let cancelRequested = false

  await context.grantPermissions(['clipboard-read', 'clipboard-write'])

  await page.route(`**/api/orders/checkouts/${checkoutId}/events`, route => route.fulfill({
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
    body: 'data: PENDING\n\n',
  }))

  await page.route(`**/api/orders/checkouts/${checkoutId}/cancel`, async route => {
    cancelRequested = true
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify('CANCELLED'),
    })
  })

  await page.route(`**/api/orders/checkouts/${checkoutId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      checkout_id: checkoutId,
      payment_id: '00000000-0000-4000-8000-000000000302',
      payment_status: cancelRequested ? 'CANCELLED' : 'PENDING',
      br_code: pixCode,
      created: true,
    }),
  }))

  await loginAsClient(page)
  await page.goto(`/checkout/payment/${checkoutId}`)

  await expect(page.getByRole('heading', { name: 'Escolha como pagar' })).toBeVisible()
  await expect(page.getByText('Cartão de crédito')).toBeVisible()
  await page.getByRole('button', { name: 'Continuar com Pix' }).click()

  await expect(page.getByRole('heading', { name: 'Pagamento por PIX' })).toBeVisible()
  await expect(page.getByText('Status: Aguardando pagamento', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: 'QR Code PIX' })).toBeVisible()
  await expect(page.getByText(pixCode, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Copiar código PIX' }).click()
  await expect(page.getByRole('button', { name: 'Código copiado' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(pixCode)

  await page.getByRole('button', { name: 'Cancelar checkout' }).click()
  await expect(page.getByText('Status: Cancelado', { exact: true })).toBeVisible()
  await expect(page.getByText('Este pagamento não está mais disponível. Retorne ao carrinho para iniciar outro checkout.')).toBeVisible()
})
