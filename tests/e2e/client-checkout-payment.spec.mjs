import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

const checkoutId = '00000000-0000-4000-8000-000000000301'
const pixCode = '00020101021226850014br.gov.bcb.pixE2E-CODE-123'

test(
  'client views Pix payment details and cancels a pending checkout',
  async ({ page, context, browserName }) => {
    let cancelRequested = false

    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    }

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

    if (browserName === 'chromium') {
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(pixCode)
    }

    await page.getByRole('button', { name: 'Cancelar checkout' }).click()
    await expect(page.getByText('Status: Cancelado', { exact: true })).toBeVisible()
    await expect(
      page.getByText(
        'Este pagamento não está mais disponível. Retorne ao carrinho para iniciar outro checkout.',
      ),
    ).toBeVisible()
  },
)

test('client sees confirmation after Pix payment is approved', async ({ page }) => {
  const paidCheckoutId = '00000000-0000-4000-8000-000000000303'
  let paymentConfirmed = false
  let releasePaymentConfirmation
  const paymentConfirmation = new Promise(resolve => {
    releasePaymentConfirmation = resolve
  })

  await page.route(`**/api/orders/checkouts/${paidCheckoutId}/events`, async route => {
    await paymentConfirmation
    paymentConfirmed = true
    await route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      body: 'data: PAID\n\n',
    })
  })

  await page.route(`**/api/orders/checkouts/${paidCheckoutId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      checkout_id: paidCheckoutId,
      payment_id: '00000000-0000-4000-8000-000000000304',
      payment_status: paymentConfirmed ? 'PAID' : 'PENDING',
      br_code: '00020101021226850014br.gov.bcb.pixE2E-PAID-456',
      created: true,
    }),
  }))

  let cartClearCalls = 0

  await page.route('**/api/carts', async route => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    cartClearCalls += 1
    await route.fulfill({ status: 204 })
  })

  await loginAsClient(page)
  await page.goto(`/checkout/payment/${paidCheckoutId}`)

  await expect(page.getByRole('heading', { name: 'Escolha como pagar' })).toBeVisible()
  await page.getByRole('button', { name: 'Continuar com Pix' }).click()
  await expect(page.getByRole('heading', { name: 'Pagamento por PIX' })).toBeVisible()

  releasePaymentConfirmation()

  await expect(page).toHaveURL(
    new RegExp(`/checkout/success/${paidCheckoutId}$`),
  )
  await expect(page.getByRole('heading', { name: 'Pagamento aprovado!' })).toBeVisible()
  await expect(page.getByText(paidCheckoutId, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver meus pedidos' })).toBeVisible()
  await expect.poll(() => cartClearCalls).toBe(1)
})