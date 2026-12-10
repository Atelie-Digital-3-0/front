import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

let cartStartedEmpty = false

test.afterEach(async ({ page }) => {
  if (!cartStartedEmpty) return

  await page.goto('/cart')
  const removeButtons = page.getByRole('button', { name: 'Remover', exact: true })
  while (await removeButtons.count()) {
    const previousCount = await removeButtons.count()
    await removeButtons.first().click()
    await expect(removeButtons).toHaveCount(previousCount - 1, { timeout: 10_000 })
  }

  cartStartedEmpty = false
})

test('client adds and removes a product from the cart', async ({ page }) => {
  await loginAsClient(page)

  await page.waitForFunction(
    () =>
      window.location.pathname !== '/auth/callback' &&
      window.sessionStorage.getItem('atelie.auth.has-session') === '1',
    undefined,
    { timeout: 30_000 },
  )

  await expect(
    page.getByRole('button', { name: 'Perfil' }),
  ).toBeVisible()

  // A conta E2E precisa começar sem itens; nunca apague dados preexistentes.
  await page.goto('/cart')
  await expect(page.getByText('Seu carrinho está vazio', { exact: true })).toBeVisible()
  cartStartedEmpty = true

  // Busca um produto pela interface.
  const search = page.getByRole('textbox', {
    name: 'Busque por lojas e produtos',
  })

  await search.fill('Vaso')
  await search.press('Enter')

  await expect(page).toHaveURL(/\/search/)
  await expect(
    page.getByRole('heading', { name: /Resultados para/ }),
  ).toBeVisible()

  const addButton = page
    .getByRole('button', { name: 'Adicionar', exact: true })
    .first()

  await expect(addButton).toBeEnabled()

  const addResponse = page.waitForResponse(
    response =>
      response.request().method() === 'POST' &&
      response.url().includes('/api/carts/items'),
  )

  await addButton.click()

  const response = await addResponse
  expect(response.ok()).toBeTruthy()

  await page
  .getByRole('link', { name: 'Carrinho', exact: true })
  .click()

  await expect(page).toHaveURL(/\/cart$/)

  await expect(
    page.getByText('Seu carrinho está vazio'),
  ).toHaveCount(0)

  await expect(
    page.getByRole('heading', { name: 'Meu Carrinho' }),
  ).toBeVisible()

  const cartRemove = page
    .getByRole('button', { name: 'Remover', exact: true })
    .first()

  await expect(cartRemove).toBeVisible()
  await cartRemove.click()

  await expect(
    page.getByText('Seu carrinho está vazio', { exact: true }),
  ).toBeVisible()
})
