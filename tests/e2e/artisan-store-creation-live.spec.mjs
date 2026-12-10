import { randomInt } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'
import { cleanupStoreRegistrationClient, createStoreRegistrationClient } from './support/store-registration-client.mjs'

let client

function newCpf() {
  const digits = Array.from({ length: 9 }, () => randomInt(0, 10))

  const checkDigit = length => {
    const sum = digits
      .slice(0, length)
      .reduce((total, digit, index) => total + digit * (length + 1 - index), 0)

    const remainder = (sum * 10) % 11
    return remainder === 10 ? 0 : remainder
  }

  digits.push(checkDigit(9))
  digits.push(checkDigit(10))
  return digits.join('')
}

test.beforeEach(async () => {
  client = await createStoreRegistrationClient()
})

test.afterEach(async () => {
  await cleanupStoreRegistrationClient(client)
  client = undefined
})

test('client completes registration, creates a store, and receives artisan access', async ({ page }) => {
  const storeName = 'Ateliê Mãos de Cerâmica'

  page.on('requestfailed', request => {
    const path = new URL(request.url()).pathname

    if (
      path.includes('/protocol/openid-connect/token')
      || path === '/api/accounts/me'
    ) {
      console.log(
        `[E2E network] ${request.method()} ${path}: ${request.failure()?.errorText}`,
      )
    }
  })

  page.on('response', response => {
    const path = new URL(response.url()).pathname

    if (
      response.status() >= 500
      && (
        path.includes('/protocol/openid-connect/token')
        || path.startsWith('/api/accounts/me')
      )
    ) {
      console.log(`[E2E response] ${response.status()} ${path}`)
    }
  })

  await loginAsClient(page, client)
  await expect(page).toHaveURL(/\/profile$/)
  await expect(
    page.getByRole('heading', { name: 'Complete seu cadastro' }),
  ).toBeVisible()

  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Alessandra')
  await page.getByRole('textbox', { name: 'Sobrenome', exact: true }).fill('Aquino')
  await page.getByRole('textbox', { name: 'CPF', exact: true }).fill(newCpf())
  await page.getByRole('textbox', { name: 'Telefone', exact: true }).fill('(11) 99754-3210')
  await page.getByLabel('Data de nascimento', { exact: true }).fill('2005-05-11')
  await page.getByRole('textbox', { name: 'CEP', exact: true }).fill('01001-000')
  await page.getByRole('textbox', { name: 'Número', exact: true }).fill('245')
  await page.getByRole('textbox', { name: 'Rua', exact: true }).fill('Rua 15 de Novembro')
  await page.getByRole('textbox', { name: 'Complemento', exact: true }).fill('Apto 42')
  await page.getByRole('textbox', { name: 'Bairro', exact: true }).fill('Centro')
  await page.getByRole('textbox', { name: 'Cidade', exact: true }).fill('São Paulo')
  await page.getByRole('textbox', { name: 'Estado (UF)', exact: true }).fill('SP')

  const completionResponse = page.waitForResponse(response =>
    response.url().includes('/api/accounts/me/complete')
    && response.request().method() === 'PUT'
  )

  await page.getByRole('button', { name: 'Salvar cadastro' }).click()
  expect((await completionResponse).status()).toBe(200)

  await expect(
    page.getByText('Cadastro concluído.', { exact: true }),
  ).toBeVisible()

  await page.goto('/profile/change-artisan')
  await page
    .getByRole('link', { name: 'Continuar para criar loja' })
    .click()

  await expect(page).toHaveURL('/artisan/store/new')
  await expect(
    page.getByRole('heading', { name: 'Criar Minha Loja' }),
  ).toBeVisible()

  await page
    .getByRole('textbox', { name: 'Nome da Loja*' })
    .fill(storeName)

  await page
    .locator('textarea[name="description"]')
    .fill(
      'Peças artesanais em cerâmica, feitas manualmente com cuidado e exclusividade.',
    )

  const category = page.locator('select[name="category_id"]')
  await expect(category.locator('option').nth(1)).toBeAttached({ timeout: 15_000 })
  await category.selectOption({ index: 1 })

  await page
    .getByRole('textbox', { name: 'Telefone*' })
    .fill('(11) 98888-7777')

  await page
    .getByRole('textbox', { name: 'E-mail*' })
    .fill('alessandraaquino@gmail.com')

  const image = {
    name: 'store.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qioAAAAASUVORK5CYII=',
      'base64',
    ),
  }

  const fileInputs = page.locator('input[type="file"]')
  await fileInputs.nth(0).setInputFiles(image)
  await fileInputs.nth(1).setInputFiles({
    ...image,
    name: 'banner.png',
  })

  await page
    .getByRole('textbox', { name: 'CEP*' })
    .fill('01010-000')

  await page
    .getByRole('textbox', { name: 'CEP*' })
    .press('Tab')

  await page
    .getByRole('textbox', { name: 'Rua*' })
    .fill('Rua 15 de Novembro')

  await page
    .getByRole('textbox', { name: 'Número*' })
    .fill('245')

  await page
    .getByRole('textbox', { name: 'Bairro*' })
    .fill('Centro')

  await page
    .getByRole('textbox', { name: 'Cidade*' })
    .fill('São Paulo')

  await page
    .getByRole('textbox', { name: 'Estado (UF)*' })
    .fill('SP')

  const createdStoreResponse = page.waitForResponse(response =>
    response.url().endsWith('/api/stores')
    && response.request().method() === 'POST'
  )

  await page
    .getByRole('button', { name: 'Criar Loja' })
    .click()

  const created = await createdStoreResponse
  expect(created.status()).toBe(201)

  const store = await created.json()
  expect(store.name).toBe(storeName)
  expect(store.artisan_id).toBe(client.userId)
  expect(store.image).toContain('/stores/')
  expect(store.banner).toContain('/stores/')

  const storeRead = page.waitForResponse(response =>
    response.url().endsWith('/api/stores/me')
    && response.request().method() === 'GET'
  )

  await expect(page).toHaveURL('/artisan/dashboard', { timeout: 20_000 })

  const persistedStoreResponse = await storeRead
  expect(persistedStoreResponse.status()).toBe(200)
  expect((await persistedStoreResponse.json()).id).toBe(store.id)

  await expect(
    page.getByRole('link', { name: 'Sua Loja' }),
  ).toHaveAttribute(
    'href',
    `/artisan/store/profile/${store.id}`,
  )
})