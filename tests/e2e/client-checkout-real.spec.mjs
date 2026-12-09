import { randomInt } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'
import { cleanupCheckoutE2EFixture, createCheckoutE2EFixture } from './support/checkout-e2e-fixture.mjs'

let fixture

function newCpf() {
  const digits = Array.from({ length: 9 }, () => randomInt(0, 10))
  const checkDigit = length => {
    const sum = digits.slice(0, length).reduce((total, digit, index) => total + digit * (length + 1 - index), 0)
    const remainder = (sum * 10) % 11
    return remainder === 10 ? 0 : remainder
  }
  digits.push(checkDigit(9))
  digits.push(checkDigit(10))
  return digits.join('')
}

test.beforeEach(async () => {
  fixture = await createCheckoutE2EFixture()
})

test.afterEach(async () => {
  await cleanupCheckoutE2EFixture(fixture)
  fixture = undefined
})

test('client adds a real product to cart, gets a real quote, and creates a pending PIX checkout', async ({ page }) => {
  await loginAsClient(page, fixture)
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('heading', { name: 'Complete seu cadastro' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Cliente')
  await page.getByRole('textbox', { name: 'Sobrenome', exact: true }).fill('Checkout E2E')
  await page.getByRole('textbox', { name: 'CPF', exact: true }).fill(newCpf())
  await page.getByRole('textbox', { name: 'Telefone', exact: true }).fill('(11) 99999-9999')
  await page.getByLabel('Data de nascimento', { exact: true }).fill('1990-05-20')
  await page.getByRole('textbox', { name: 'CEP', exact: true }).fill('01001-000')
  await page.getByRole('textbox', { name: 'Número', exact: true }).fill('100')
  await page.getByRole('textbox', { name: 'Rua', exact: true }).fill('Praça da Sé')
  await page.getByRole('textbox', { name: 'Complemento', exact: true }).fill('Checkout isolado')
  await page.getByRole('textbox', { name: 'Bairro', exact: true }).fill('Sé')
  await page.getByRole('textbox', { name: 'Cidade', exact: true }).fill('São Paulo')
  await page.getByRole('textbox', { name: 'Estado (UF)', exact: true }).fill('SP')
  const completion = page.waitForResponse(response =>
    response.url().includes('/api/accounts/me/complete') && response.request().method() === 'PUT')
  await page.getByRole('button', { name: 'Salvar cadastro' }).click()
  expect((await completion).status()).toBe(200)

  await page.goto(`/search?q=${encodeURIComponent(fixture.productName)}`)
  await expect(page.getByText(fixture.productName, { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await page.goto('/cart')
  await expect(page.getByRole('heading', { name: 'Meu Carrinho' })).toBeVisible()
  await expect(page.getByText(fixture.productName)).toBeVisible()
  const quoteResponse = page.waitForResponse(response =>
    response.url().endsWith('/api/orders/checkouts/quotes') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()

  await expect(page).toHaveURL(/\/checkout\/shipping$/)
  const quoteOption = page.getByRole('radio', { name: /Entrega de teste — e2e-standard/ })
  await expect(quoteOption).toBeVisible()
  await quoteOption.check()
  expect((await quoteResponse).status()).toBe(200)
  const checkoutResponse = page.waitForResponse(response =>
    response.url().endsWith('/api/orders/checkouts') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()

  await expect(page).toHaveURL(/\/checkout\/payment\//)
  const created = await checkoutResponse
  expect(created.status()).toBe(201)
  const checkout = await created.json()
  expect(checkout.payment_status).toBe('PENDING')
  expect(checkout.br_code).toContain('br.gov.bcb.pixE2E-LOCAL-ONLY')
  await expect(page.getByRole('heading', { name: 'Escolha como pagar' })).toBeVisible()
  await page.getByRole('button', { name: 'Continuar com Pix' }).click()
  await expect(page.getByRole('heading', { name: 'Pagamento por PIX' })).toBeVisible()
  await expect(page.getByText('Status: Aguardando pagamento', { exact: true })).toBeVisible()
  await expect(page.getByText(checkout.br_code, { exact: true })).toBeVisible()
})
