import { test, expect } from '@playwright/test'

const username = process.env.E2E_USERNAME || 'cliente@atelie.dev'
const password = process.env.E2E_PASSWORD || 'dev123'

test('client adds and removes a product from the cart', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => window.sessionStorage.clear())

  await page.getByRole('button', { name: 'Perfil' }).click()

  await expect(page).toHaveURL(
    /\/realms\/atelie\/protocol\/openid-connect\/auth/,
  )

  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()

  await page.waitForURL(
    url => url.pathname !== '/auth/callback',
    { timeout: 30_000 },
  )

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

  // Limpa itens existentes no carrinho.
  await page.goto('/cart')

  const removeButtons = page.getByRole('button', {
    name: 'Remover',
    exact: true,
  })

  while (await removeButtons.count()) {
    const count = await removeButtons.count()

    await removeButtons.first().click()

    await expect(removeButtons).toHaveCount(
      Math.max(0, count - 1),
      { timeout: 10_000 },
    )
  }

  // Busca um produto pela interface.
  const search = page.getByRole('textbox', {
    name: 'Busque por lojas e produtos',
  })

  await search.fill('laço')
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
